-- The admin can reject a pending password change request, optionally with a reason
-- that the requester sees on their profile.
ALTER TABLE public.password_change_requests
  DROP CONSTRAINT IF EXISTS password_change_requests_status_check;
ALTER TABLE public.password_change_requests
  ADD CONSTRAINT password_change_requests_status_check CHECK (status IN ('pending', 'resolved', 'rejected'));

ALTER TABLE public.password_change_requests
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT CHECK (char_length(rejection_reason) <= 300);

-- Only the admin, only pending requests, and only to mark them rejected.
DROP POLICY IF EXISTS "Admin can reject password change requests" ON public.password_change_requests;
CREATE POLICY "Admin can reject password change requests"
ON public.password_change_requests
FOR UPDATE
TO authenticated
USING (lower(auth.jwt() ->> 'email') = 'multimediabugemco@gmail.com' AND status = 'pending')
WITH CHECK (lower(auth.jwt() ->> 'email') = 'multimediabugemco@gmail.com' AND status = 'rejected');
