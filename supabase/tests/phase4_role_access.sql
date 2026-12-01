-- Phase 4 access notes.
-- A. Anonymous cannot read schedules, announcements or notifications.
SET ROLE anon;
SELECT count(*) FROM public.distribution_slots;
-- Expect: permission denied.
SELECT count(*) FROM public.announcements;
-- Expect: permission denied.
SELECT count(*) FROM public.notifications;
-- Expect: permission denied.
RESET ROLE;

-- B. Members see only their area’s active slots and published in-date notices.
-- SELECT area_id FROM public.distribution_slots;
-- Expect: only caller_area_ids().
-- SELECT id FROM public.announcements WHERE is_published = false;
-- Expect: zero rows.

-- C. Cashiers cannot publish announcements.
-- SELECT public.publish_announcement('00000000-0000-0000-0000-000000000000');
-- Expect: 'Only committee staff can publish announcements'

-- D. Members cannot insert schedules.
-- INSERT INTO public.distribution_slots (area_id, weekday, starts_at, ends_at)
-- VALUES ('00000000-0000-0000-0000-000000000000', 'monday', '06:00', '08:00');
-- Expect: new row violates RLS.
