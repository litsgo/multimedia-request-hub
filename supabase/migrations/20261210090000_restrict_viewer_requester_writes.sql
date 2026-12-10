-- msmanaran.bugemco@gmail.com can view all requests and submit their own,
-- but, like the read-only viewer, must not edit or delete requests.
DROP POLICY IF EXISTS "Allow public update access on requests" ON public.requests;
CREATE POLICY "Allow public update access on requests"
ON public.requests
FOR UPDATE
USING (
  coalesce(lower(auth.jwt() ->> 'email'), '') NOT IN ('l.c.manaran@bugemco.coop', 'msmanaran.bugemco@gmail.com')
)
WITH CHECK (
  coalesce(lower(auth.jwt() ->> 'email'), '') NOT IN ('l.c.manaran@bugemco.coop', 'msmanaran.bugemco@gmail.com')
  AND status <> 'completed'
);

DROP POLICY IF EXISTS "Allow public delete access on requests" ON public.requests;
CREATE POLICY "Allow public delete access on requests"
ON public.requests
FOR DELETE
USING (
  coalesce(lower(auth.jwt() ->> 'email'), '') NOT IN ('l.c.manaran@bugemco.coop', 'msmanaran.bugemco@gmail.com')
);
