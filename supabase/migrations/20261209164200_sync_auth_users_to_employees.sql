CREATE OR REPLACE FUNCTION public.sync_auth_user_to_employee()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  requester_email TEXT := lower(nullif(btrim(NEW.email), ''));
  requester_employee_id TEXT := nullif(btrim(NEW.raw_user_meta_data ->> 'employee_id'), '');
  requester_name TEXT := nullif(
    btrim(coalesce(
      NEW.raw_user_meta_data ->> 'full_name',
      NEW.raw_user_meta_data ->> 'name'
    )),
    ''
  );
  requester_branch TEXT := nullif(btrim(NEW.raw_user_meta_data ->> 'branch'), '');
  employee_row_id UUID;
BEGIN
  IF requester_email IS NULL
    OR requester_employee_id IS NULL
    OR requester_employee_id !~ '^[0-9]{4}-[0-9]{3}$'
    OR requester_name IS NULL
    OR requester_branch IS NULL
  THEN
    RETURN NEW;
  END IF;

  SELECT id
  INTO employee_row_id
  FROM public.employees
  WHERE lower(email) = requester_email
  ORDER BY created_at
  LIMIT 1
  FOR UPDATE;

  IF employee_row_id IS NOT NULL THEN
    UPDATE public.employees
    SET employee_id = requester_employee_id,
        full_name = requester_name,
        branch = requester_branch,
        email = requester_email
    WHERE id = employee_row_id
    RETURNING id INTO employee_row_id;
  ELSE
    INSERT INTO public.employees (employee_id, full_name, branch, email)
    VALUES (requester_employee_id, requester_name, requester_branch, requester_email)
    ON CONFLICT (employee_id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        branch = EXCLUDED.branch,
        email = EXCLUDED.email
    WHERE public.employees.email IS NULL
       OR lower(public.employees.email) = EXCLUDED.email
    RETURNING id INTO employee_row_id;
  END IF;

  IF employee_row_id IS NULL THEN
    RAISE EXCEPTION 'Employee ID is already associated with another requester account.';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.sync_auth_user_to_employee() FROM PUBLIC;

DROP TRIGGER IF EXISTS sync_employee_after_auth_user_insert ON auth.users;
CREATE TRIGGER sync_employee_after_auth_user_insert
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.sync_auth_user_to_employee();

DROP TRIGGER IF EXISTS sync_employee_after_auth_user_update ON auth.users;
CREATE TRIGGER sync_employee_after_auth_user_update
AFTER UPDATE OF email, raw_user_meta_data ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.sync_auth_user_to_employee();

UPDATE public.employees AS employee
SET employee_id = btrim(auth_user.raw_user_meta_data ->> 'employee_id'),
    full_name = btrim(coalesce(
      auth_user.raw_user_meta_data ->> 'full_name',
      auth_user.raw_user_meta_data ->> 'name'
    )),
    branch = btrim(auth_user.raw_user_meta_data ->> 'branch'),
    email = lower(btrim(auth_user.email))
FROM auth.users AS auth_user
WHERE employee.id = (
    SELECT matching_employee.id
    FROM public.employees AS matching_employee
    WHERE lower(matching_employee.email) = lower(btrim(auth_user.email))
    ORDER BY matching_employee.created_at
    LIMIT 1
  )
  AND btrim(auth_user.raw_user_meta_data ->> 'employee_id') ~ '^[0-9]{4}-[0-9]{3}$'
  AND nullif(btrim(coalesce(
    auth_user.raw_user_meta_data ->> 'full_name',
    auth_user.raw_user_meta_data ->> 'name'
  )), '') IS NOT NULL
  AND nullif(btrim(auth_user.raw_user_meta_data ->> 'branch'), '') IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.employees AS conflicting_employee
    WHERE conflicting_employee.employee_id = btrim(auth_user.raw_user_meta_data ->> 'employee_id')
      AND conflicting_employee.id <> employee.id
  );

INSERT INTO public.employees (employee_id, full_name, branch, email)
SELECT btrim(auth_user.raw_user_meta_data ->> 'employee_id'),
       btrim(coalesce(
         auth_user.raw_user_meta_data ->> 'full_name',
         auth_user.raw_user_meta_data ->> 'name'
       )),
       btrim(auth_user.raw_user_meta_data ->> 'branch'),
       lower(btrim(auth_user.email))
FROM auth.users AS auth_user
WHERE nullif(lower(btrim(auth_user.email)), '') IS NOT NULL
  AND btrim(auth_user.raw_user_meta_data ->> 'employee_id') ~ '^[0-9]{4}-[0-9]{3}$'
  AND nullif(btrim(coalesce(
    auth_user.raw_user_meta_data ->> 'full_name',
    auth_user.raw_user_meta_data ->> 'name'
  )), '') IS NOT NULL
  AND nullif(btrim(auth_user.raw_user_meta_data ->> 'branch'), '') IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.employees AS employee
    WHERE lower(employee.email) = lower(btrim(auth_user.email))
  )
ON CONFLICT (employee_id) DO UPDATE
SET full_name = EXCLUDED.full_name,
    branch = EXCLUDED.branch,
    email = EXCLUDED.email
WHERE public.employees.email IS NULL
   OR lower(public.employees.email) = EXCLUDED.email;
