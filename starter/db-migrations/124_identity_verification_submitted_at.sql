ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS id_verification_submitted_at TIMESTAMPTZ;

UPDATE public.users
SET id_verification_submitted_at = NOW()
WHERE LOWER(COALESCE(id_verification_status, '')) IN ('pending', 'submitted', 'under_review')
  AND id_verification_submitted_at IS NULL;
