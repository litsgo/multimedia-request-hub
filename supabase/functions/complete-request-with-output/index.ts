import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const OUTPUT_BUCKET = 'request-outputs';
const OUTPUT_LINK_TTL_SECONDS = 30 * 24 * 60 * 60;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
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
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  const emailFrom = Deno.env.get('OUTPUT_EMAIL_FROM');
  const adminEmail = (Deno.env.get('ADMIN_EMAIL') ?? 'multimediabugemco@gmail.com').toLowerCase();

  if (!supabaseUrl || !anonKey || !serviceRoleKey || !resendApiKey || !emailFrom) {
    return jsonResponse({ error: 'Output email service is not configured.' }, 500);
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

  let body: { requestId?: unknown; outputPath?: unknown; outputName?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid request body.' }, 400);
  }

  const requestId = typeof body.requestId === 'string' ? body.requestId : '';
  const outputPath = typeof body.outputPath === 'string' ? body.outputPath : '';
  const outputName = typeof body.outputName === 'string' ? body.outputName : '';
  const pathParts = outputPath.split('/');

  if (
    !requestId ||
    !outputName ||
    outputName.length > 255 ||
    pathParts.length !== 2 ||
    pathParts[0] !== requestId ||
    pathParts[1].includes('..')
  ) {
    return jsonResponse({ error: 'Request and output details are required.' }, 400);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const removeOutput = async () => {
    const { error } = await serviceClient.storage.from(OUTPUT_BUCKET).remove([outputPath]);
    if (error) console.error('Unable to remove unused request output:', error.message);
  };

  const { data: requestRecord, error: requestError } = await serviceClient
    .from('requests')
    .select('id, task_id, status, employee:employees(full_name, email)')
    .eq('id', requestId)
    .maybeSingle();

  if (requestError) {
    await removeOutput();
    return jsonResponse({ error: 'Unable to load the request.' }, 500);
  }
  if (!requestRecord) {
    await removeOutput();
    return jsonResponse({ error: 'Request not found.' }, 404);
  }
  if (requestRecord.status === 'completed') {
    await removeOutput();
    return jsonResponse({ error: 'This request is already completed.' }, 409);
  }

  const recipientEmail = requestRecord.employee?.email;
  if (!recipientEmail) {
    await removeOutput();
    return jsonResponse({ error: 'The requester does not have a registered email address.' }, 422);
  }

  const { data: signedOutput, error: signedUrlError } = await serviceClient.storage
    .from(OUTPUT_BUCKET)
    .createSignedUrl(outputPath, OUTPUT_LINK_TTL_SECONDS, { download: outputName });

  if (signedUrlError || !signedOutput?.signedUrl) {
    await removeOutput();
    return jsonResponse({ error: 'Unable to create a private output download link.' }, 400);
  }

  const downloadUrl = signedOutput.signedUrl;
  const taskId = requestRecord.task_id;
  const requesterName = requestRecord.employee?.full_name ?? 'Requester';
  const subject = `Completed multimedia request ${taskId}`;
  const safeName = escapeHtml(requesterName);
  const safeTaskId = escapeHtml(taskId);
  const safeOutputName = escapeHtml(outputName);
  const safeDownloadUrl = escapeHtml(downloadUrl);
  const emailText = [
    `Hello ${requesterName},`,
    '',
    `Your multimedia request ${taskId} has been completed.`,
    `Output: ${outputName}`,
    `Download it within 30 days: ${downloadUrl}`,
  ].join('\n');
  const emailHtml = `
    <p>Hello ${safeName},</p>
    <p>Your multimedia request <strong>${safeTaskId}</strong> has been completed.</p>
    <p>Output: ${safeOutputName}</p>
    <p><a href="${safeDownloadUrl}">Download your output</a></p>
    <p>This private link expires in 30 days.</p>
  `;

  let resendResponse: Response;
  try {
    resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [recipientEmail],
        subject,
        text: emailText,
        html: emailHtml,
      }),
    });
  } catch (error) {
    console.error('Unable to confirm delivery status from Resend:', error);
    return jsonResponse({
      error: error instanceof Error ? error.message : 'Unable to contact the email provider.',
    }, 502);
  }

  if (!resendResponse.ok) {
    const providerError = await resendResponse.text();
    await removeOutput();
    console.error('Resend rejected output email:', providerError);
    return jsonResponse({ error: 'The output email could not be sent.' }, 502);
  }

  const { data: updatedRequest, error: updateError } = await serviceClient
    .from('requests')
    .update({
      status: 'completed',
      completion_output_path: outputPath,
      completion_output_name: outputName,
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
