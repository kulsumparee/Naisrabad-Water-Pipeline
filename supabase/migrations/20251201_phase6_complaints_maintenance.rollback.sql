BEGIN;

DROP POLICY IF EXISTS maintenance_update_ops ON public.maintenance_jobs;
DROP POLICY IF EXISTS maintenance_insert_ops ON public.maintenance_jobs;
DROP POLICY IF EXISTS maintenance_select_ops ON public.maintenance_jobs;
DROP POLICY IF EXISTS complaints_select_own ON public.complaints;
DROP POLICY IF EXISTS complaints_select_ops ON public.complaints;
DROP POLICY IF EXISTS profiles_select_staff_ops ON public.profiles;

DROP TRIGGER IF EXISTS complaints_notify_member ON public.complaints;
DROP TRIGGER IF EXISTS maintenance_jobs_touch_updated_at ON public.maintenance_jobs;
DROP TRIGGER IF EXISTS maintenance_jobs_fill_code ON public.maintenance_jobs;
DROP TRIGGER IF EXISTS complaints_touch_updated_at ON public.complaints;
DROP TRIGGER IF EXISTS complaints_fill_code ON public.complaints;

DROP FUNCTION IF EXISTS public.update_complaint(uuid, public.complaint_status, uuid, text);
DROP FUNCTION IF EXISTS public.submit_complaint(text, text, uuid, uuid);
DROP FUNCTION IF EXISTS private.notify_on_complaint();
DROP FUNCTION IF EXISTS private.fill_maintenance_code();
DROP FUNCTION IF EXISTS private.fill_complaint_code();
DROP FUNCTION IF EXISTS private.next_maintenance_code(timestamptz);
DROP FUNCTION IF EXISTS private.next_complaint_code(timestamptz);

DROP TABLE IF EXISTS public.maintenance_jobs;
DROP TABLE IF EXISTS public.complaints;
DROP TABLE IF EXISTS public.maintenance_sequences;
DROP TABLE IF EXISTS public.complaint_sequences;

DROP TYPE IF EXISTS public.maintenance_status;
DROP TYPE IF EXISTS public.complaint_status;

COMMIT;
