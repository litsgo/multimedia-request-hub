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

function getRequesterImagePaths(value: string | null): string[] | null {
  if (!value) return [];

  let candidates: unknown;
  try {
    candidates = JSON.parse(value);
  } catch {
    candidates = [value];
  }

  const imageUrls = Array.isArray(candidates) ? candidates : [candidates];
  const paths: string[] = [];
  const bucketPath = '/storage/v1/object/public/request-assets/';

  for (const imageUrl of imageUrls) {
    if (typeof imageUrl !== 'string') return null;

    let pathName: string;
    try {
      pathName = new URL(imageUrl).pathname;
    } catch {
      return null;
    }

    const bucketIndex = pathName.indexOf(bucketPath);
    if (bucketIndex < 0) return null;

    let objectPath: string;
    try {
      objectPath = decodeURIComponent(pathName.slice(bucketIndex + bucketPath.length));
    } catch {
      return null;
    }

    const pathParts = objectPath.split('/');
    if (
      pathParts.length !== 3 ||
      pathParts[0] !== 'facebook-posts' ||
      pathParts.some((part) => !part || part === '.' || part === '..')
    ) {
      return null;
    }
    paths.push(objectPath);
  }

  return [...new Set(paths)];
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
    return jsonResponse({ error: 'Requester account deletion is not configured.' }, 500);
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
    return jsonResponse({ error: 'Only admins can delete requester accounts.' }, 403);
  }

  let body: { employeeId?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid request body.' }, 400);
  }

  const employeeId = typeof body.employeeId === 'string' ? body.employeeId.trim() : '';
  if (!employeeId) {
    return jsonResponse({ error: 'A requester account ID is required.' }, 400);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: employee, error: employeeLookupError } = await serviceClient
    .from('employees')
    .select('id, employee_id, email')
    .eq('id', employeeId)
    .maybeSingle();

  if (employeeLookupError) {
    console.error('Unable to load requester account for deletion:', employeeLookupError.message);
    return jsonResponse({ error: 'Unable to load the requester account.' }, 500);
  }
  if (!employee) {
    return jsonResponse({ success: true, authUserDeleted: false, employeeDeleted: false });
  }

  const { data: requests, error: requestsError } = await serviceClient
    .from('requests')
    .select('id, completion_output_path, facebook_post_image_url')
    .eq('employee_id', employee.id);

  if (requestsError) {
    console.error('Unable to load requester requests for deletion:', requestsError.message);
    return jsonResponse({ error: "Unable to load the requester's requests." }, 500);
  }

  const outputPaths: string[] = [];
  for (const requestRecord of requests) {
    const outputPath = requestRecord.completion_output_path;
    if (!outputPath) continue;

    const pathParts = outputPath.split('/');
    if (pathParts.length !== 2 || pathParts[0] !== requestRecord.id || pathParts[1].includes('..')) {
      return jsonResponse({ error: 'A linked request output has an invalid storage path.' }, 409);
    }
    outputPaths.push(outputPath);
  }

  const requesterImagePaths: string[] = [];
  for (const requestRecord of requests) {
    const paths = getRequesterImagePaths(requestRecord.facebook_post_image_url);
    if (!paths) {
      return jsonResponse({ error: 'A linked request image has an invalid storage URL.' }, 409);
    }
    requesterImagePaths.push(...paths);
  }

  const normalizedEmail = employee.email?.trim().toLowerCase() ?? '';
  if (normalizedEmail && normalizedEmail === adminEmail) {
    return jsonResponse({ error: 'The configured admin account cannot be deleted here.' }, 403);
  }

  let authUserId: string | null;
  try {
    authUserId = await findRequesterAuthUserId(
      ({ page, perPage }) => serviceClient.auth.admin.listUsers({ page, perPage }),
      normalizedEmail,
      employee.employee_id,
    );
  } catch (error) {
    if (error instanceof DuplicateRequesterAuthUserError) {
      return jsonResponse({ error: 'Multiple Supabase Auth accounts match this requester. Resolve the duplicate before deleting.' }, 409);
    }
    if (error instanceof AuthUserLookupError) {
      console.error(error.message);
      return jsonResponse({ error: "Unable to find the requester's Supabase Auth account." }, 500);
    }
    throw error;
  }

  if (authUserId === user.id) {
    return jsonResponse({ error: 'You cannot delete the admin account currently signed in.' }, 403);
  }

  if (authUserId) {
    const { error } = await serviceClient.auth.admin.deleteUser(authUserId);
    if (error) {
      console.error('Unable to delete Supabase Auth user:', error.message);
      return jsonResponse({ error: "Unable to delete the requester's Supabase Auth account." }, 500);
    }
  }

  if (outputPaths.length > 0) {
    const { error } = await serviceClient.storage.from('request-outputs').remove(outputPaths);
    if (error) {
      console.error('Auth account was deleted, but request outputs could not be removed:', error.message);
      return jsonResponse({
        error: 'The Auth account was deleted, but linked output files could not be removed. Retry the deletion to finish cleanup.',
        authUserDeleted: Boolean(authUserId),
      }, 500);
    }
  }

  for (let index = 0; index < requesterImagePaths.length; index += 100) {
    const paths = requesterImagePaths.slice(index, index + 100);
    const { error } = await serviceClient.storage.from('request-assets').remove(paths);
    if (error) {
      console.error('Auth account was deleted, but requester images could not be removed:', error.message);
      return jsonResponse({
        error: 'The Auth account was deleted, but requester images could not be removed. Retry the deletion to finish cleanup.',
        authUserDeleted: Boolean(authUserId),
      }, 500);
    }
  }

  const { data: deletedEmployee, error: employeeDeleteError } = await serviceClient
    .from('employees')
    .delete()
    .eq('id', employee.id)
    .select('id')
    .maybeSingle();

  if (employeeDeleteError || !deletedEmployee) {
    console.error('Auth account was deleted, but requester record cleanup failed:', employeeDeleteError?.message ?? 'Requester record not found.');
    return jsonResponse({
      error: authUserId
        ? 'The Auth account was deleted, but the requester record could not be removed. Retry the deletion to finish cleanup.'
        : 'The requester record could not be removed. Retry the deletion to finish cleanup.',
      authUserDeleted: Boolean(authUserId),
    }, 500);
  }

  return jsonResponse({
    success: true,
    authUserDeleted: Boolean(authUserId),
    employeeDeleted: true,
    deletedRequestCount: requests.length,
  });
});
