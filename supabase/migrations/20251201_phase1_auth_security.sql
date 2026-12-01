-- Phase 1: database foundation, authentication, profiles, roles and security.
-- Apply this file manually in the Supabase SQL editor (or `supabase db query`)
-- after reviewing it. Do not apply it automatically.

BEGIN;

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO postgres, service_role;

CREATE TYPE public.app_role AS ENUM (
  'super_admin',
  'committee',
  'cashier',
  'member'
);

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  role public.app_role NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles (id),
  deactivated_at timestamptz,
  deactivated_by uuid REFERENCES public.profiles (id)
);

CREATE INDEX profiles_role_idx ON public.profiles (role);
CREATE INDEX profiles_active_idx ON public.profiles (is_active);

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  action text NOT NULL CHECK (char_length(action) BETWEEN 1 AND 80),
  entity_type text NOT NULL CHECK (char_length(entity_type) BETWEEN 1 AND 80),
  entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_created_at_idx ON public.audit_logs (created_at DESC);
CREATE INDEX audit_logs_actor_idx ON public.audit_logs (actor_id);

CREATE OR REPLACE FUNCTION private.redact_secrets(data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  result jsonb := coalesce(data, '{}'::jsonb);
  key text;
BEGIN
  FOR key IN SELECT jsonb_object_keys(result)
  LOOP
    IF key ~* '(password|secret|token|cnic|phone|mobile|authorization|cookie)' THEN
      result := result || jsonb_build_object(key, '[redacted]');
    ELSIF jsonb_typeof(result -> key) = 'object' THEN
      result := jsonb_set(result, ARRAY[key], private.redact_secrets(result -> key));
    END IF;
  END LOOP;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION private.caller_id()
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT auth.uid();
$$;

CREATE OR REPLACE FUNCTION private.caller_profile()
RETURNS public.profiles
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p
  FROM public.profiles AS p
  WHERE p.id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION private.caller_is_active()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce((SELECT p.is_active FROM public.profiles AS p WHERE p.id = auth.uid()), false);
$$;

CREATE OR REPLACE FUNCTION private.caller_has_role(required_role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id = auth.uid()
      AND p.is_active
      AND p.role = required_role
  );
$$;

CREATE OR REPLACE FUNCTION private.caller_is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.caller_has_role('super_admin'::public.app_role);
$$;

CREATE OR REPLACE FUNCTION private.active_super_admin_count()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT count(*)::integer
  FROM public.profiles AS p
  WHERE p.role = 'super_admin'::public.app_role
    AND p.is_active;
$$;

CREATE OR REPLACE FUNCTION private.write_audit(
  actor uuid,
  action text,
  entity_type text,
  entity_id text,
  metadata jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    actor,
    action,
    entity_type,
    entity_id,
    private.redact_secrets(coalesce(metadata, '{}'::jsonb))
  );
END;
$$;

CREATE OR REPLACE FUNCTION private.touch_profile_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.guard_profile_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  jwt_role text := coalesce(auth.role(), '');
  actor uuid := auth.uid();
BEGIN
  IF jwt_role = 'service_role' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       AND OLD.role = 'super_admin'::public.app_role
       AND NEW.role IS DISTINCT FROM 'super_admin'::public.app_role
       AND OLD.is_active
       AND private.active_super_admin_count() <= 1 THEN
      RAISE EXCEPTION 'Cannot change the role of the last active Super Admin';
    END IF;

    IF NEW.is_active IS DISTINCT FROM OLD.is_active
       AND OLD.role = 'super_admin'::public.app_role
       AND OLD.is_active
       AND NOT NEW.is_active
       AND private.active_super_admin_count() <= 1 THEN
      RAISE EXCEPTION 'Cannot deactivate the last active Super Admin';
    END IF;

    RETURN NEW;
  END IF;

  IF actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'Profile identity fields cannot be changed';
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF actor = NEW.id THEN
      RAISE EXCEPTION 'Users cannot change their own role';
    END IF;
    IF NOT private.caller_is_super_admin() THEN
      RAISE EXCEPTION 'Only Super Admin can change roles';
    END IF;
    IF OLD.role = 'super_admin'::public.app_role
       AND NEW.role IS DISTINCT FROM 'super_admin'::public.app_role
       AND OLD.is_active
       AND private.active_super_admin_count() <= 1 THEN
      RAISE EXCEPTION 'Cannot change the role of the last active Super Admin';
    END IF;
  END IF;

  IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    IF actor = NEW.id THEN
      RAISE EXCEPTION 'Users cannot activate or deactivate their own account';
    END IF;
    IF NOT private.caller_is_super_admin() THEN
      RAISE EXCEPTION 'Only Super Admin can change account status';
    END IF;
    IF OLD.role = 'super_admin'::public.app_role
       AND OLD.is_active
       AND NOT NEW.is_active
       AND private.active_super_admin_count() <= 1 THEN
      RAISE EXCEPTION 'Cannot deactivate the last active Super Admin';
    END IF;
  END IF;

  IF NEW.must_change_password IS DISTINCT FROM OLD.must_change_password
     AND actor IS DISTINCT FROM NEW.id
     AND NOT private.caller_is_super_admin() THEN
    RAISE EXCEPTION 'Cannot update another user password flag';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_touch_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_profile_updated_at();

CREATE TRIGGER profiles_guard_changes
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_profile_changes();

CREATE OR REPLACE FUNCTION public.complete_password_change()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  UPDATE public.profiles
  SET must_change_password = false
  WHERE id = auth.uid();

  PERFORM private.write_audit(
    auth.uid(),
    'password_change_completed',
    'profile',
    auth.uid()::text,
    '{}'::jsonb
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.my_profile()
RETURNS public.profiles
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p
  FROM public.profiles AS p
  WHERE p.id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.write_audit_bridge(
  actor uuid,
  action text,
  entity_type text,
  entity_id text,
  metadata jsonb
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.write_audit(actor, action, entity_type, entity_id, metadata);
$$;

CREATE OR REPLACE FUNCTION private.bootstrap_first_super_admin(
  user_email text,
  display_name text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  target auth.users%ROWTYPE;
  new_id uuid;
BEGIN
  IF private.active_super_admin_count() > 0 THEN
    RAISE EXCEPTION 'A Super Admin already exists';
  END IF;

  SELECT u.*
  INTO target
  FROM auth.users AS u
  WHERE lower(u.email) = lower(btrim(user_email));

  IF target.id IS NULL THEN
    RAISE EXCEPTION 'No auth user found for that email. Create the user in Authentication first.';
  END IF;

  INSERT INTO public.profiles (id, email, full_name, role, is_active, must_change_password)
  VALUES (
    target.id,
    lower(btrim(target.email)),
    btrim(display_name),
    'super_admin'::public.app_role,
    true,
    true
  )
  RETURNING id INTO new_id;

  PERFORM private.write_audit(
    new_id,
    'bootstrap_super_admin',
    'profile',
    new_id::text,
    jsonb_build_object('email', lower(btrim(target.email)))
  );

  RETURN new_id;
END;
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select_own
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY profiles_select_staff_admin
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    private.caller_is_super_admin()
    AND role IN (
      'super_admin'::public.app_role,
      'committee'::public.app_role,
      'cashier'::public.app_role
    )
  );

CREATE POLICY profiles_select_members_privileged
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    role = 'member'::public.app_role
    AND (
      private.caller_is_super_admin()
      OR private.caller_has_role('committee'::public.app_role)
    )
  );

CREATE POLICY audit_logs_select_super_admin
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (private.caller_is_super_admin());

REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.audit_logs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SCHEMA public FROM PUBLIC;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON TABLE public.profiles TO authenticated, service_role;
GRANT SELECT ON TABLE public.audit_logs TO authenticated, service_role;
GRANT ALL ON TABLE public.profiles TO postgres, service_role;
GRANT ALL ON TABLE public.audit_logs TO postgres, service_role;

REVOKE ALL ON FUNCTION public.complete_password_change() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_password_change() TO authenticated;

REVOKE ALL ON FUNCTION public.my_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_profile() TO authenticated;

REVOKE ALL ON FUNCTION public.write_audit_bridge(uuid, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.write_audit_bridge(uuid, text, text, text, jsonb) TO service_role, postgres;

GRANT EXECUTE ON FUNCTION private.caller_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_is_active() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_has_role(public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_is_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.active_super_admin_count() TO service_role, postgres;
GRANT EXECUTE ON FUNCTION private.write_audit(uuid, text, text, text, jsonb) TO service_role, postgres;
GRANT EXECUTE ON FUNCTION private.redact_secrets(jsonb) TO service_role, postgres;
GRANT EXECUTE ON FUNCTION private.bootstrap_first_super_admin(text, text) TO postgres;
GRANT EXECUTE ON FUNCTION private.caller_profile() TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.bootstrap_first_super_admin(text, text) FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
