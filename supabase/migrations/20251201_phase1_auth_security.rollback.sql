-- Rollback for Phase 1 auth and security.
-- Run only if you need to remove Phase 1 objects. This deletes profiles and audit logs.

BEGIN;

DROP POLICY IF EXISTS audit_logs_select_super_admin ON public.audit_logs;
DROP POLICY IF EXISTS profiles_select_members_privileged ON public.profiles;
DROP POLICY IF EXISTS profiles_select_staff_admin ON public.profiles;
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;

DROP TRIGGER IF EXISTS profiles_guard_changes ON public.profiles;
DROP TRIGGER IF EXISTS profiles_touch_updated_at ON public.profiles;

DROP FUNCTION IF EXISTS public.complete_password_change();
DROP FUNCTION IF EXISTS public.my_profile();
DROP FUNCTION IF EXISTS public.write_audit_bridge(uuid, text, text, text, jsonb);
DROP FUNCTION IF EXISTS private.bootstrap_first_super_admin(text, text);
DROP FUNCTION IF EXISTS private.guard_profile_changes();
DROP FUNCTION IF EXISTS private.touch_profile_updated_at();
DROP FUNCTION IF EXISTS private.write_audit(uuid, text, text, text, jsonb);
DROP FUNCTION IF EXISTS private.redact_secrets(jsonb);
DROP FUNCTION IF EXISTS private.active_super_admin_count();
DROP FUNCTION IF EXISTS private.caller_is_super_admin();
DROP FUNCTION IF EXISTS private.caller_has_role(public.app_role);
DROP FUNCTION IF EXISTS private.caller_is_active();
DROP FUNCTION IF EXISTS private.caller_profile();
DROP FUNCTION IF EXISTS private.caller_id();

DROP TABLE IF EXISTS public.audit_logs;
DROP TABLE IF EXISTS public.profiles;
DROP TYPE IF EXISTS public.app_role;

DROP SCHEMA IF EXISTS private CASCADE;

COMMIT;
