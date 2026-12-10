interface AuthUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown> | null;
}

interface UserPage {
  data: { users: AuthUser[] };
  error: { message: string } | null;
}

type ListUsers = (params: { page: number; perPage: number }) => Promise<UserPage>;

export class AuthUserLookupError extends Error {}

export class DuplicateRequesterAuthUserError extends Error {}

export async function findRequesterAuthUserId(
  listUsers: ListUsers,
  email: string | null,
  employeeId: string,
): Promise<string | null> {
  const normalizedEmail = email?.trim().toLowerCase() ?? '';
  const normalizedEmployeeId = employeeId.trim();
  const employeeIdMatches: string[] = [];
  const perPage = 100;

  for (let page = 1; ; page += 1) {
    const { data, error } = await listUsers({ page, perPage });
    if (error) throw new AuthUserLookupError('Unable to list Supabase Auth users.');

    const emailMatch = normalizedEmail
      ? data.users.find((user) => user.email?.trim().toLowerCase() === normalizedEmail)
      : undefined;
    if (emailMatch) return emailMatch.id;

    employeeIdMatches.push(
      ...data.users
        .filter((user) => {
          const userEmployeeId = user.user_metadata?.employee_id;
          return typeof userEmployeeId === 'string' && userEmployeeId.trim() === normalizedEmployeeId;
        })
        .map((user) => user.id),
    );

    if (data.users.length < perPage) break;
  }

  if (employeeIdMatches.length > 1) {
    throw new DuplicateRequesterAuthUserError('Multiple Supabase Auth users match this requester.');
  }

  return employeeIdMatches[0] ?? null;
}
