-- Keep a permanent record of every deleted request so the admin can see what was removed,
-- by whom, and when. A trigger writes the log, so every delete path is covered: requesters
-- deleting their own pending requests, the admin's Delete button, and account deletion.
CREATE TABLE IF NOT EXISTS public.request_deletion_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL,
  task_id TEXT,
  task_type TEXT,
  task_description TEXT,
  status_at_deletion TEXT,
  date_requested TIMESTAMP WITH TIME ZONE,
  target_completion_date TIMESTAMP WITH TIME ZONE,
  requester_name TEXT,
  requester_employee_id TEXT,
  requester_email TEXT,
  deleted_by_email TEXT,
  -- 'requester' (deleted their own request), 'admin', or 'system' (e.g. the account was deleted)
  deleted_by_role TEXT NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_request_deletion_logs_deleted_at
  ON public.request_deletion_logs (deleted_at DESC);

ALTER TABLE public.request_deletion_logs ENABLE ROW LEVEL SECURITY;

-- Only the admin can read the log. There are no insert/update/delete policies, so the log
-- cannot be written or altered from the website; only the trigger below adds entries.
DROP POLICY IF EXISTS "Admin can read request deletion logs" ON public.request_deletion_logs;
CREATE POLICY "Admin can read request deletion logs"
ON public.request_deletion_logs
FOR SELECT
TO authenticated
USING (lower(auth.jwt() ->> 'email') = 'multimediabugemco@gmail.com');

CREATE OR REPLACE FUNCTION public.log_request_deletion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  actor_email TEXT := lower(nullif(auth.jwt() ->> 'email', ''));
  requester public.employees%ROWTYPE;
  actor_role TEXT;
BEGIN
  -- During an account deletion the employee row may already be gone; the log keeps what it can.
  SELECT * INTO requester FROM public.employees WHERE id = OLD.employee_id;

  actor_role := CASE
    WHEN actor_email IS NULL THEN 'system'
    WHEN actor_email = 'multimediabugemco@gmail.com' THEN 'admin'
    WHEN actor_email = lower(requester.email) THEN 'requester'
    ELSE 'other'
  END;

  INSERT INTO public.request_deletion_logs (
    request_id, task_id, task_type, task_description, status_at_deletion,
    date_requested, target_completion_date,
    requester_name, requester_employee_id, requester_email,
    deleted_by_email, deleted_by_role
  )
  VALUES (
    OLD.id, OLD.task_id, OLD.task_type::TEXT, OLD.task_description, OLD.status::TEXT,
    OLD.date_requested, OLD.target_completion_date,
    requester.full_name, requester.employee_id, requester.email,
    actor_email, actor_role
  );

  RETURN OLD;
END;
$function$;

REVOKE ALL ON FUNCTION public.log_request_deletion() FROM PUBLIC;

DROP TRIGGER IF EXISTS log_request_deletion_before_delete ON public.requests;
CREATE TRIGGER log_request_deletion_before_delete
BEFORE DELETE ON public.requests
FOR EACH ROW
EXECUTE FUNCTION public.log_request_deletion();
