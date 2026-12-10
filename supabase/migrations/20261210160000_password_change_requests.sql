-- Requesters can ask the admin to change their password. Requests are created only by the
-- request-password-change edge function (service role), which also emails the admin; the admin
-- resolves them by setting a temporary password (set-requester-password marks them resolved).
CREATE TABLE IF NOT EXISTS public.password_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  requester_email TEXT NOT NULL,
  requester_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved')),
  requested_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  resolved_at TIMESTAMP WITH TIME ZONE
);

-- At most one open request per requester.
CREATE UNIQUE INDEX IF NOT EXISTS idx_password_change_requests_one_pending
  ON public.password_change_requests (employee_id)
  WHERE status = 'pending';

ALTER TABLE public.password_change_requests ENABLE ROW LEVEL SECURITY;

-- The admin sees every request; a requester sees only their own. No insert/update/delete
-- policies: only the edge functions (service role) write to this table.
DROP POLICY IF EXISTS "Admin can read password change requests" ON public.password_change_requests;
CREATE POLICY "Admin can read password change requests"
ON public.password_change_requests
FOR SELECT
TO authenticated
USING (lower(auth.jwt() ->> 'email') = 'multimediabugemco@gmail.com');

DROP POLICY IF EXISTS "Requesters can read their own password change requests" ON public.password_change_requests;
CREATE POLICY "Requesters can read their own password change requests"
ON public.password_change_requests
FOR SELECT
TO authenticated
USING (lower(requester_email) = lower(auth.jwt() ->> 'email'));
