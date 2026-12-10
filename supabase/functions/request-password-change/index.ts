import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { escapeHtml, renderSystemEmail, sendSystemEmail } from '../_shared/system-email.ts';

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

// A signed-in requester asks the admin to change their password. Records the request
// (one pending request per requester) and emails the admin.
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
    return jsonResponse({ error: 'Password change requests are not configured.' }, 500);
  }

  const authorization = request.headers.get('Authorization');
  if (!authorization) {
    return jsonResponse({ error: 'Please sign in first.' }, 401);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  const requesterEmail = user?.email?.trim().toLowerCase();
  if (authError || !user || !requesterEmail) {
    return jsonResponse({ error: 'Please sign in first.' }, 401);
  }
  if (requesterEmail === adminEmail) {
    return jsonResponse({ error: 'The admin account cannot request a password change here.' }, 403);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: employee, error: employeeError } = await serviceClient
    .from('employees')
    .select('id, employee_id, full_name, branch, email')
    .ilike('email', requesterEmail.replace(/[\\%_]/g, '\\$&'))
    .limit(1)
    .maybeSingle();

  if (employeeError) {
    console.error('Unable to load requester for password change request:', employeeError.message);
    return jsonResponse({ error: 'Unable to load your requester account.' }, 500);
  }
  if (!employee) {
    return jsonResponse({ error: 'No requester account is linked to your email.' }, 404);
  }

  const { data: existing } = await serviceClient
    .from('password_change_requests')
    .select('requested_at')
    .eq('employee_id', employee.id)
    .eq('status', 'pending')
    .maybeSingle();
  if (existing) {
    return jsonResponse({ success: true, alreadyPending: true, requestedAt: existing.requested_at });
  }

  const { data: created, error: insertError } = await serviceClient
    .from('password_change_requests')
    .insert({ employee_id: employee.id, requester_email: requesterEmail, requester_name: employee.full_name })
    .select('requested_at')
    .single();

  if (insertError) {
    // Unique index on pending requests: another request was created at the same moment.
    if (insertError.code === '23505') return jsonResponse({ success: true, alreadyPending: true });
    console.error('Unable to record password change request:', insertError.message);
    return jsonResponse({ error: 'Unable to send your request. Please try again.' }, 500);
  }

  // The request is saved; the email is a courtesy, so a failure is reported but not fatal.
  const siteUrl = (Deno.env.get('SITE_URL') ?? request.headers.get('Origin') ?? '').replace(/\/+$/, '');
  const name = employee.full_name?.trim() || requesterEmail;
  let emailSent = true;
  try {
    await sendSystemEmail({
      to: adminEmail,
      subject: `Password change requested by ${name}`,
      text: [
        'Hello Admin,',
        '',
        `${name} asked to have their Multimedia Request Hub password changed.`,
        `Employee ID: ${employee.employee_id}`,
        `Branch: ${employee.branch}`,
        `Email: ${requesterEmail}`,
        '',
        'Set a temporary password for them in Manage Requester Account.',
        ...(siteUrl ? [`${siteUrl}/requester-accounts`] : []),
      ].join('\n'),
      html: renderSystemEmail({
        title: `Password change requested by ${name}`,
        greetingName: 'Admin',
        bodyHtml: [
          `<strong>${escapeHtml(name)}</strong> asked to have their Multimedia Request Hub password changed.`,
          `Employee ID: <strong>${escapeHtml(employee.employee_id)}</strong><br>Branch: <strong>${escapeHtml(employee.branch)}</strong><br>Email: <strong>${escapeHtml(requesterEmail)}</strong>`,
          'Set a temporary password for them in Manage Requester Account. Reqi will email it to them automatically.',
        ],
        button: siteUrl ? { label: 'Open Manage Requester Account', url: `${siteUrl}/requester-accounts` } : undefined,
        closingHtml: "If this request looks unexpected, check with the requester before changing their password.",
      }),
    });
  } catch (error) {
    emailSent = false;
    console.error('Password change request saved, but the admin email failed:', error instanceof Error ? error.message : error);
  }

  return jsonResponse({ success: true, alreadyPending: false, requestedAt: created.requested_at, emailSent });
});
