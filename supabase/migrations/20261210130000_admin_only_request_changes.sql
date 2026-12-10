-- Only the signed-in admin may change or delete requests from the website.
-- Anonymous visitors and requesters can no longer edit or delete them.
-- Completion still goes through complete-request-with-output (service role), so
-- marking a request completed from the browser stays blocked.
DROP POLICY IF EXISTS "Allow public update access on requests" ON public.requests;
CREATE POLICY "Allow public update access on requests"
ON public.requests
FOR UPDATE
USING (lower(auth.jwt() ->> 'email') = 'multimediabugemco@gmail.com')
WITH CHECK (
  lower(auth.jwt() ->> 'email') = 'multimediabugemco@gmail.com'
  AND status <> 'completed'
);

DROP POLICY IF EXISTS "Allow public delete access on requests" ON public.requests;
CREATE POLICY "Allow public delete access on requests"
ON public.requests
FOR DELETE
USING (lower(auth.jwt() ->> 'email') = 'multimediabugemco@gmail.com');
