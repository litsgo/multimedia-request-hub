-- Optional message the admin writes to the requester when completing a request.
-- It is included in the output email and shown with the request.
ALTER TABLE public.requests
  ADD COLUMN IF NOT EXISTS completion_message TEXT CHECK (char_length(completion_message) <= 1000);
