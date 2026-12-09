DROP POLICY IF EXISTS "Allow public insert access on employees" ON public.employees;
CREATE POLICY "Allow public insert access on employees"
ON public.employees FOR INSERT
WITH CHECK (lower(auth.jwt() ->> 'email') IS DISTINCT FROM 'l.c.manaran@bugemco.coop');

DROP POLICY IF EXISTS "Allow public update access on employees" ON public.employees;
CREATE POLICY "Allow public update access on employees"
ON public.employees FOR UPDATE
USING (lower(auth.jwt() ->> 'email') IS DISTINCT FROM 'l.c.manaran@bugemco.coop')
WITH CHECK (lower(auth.jwt() ->> 'email') IS DISTINCT FROM 'l.c.manaran@bugemco.coop');

DROP POLICY IF EXISTS "Allow public insert access on requests" ON public.requests;
CREATE POLICY "Allow public insert access on requests"
ON public.requests FOR INSERT
WITH CHECK (lower(auth.jwt() ->> 'email') IS DISTINCT FROM 'l.c.manaran@bugemco.coop');

DROP POLICY IF EXISTS "Allow public update access on requests" ON public.requests;
CREATE POLICY "Allow public update access on requests"
ON public.requests FOR UPDATE
USING (lower(auth.jwt() ->> 'email') IS DISTINCT FROM 'l.c.manaran@bugemco.coop')
WITH CHECK (lower(auth.jwt() ->> 'email') IS DISTINCT FROM 'l.c.manaran@bugemco.coop');

DROP POLICY IF EXISTS "Allow public delete access on requests" ON public.requests;
CREATE POLICY "Allow public delete access on requests"
ON public.requests FOR DELETE
USING (lower(auth.jwt() ->> 'email') IS DISTINCT FROM 'l.c.manaran@bugemco.coop');

DROP POLICY IF EXISTS "Public insert request assets" ON storage.objects;
CREATE POLICY "Public insert request assets"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'request-assets'
  AND lower(auth.jwt() ->> 'email') IS DISTINCT FROM 'l.c.manaran@bugemco.coop'
);
