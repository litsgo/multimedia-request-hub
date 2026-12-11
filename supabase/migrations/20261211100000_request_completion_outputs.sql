-- A completed request can have several output files: [{ "path": "...", "name": "..." }].
-- completion_output_path/name keep the first file for older code and existing rows.
ALTER TABLE public.requests
  ADD COLUMN IF NOT EXISTS completion_outputs JSONB
  CHECK (completion_outputs IS NULL OR jsonb_typeof(completion_outputs) = 'array');

UPDATE public.requests
SET completion_outputs = jsonb_build_array(
  jsonb_build_object('path', completion_output_path, 'name', coalesce(completion_output_name, 'output'))
)
WHERE completion_output_path IS NOT NULL AND completion_outputs IS NULL;
