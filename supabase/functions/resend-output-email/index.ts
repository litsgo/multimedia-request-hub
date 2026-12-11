import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { sendSystemEmail } from '../_shared/system-email.ts';
import { OUTPUT_BUCKET, OUTPUT_LINK_TTL_SECONDS, buildOutputEmail, getRequestOutputs } from '../_shared/output-email.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// Admin only: email a completed request's output to the requester again, with a fresh
// 30-day download links (for when the first email was missed or the link expired).
Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const adminEmail = (Deno.env.get('ADMIN_EMAIL') ?? 'multimediabugemco@gmail.com').trim().toLowerCase();

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Resending outputs is not configured.' }, 500);
  }

  const authorization = request.headers.get('Authorization');
  if (!authorization) {
    return jsonResponse({ error: 'Authentication is required.' }, 401);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) {
    return jsonResponse({ error: 'A valid signed-in admin account is required.' }, 401);
  }
  if (user.email?.trim().toLowerCase() !== adminEmail) {
    return jsonResponse({ error: 'Only admins can resend request outputs.' }, 403);
  }

  let body: { requestId?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid request body.' }, 400);
  }
  const requestId = typeof body.requestId === 'string' ? body.requestId : '';
  if (!requestId) {
    return jsonResponse({ error: 'A request ID is required.' }, 400);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: requestRecord, error: requestError } = await serviceClient
    .from('requests')
    .select('id, task_id, status, completion_output_path, completion_output_name, completion_outputs, completion_message, employee:employees(full_name, email)')
    .eq('id', requestId)
    .maybeSingle();

  if (requestError) {
    console.error('Unable to load request for resend:', requestError.message);
    return jsonResponse({ error: 'Unable to load the request.' }, 500);
  }
  if (!requestRecord) {
    return jsonResponse({ error: 'Request not found.' }, 404);
  }
  const outputs = getRequestOutputs(requestRecord);
  if (requestRecord.status !== 'completed' || outputs.length === 0) {
    return jsonResponse({ error: 'Only completed requests with an uploaded output can be resent.' }, 409);
  }

  const recipientEmail = requestRecord.employee?.email;
  if (!recipientEmail) {
    return jsonResponse({ error: 'The requester does not have a registered email address.' }, 422);
  }

  const files: { name: string; downloadUrl: string }[] = [];
  for (const output of outputs) {
    const { data: signedOutput, error: signedUrlError } = await serviceClient.storage
      .from(OUTPUT_BUCKET)
      .createSignedUrl(output.path, OUTPUT_LINK_TTL_SECONDS, { download: output.name });

    if (signedUrlError || !signedOutput?.signedUrl) {
      console.error('Unable to create a new output link:', signedUrlError?.message);
      return jsonResponse({ error: `"${output.name}" could not be found. It may have been removed from storage.` }, 404);
    }
    files.push({ name: output.name, downloadUrl: signedOutput.signedUrl });
  }

  const { subject, text, html } = buildOutputEmail({
    requesterName: requestRecord.employee?.full_name ?? 'Requester',
    taskId: requestRecord.task_id,
    files,
    message: requestRecord.completion_message,
    resend: true,
  });

  try {
    await sendSystemEmail({ to: recipientEmail, subject, text, html });
  } catch (error) {
    console.error('Unable to resend output email:', error instanceof Error ? error.message : error);
    return jsonResponse({
      error: `The output email could not be sent${error instanceof Error ? ` (${error.message})` : ''}.`,
    }, 502);
  }

  return jsonResponse({ success: true, recipientEmail });
});
