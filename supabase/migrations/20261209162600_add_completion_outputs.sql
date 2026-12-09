ALTER TABLE public.requests
  ADD COLUMN IF NOT EXISTS completion_output_path TEXT,
  ADD COLUMN IF NOT EXISTS completion_output_name TEXT,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITH TIME ZONE;

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('request-outputs', 'request-outputs', false, 52428800)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit;

CREATE POLICY "Admins can upload request completion outputs"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'request-outputs'
  AND lower(auth.jwt() ->> 'email') = 'multimediabugemco@gmail.com'
);

DROP POLICY IF EXISTS "Allow public update access on requests" ON public.requests;
CREATE POLICY "Allow public update access on requests"
ON public.requests
FOR UPDATE
USING (lower(auth.jwt() ->> 'email') IS DISTINCT FROM 'l.c.manaran@bugemco.coop')
WITH CHECK (
  lower(auth.jwt() ->> 'email') IS DISTINCT FROM 'l.c.manaran@bugemco.coop'
  AND status <> 'completed'
);
