import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { isValidEmployeeId } from '@/lib/requester-profile';

export interface RequesterAccountDetails {
  employee_id: string;
  full_name: string;
  branch: string;
  email: string;
}

export async function syncRequesterAccountFromUser(
  user: Pick<User, 'email' | 'user_metadata'>,
  saveAccount: (details: RequesterAccountDetails) => Promise<void> = saveRequesterAccount,
): Promise<boolean> {
  const { employee_id, full_name, branch } = user.user_metadata ?? {};
  if (
    !user.email ||
    typeof employee_id !== 'string' ||
    typeof full_name !== 'string' ||
    typeof branch !== 'string'
  ) {
    return false;
  }

  await saveAccount({ employee_id, full_name, branch, email: user.email });
  return true;
}

export async function saveRequesterAccount(details: RequesterAccountDetails): Promise<void> {
  const employeeId = details.employee_id.trim();
  const fullName = details.full_name.trim();
  const branch = details.branch.trim();
  const email = details.email.trim().toLowerCase();

  if (!isValidEmployeeId(employeeId)) {
    throw new Error('Employee ID must be in YYYY-BBB format, such as 2025-322.');
  }
  if (!fullName || !branch || !email) {
    throw new Error('Requester name, branch, and email are required.');
  }

  const account = {
    employee_id: employeeId,
    full_name: fullName,
    branch,
    email,
  };

  const { data: byEmail, error: emailLookupError } = await supabase
    .from('employees')
    .select('id')
    .ilike('email', email)
    .maybeSingle();

  if (emailLookupError) throw emailLookupError;

  if (byEmail) {
    const { data, error } = await supabase
      .from('employees')
      .update(account)
      .eq('id', byEmail.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error('The requester account could not be updated.');
    return;
  }

  const { data: byEmployeeId, error: employeeIdLookupError } = await supabase
    .from('employees')
    .select('id, email')
    .eq('employee_id', employeeId)
    .maybeSingle();

  if (employeeIdLookupError) throw employeeIdLookupError;

  if (byEmployeeId) {
    if (byEmployeeId.email && byEmployeeId.email.toLowerCase() !== email) {
      throw new Error('This employee ID is already associated with another account.');
    }

    const { data, error } = await supabase
      .from('employees')
      .update(account)
      .eq('id', byEmployeeId.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error('The requester account could not be updated.');
    return;
  }

  const { error } = await supabase.from('employees').insert(account);
  if (error) throw error;
}
