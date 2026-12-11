import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { sendSystemEmail } from '../_shared/system-email.ts';
import {
  MAX_COMPLETION_MESSAGE_LENGTH,
  MAX_OUTPUT_FILES,
  NO_OUTPUT_TASK_TYPES,
  OUTPUT_BUCKET,
  OUTPUT_LINK_TTL_SECONDS,
  type OutputFile,
  buildOutputEmail,
} from '../_shared/output-email.ts';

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
  const adminEmail = (Deno.env.get('ADMIN_EMAIL') ?? 'multimediabugemco@gmail.com').toLowerCase();

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Request completion is not configured.' }, 500);
  }
  if (!Deno.env.get('SMTP_USERNAME') || !Deno.env.get('SMTP_PASSWORD')) {
    return jsonResponse({ error: 'Output email is not configured. Set the SMTP_USERNAME and SMTP_PASSWORD secrets.' }, 500);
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
  if (user.email?.toLowerCase() !== adminEmail) {
    return jsonResponse({ error: 'Only admins can complete requests and send outputs.' }, 403);
  }

  let body: { requestId?: unknown; outputs?: unknown; outputPath?: unknown; outputName?: unknown; message?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid request body.' }, 400);
  }

  const requestId = typeof body.requestId === 'string' ? body.requestId : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  // Older clients send a single outputPath/outputName instead of an outputs list.
  const rawOutputs: unknown[] = Array.isArray(body.outputs)
    ? body.outputs
    : [{ path: body.outputPath, name: body.outputName }];
  const outputs: OutputFile[] = rawOutputs.map((item) => {
    const entry = item as { path?: unknown; name?: unknown } | null;
    return {
      path: typeof entry?.path === 'string' ? entry.path : '',
      name: typeof entry?.name === 'string' ? entry.name : '',
    };
  });
  const isValidOutput = ({ path, name }: OutputFile) => {
    const pathParts = path.split('/');
    return (
      Boolean(name) &&
      name.length <= 255 &&
      pathParts.length === 2 &&
      pathParts[0] === requestId &&
      !pathParts[1].includes('..')
    );
  };

  if (
    !requestId ||
    outputs.length > MAX_OUTPUT_FILES ||
    !outputs.every(isValidOutput) ||
    message.length > MAX_COMPLETION_MESSAGE_LENGTH
  ) {
    return jsonResponse({ error: 'Request and output details are required.' }, 400);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const removeOutputs = async () => {
    if (outputs.length === 0) return;
    const { error } = await serviceClient.storage.from(OUTPUT_BUCKET).remove(outputs.map((output) => output.path));
    if (error) console.error('Unable to remove unused request outputs:', error.message);
  };

  const { data: requestRecord, error: requestError } = await serviceClient
    .from('requests')
    .select('id, task_id, task_type, status, employee:employees(full_name, email)')
    .eq('id', requestId)
    .maybeSingle();

  if (requestError) {
    await removeOutputs();
    return jsonResponse({ error: 'Unable to load the request.' }, 500);
  }
  if (!requestRecord) {
    await removeOutputs();
    return jsonResponse({ error: 'Request not found.' }, 404);
  }
  if (requestRecord.status === 'completed') {
    await removeOutputs();
    return jsonResponse({ error: 'This request is already completed.' }, 409);
  }

  if (outputs.length === 0 && !NO_OUTPUT_TASK_TYPES.includes(requestRecord.task_type)) {
    return jsonResponse({ error: 'Attach at least one output file to complete this request.' }, 400);
  }

  const recipientEmail = requestRecord.employee?.email;
  if (!recipientEmail) {
    await removeOutputs();
    return jsonResponse({ error: 'The requester does not have a registered email address.' }, 422);
  }

  const files: { name: string; downloadUrl: string }[] = [];
  for (const output of outputs) {
    const { data: signedOutput, error: signedUrlError } = await serviceClient.storage
      .from(OUTPUT_BUCKET)
      .createSignedUrl(output.path, OUTPUT_LINK_TTL_SECONDS, { download: output.name });

    if (signedUrlError || !signedOutput?.signedUrl) {
      await removeOutputs();
      return jsonResponse({ error: `Unable to create a private download link for "${output.name}".` }, 400);
    }
    files.push({ name: output.name, downloadUrl: signedOutput.signedUrl });
  }

  const { subject, text: emailText, html: emailHtml } = buildOutputEmail({
    requesterName: requestRecord.employee?.full_name ?? 'Requester',
    taskId: requestRecord.task_id,
    files,
    message,
  });

  try {
    await sendSystemEmail({ to: recipientEmail, subject, text: emailText, html: emailHtml });
  } catch (error) {
    await removeOutputs();
    console.error('Output email could not be sent:', error instanceof Error ? error.message : error);
    return jsonResponse({
      error: `The output email could not be sent${error instanceof Error ? ` (${error.message})` : ''}.`,
    }, 502);
  }

  const { data: updatedRequest, error: updateError } = await serviceClient
    .from('requests')
    .update({
      status: 'completed',
      completion_outputs: outputs.length > 0 ? outputs : null,
      completion_output_path: outputs[0]?.path ?? null,
      completion_output_name: outputs[0]?.name ?? null,
      completion_message: message || null,
      completed_at: new Date().toISOString(),
    })
    .eq('id', requestId)
    .neq('status', 'completed')
    .select('id')
    .maybeSingle();

  if (updateError || !updatedRequest) {
    console.error('Output email sent, but request status update failed:', updateError?.message ?? 'Request was not updated.');
    return jsonResponse({
      error: 'The output email was sent, but the request status could not be updated. Please contact an admin before retrying.',
      emailSent: true,
    }, 500);
  }

  return jsonResponse({ success: true, recipientEmail });
});
