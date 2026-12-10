-- Requesters may delete their own requests while they are still pending (not yet started).
-- This policy is OR'd with the admin-only delete policy. msmanaran.bugemco@gmail.com stays
-- unable to delete requests, as requested earlier.
DROP POLICY IF EXISTS "Requesters can delete their own pending requests" ON public.requests;
CREATE POLICY "Requesters can delete their own pending requests"
ON public.requests
FOR DELETE
TO authenticated
USING (
  status = 'pending'
  AND lower(auth.jwt() ->> 'email') <> 'msmanaran.bugemco@gmail.com'
  AND EXISTS (
    SELECT 1
    FROM public.employees AS employee
    WHERE employee.id = requests.employee_id
      AND lower(employee.email) = lower(auth.jwt() ->> 'email')
  )
);
