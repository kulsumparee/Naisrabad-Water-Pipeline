-- Rollback Phase 2 objects. Does not touch Phase 1 profiles or auth.

BEGIN;

DROP POLICY IF EXISTS connection_events_select_own ON public.connection_status_events;
DROP POLICY IF EXISTS connection_events_select_staff ON public.connection_status_events;
DROP POLICY IF EXISTS connections_update_ops ON public.connections;
DROP POLICY IF EXISTS connections_insert_ops ON public.connections;
DROP POLICY IF EXISTS connections_select_own ON public.connections;
DROP POLICY IF EXISTS connections_select_staff ON public.connections;
DROP POLICY IF EXISTS member_identity_update_ops ON public.member_identity;
DROP POLICY IF EXISTS member_identity_insert_ops ON public.member_identity;
DROP POLICY IF EXISTS member_identity_select_ops ON public.member_identity;
DROP POLICY IF EXISTS members_update_ops ON public.members;
DROP POLICY IF EXISTS members_insert_ops ON public.members;
DROP POLICY IF EXISTS members_select_own ON public.members;
DROP POLICY IF EXISTS members_select_staff ON public.members;
DROP POLICY IF EXISTS areas_update_ops ON public.areas;
DROP POLICY IF EXISTS areas_write_ops ON public.areas;
DROP POLICY IF EXISTS areas_select_authenticated ON public.areas;

DROP FUNCTION IF EXISTS public.set_connection_service_status(uuid, public.connection_status, text);
DROP FUNCTION IF EXISTS public.review_connection(uuid, boolean, uuid, text);

DROP TABLE IF EXISTS public.connection_status_events;
DROP TABLE IF EXISTS public.connections;
DROP TABLE IF EXISTS public.member_identity;
DROP TABLE IF EXISTS public.members;
DROP TABLE IF EXISTS public.areas;

DROP FUNCTION IF EXISTS private.guard_connection_update();
DROP FUNCTION IF EXISTS private.guard_connection_insert();
DROP FUNCTION IF EXISTS private.log_connection_status_event();
DROP FUNCTION IF EXISTS private.guard_member_identity();
DROP FUNCTION IF EXISTS private.assign_member_code();
DROP FUNCTION IF EXISTS private.touch_updated_at();
DROP FUNCTION IF EXISTS private.caller_member_id();
DROP FUNCTION IF EXISTS private.caller_is_staff();
DROP FUNCTION IF EXISTS private.caller_is_ops();

DROP SEQUENCE IF EXISTS public.connection_code_seq;
DROP SEQUENCE IF EXISTS public.member_code_seq;

DROP TYPE IF EXISTS public.connection_status;
DROP TYPE IF EXISTS public.connection_category;

COMMIT;
