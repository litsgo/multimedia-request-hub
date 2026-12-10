import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  AuthUserLookupError,
  DuplicateRequesterAuthUserError,
  findRequesterAuthUserId,
} from '../_shared/requester-auth.ts';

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
  const adminEmail = (Deno.env.get('ADMIN_EMAIL') ?? 'multimediabugemco@gmail.com').trim().toLowerCase();

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Requester password updates are not configured.' }, 500);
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
    return jsonResponse({ error: 'Only admins can set requester passwords.' }, 403);
  }

  let body: { employeeId?: unknown; temporaryPassword?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid request body.' }, 400);
  }

  const employeeId = typeof body.employeeId === 'string' ? body.employeeId.trim() : '';
  const temporaryPassword = typeof body.temporaryPassword === 'string' ? body.temporaryPassword : '';
  if (!employeeId) {
    return jsonResponse({ error: 'A requester account ID is required.' }, 400);
  }
  if (temporaryPassword.trim().length < 8 || temporaryPassword.length > 128) {
    return jsonResponse({ error: 'Temporary passwords must be between 8 and 128 characters.' }, 400);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: employee, error: employeeError } = await serviceClient
    .from('employees')
    .select('employee_id, email')
    .eq('id', employeeId)
    .maybeSingle();

  if (employeeError) {
    console.error('Unable to load requester for password update:', employeeError.message);
    return jsonResponse({ error: 'Unable to load the requester account.' }, 500);
  }
  if (!employee) {
    return jsonResponse({ error: 'Requester account not found.' }, 404);
  }
  if (employee.email?.trim().toLowerCase() === adminEmail) {
    return jsonResponse({ error: 'The configured admin account cannot be changed here.' }, 403);
  }

  let authUserId: string | null;
  try {
    authUserId = await findRequesterAuthUserId(
      ({ page, perPage }) => serviceClient.auth.admin.listUsers({ page, perPage }),
      employee.email,
      employee.employee_id,
    );
  } catch (error) {
    if (error instanceof DuplicateRequesterAuthUserError) {
      return jsonResponse({ error: 'Multiple Supabase Auth accounts match this requester. Resolve the duplicate first.' }, 409);
    }
    if (error instanceof AuthUserLookupError) {
      console.error(error.message);
      return jsonResponse({ error: 'Unable to find the requester Supabase Auth account.' }, 500);
    }
    throw error;
  }

  if (!authUserId) {
    return jsonResponse({ error: 'No Supabase Auth account is linked to this requester.' }, 404);
  }
  if (authUserId === user.id) {
    return jsonResponse({ error: 'You cannot change the admin account password here.' }, 403);
  }

  const { error: updateError } = await serviceClient.auth.admin.updateUserById(authUserId, {
    password: temporaryPassword,
  });

  if (updateError) {
    console.error('Unable to set requester temporary password:', updateError.message);
    return jsonResponse({ error: 'Unable to update the requester password.' }, 500);
  }

  return jsonResponse({ success: true });
});
