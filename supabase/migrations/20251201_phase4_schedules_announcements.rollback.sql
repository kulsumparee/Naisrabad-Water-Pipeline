BEGIN;

DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
DROP POLICY IF EXISTS notifications_select_staff ON public.notifications;
DROP POLICY IF EXISTS announcements_update_ops ON public.announcements;
DROP POLICY IF EXISTS announcements_insert_ops ON public.announcements;
DROP POLICY IF EXISTS announcements_select_members ON public.announcements;
DROP POLICY IF EXISTS announcements_select_staff ON public.announcements;
DROP POLICY IF EXISTS distribution_slots_update_ops ON public.distribution_slots;
DROP POLICY IF EXISTS distribution_slots_insert_ops ON public.distribution_slots;
DROP POLICY IF EXISTS distribution_slots_select_members ON public.distribution_slots;
DROP POLICY IF EXISTS distribution_slots_select_staff ON public.distribution_slots;

DROP FUNCTION IF EXISTS public.mark_notification_read(uuid);
DROP FUNCTION IF EXISTS public.unpublish_announcement(uuid);
DROP FUNCTION IF EXISTS public.publish_announcement(uuid);

DROP TABLE IF EXISTS public.notifications;
DROP TABLE IF EXISTS public.announcements;
DROP TABLE IF EXISTS public.distribution_slots;

DROP FUNCTION IF EXISTS private.announcement_is_visible(public.announcements);
DROP FUNCTION IF EXISTS private.caller_area_ids();

DROP TYPE IF EXISTS public.announcement_audience;
DROP TYPE IF EXISTS public.announcement_type;
DROP TYPE IF EXISTS public.weekday;

COMMIT;
