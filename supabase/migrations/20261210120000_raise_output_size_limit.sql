-- Completed request outputs may be up to 1 GB (1024^3 bytes).
-- The project's global Storage upload limit (Dashboard -> Storage -> Settings) must be at least this high.
UPDATE storage.buckets
SET file_size_limit = 1073741824
WHERE id = 'request-outputs';
