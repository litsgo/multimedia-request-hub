-- Requesters keep deleted requests in their My Requests history. The deletion log now saves
-- the rest of the request (notes, completion details, files) and who it belonged to, and a
-- requester can read the log entries for their own requests (the admin still reads all).
ALTER TABLE public.request_deletion_logs
  ADD COLUMN IF NOT EXISTS employee_id UUID,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS dimension TEXT,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS completion_message TEXT,
  ADD COLUMN IF NOT EXISTS completion_outputs JSONB;

CREATE INDEX IF NOT EXISTS idx_request_deletion_logs_employee_id
  ON public.request_deletion_logs (employee_id);

-- Link older entries to their requester account by employee ID, then by email.
UPDATE public.request_deletion_logs AS log
SET employee_id = employee.id
FROM public.employees AS employee
WHERE log.employee_id IS NULL
  AND log.requester_employee_id IS NOT NULL
  AND employee.employee_id = log.requester_employee_id;

UPDATE public.request_deletion_logs AS log
SET employee_id = employee.id
FROM public.employees AS employee
WHERE log.employee_id IS NULL
  AND log.requester_email IS NOT NULL
  AND lower(employee.email) = lower(log.requester_email);

DROP POLICY IF EXISTS "Requesters can read their own deleted requests" ON public.request_deletion_logs;
CREATE POLICY "Requesters can read their own deleted requests"
ON public.request_deletion_logs
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.employees AS employee
    WHERE employee.id = request_deletion_logs.employee_id
      AND lower(employee.email) = lower(auth.jwt() ->> 'email')
  )
);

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
    deleted_by_email, deleted_by_role,
    employee_id, notes, dimension, completed_at, completion_message, completion_outputs
  )
  VALUES (
    OLD.id, OLD.task_id, OLD.task_type::TEXT, OLD.task_description, OLD.status::TEXT,
    OLD.date_requested, OLD.target_completion_date,
    requester.full_name, requester.employee_id, requester.email,
    actor_email, actor_role,
    OLD.employee_id, OLD.notes, OLD.dimension, OLD.completed_at, OLD.completion_message,
    coalesce(
      OLD.completion_outputs,
      CASE
        WHEN OLD.completion_output_path IS NOT NULL THEN jsonb_build_array(
          jsonb_build_object('path', OLD.completion_output_path, 'name', coalesce(OLD.completion_output_name, 'output'))
        )
      END
    )
  );

  RETURN OLD;
END;
$function$;

REVOKE ALL ON FUNCTION public.log_request_deletion() FROM PUBLIC;
