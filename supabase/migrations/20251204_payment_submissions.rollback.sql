BEGIN;

DROP FUNCTION IF EXISTS public.review_payment_submission(uuid, boolean, text);
DROP FUNCTION IF EXISTS public.submit_payment_proof(integer, integer, text, text, text);
DROP FUNCTION IF EXISTS private.notify_staff_payment_submission(text, text);

DROP POLICY IF EXISTS payment_proofs_delete_own ON storage.objects;
DROP POLICY IF EXISTS payment_proofs_select_own ON storage.objects;
DROP POLICY IF EXISTS payment_proofs_select_staff ON storage.objects;
DROP POLICY IF EXISTS payment_proofs_insert_own ON storage.objects;
DELETE FROM storage.objects WHERE bucket_id = 'payment-proofs';
DELETE FROM storage.buckets WHERE id = 'payment-proofs';

DROP POLICY IF EXISTS payment_submissions_select_own ON public.payment_submissions;
DROP POLICY IF EXISTS payment_submissions_select_staff ON public.payment_submissions;
DROP TABLE IF EXISTS public.payment_submissions;
DROP TYPE IF EXISTS public.payment_submission_status;

COMMIT;
