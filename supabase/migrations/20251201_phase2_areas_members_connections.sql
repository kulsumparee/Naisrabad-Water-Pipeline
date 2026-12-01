-- Phase 2: village areas, members and water connections.
-- Apply after Phase 1. Do not hardcode billing amounts or due dates.

BEGIN;

CREATE TYPE public.connection_category AS ENUM ('residential', 'commercial');
CREATE TYPE public.connection_status AS ENUM (
  'applied',
  'active',
  'rejected',
  'disconnected',
  'suspended'
);

CREATE SEQUENCE public.member_code_seq AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE public.connection_code_seq AS bigint START WITH 1 INCREMENT BY 1;

CREATE TABLE public.areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  description text CHECK (description IS NULL OR char_length(btrim(description)) <= 500),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles (id)
);

CREATE UNIQUE INDEX areas_name_lower_idx ON public.areas (lower(btrim(name)));

CREATE TABLE public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE REFERENCES public.profiles (id) ON DELETE SET NULL,
  member_code text NOT NULL UNIQUE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  phone text NOT NULL CHECK (phone ~ '^03[0-9]{9}$'),
  address text NOT NULL CHECK (char_length(btrim(address)) BETWEEN 5 AND 240),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  area_id uuid REFERENCES public.areas (id),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles (id),
  deactivated_at timestamptz,
  deactivated_by uuid REFERENCES public.profiles (id)
);

CREATE INDEX members_area_idx ON public.members (area_id);
CREATE INDEX members_active_idx ON public.members (is_active);
CREATE INDEX members_name_idx ON public.members (lower(full_name));
CREATE INDEX members_phone_idx ON public.members (phone);

CREATE TABLE public.member_identity (
  member_id uuid PRIMARY KEY REFERENCES public.members (id) ON DELETE CASCADE,
  cnic_normalized text CHECK (cnic_normalized IS NULL OR cnic_normalized ~ '^[0-9]{13}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX member_identity_cnic_idx
  ON public.member_identity (cnic_normalized)
  WHERE cnic_normalized IS NOT NULL;

CREATE TABLE public.connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_code text UNIQUE,
  member_id uuid NOT NULL REFERENCES public.members (id),
  category public.connection_category NOT NULL,
  area_id uuid REFERENCES public.areas (id),
  status public.connection_status NOT NULL DEFAULT 'applied',
  application_notes text CHECK (
    application_notes IS NULL OR char_length(application_notes) <= 1000
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles (id),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles (id),
  CONSTRAINT connections_in_service_requires_code_and_area CHECK (
    status NOT IN (
      'active'::public.connection_status,
      'disconnected'::public.connection_status,
      'suspended'::public.connection_status
    )
    OR (connection_code IS NOT NULL AND area_id IS NOT NULL)
  )
);

CREATE INDEX connections_member_idx ON public.connections (member_id);
CREATE INDEX connections_area_idx ON public.connections (area_id);
CREATE INDEX connections_status_idx ON public.connections (status);

CREATE TABLE public.connection_status_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id uuid NOT NULL REFERENCES public.connections (id) ON DELETE CASCADE,
  from_status public.connection_status,
  to_status public.connection_status NOT NULL,
  reason text CHECK (reason IS NULL OR char_length(btrim(reason)) BETWEEN 3 AND 500),
  actor_id uuid REFERENCES public.profiles (id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX connection_status_events_connection_idx
  ON public.connection_status_events (connection_id, created_at DESC);

CREATE OR REPLACE FUNCTION private.caller_is_ops()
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
      AND p.role IN (
        'super_admin'::public.app_role,
        'committee'::public.app_role
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.caller_is_staff()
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
      AND p.role IN (
        'super_admin'::public.app_role,
        'committee'::public.app_role,
        'cashier'::public.app_role
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.caller_member_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT m.id
  FROM public.members AS m
  WHERE m.user_id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.assign_member_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.member_code IS NULL OR btrim(NEW.member_code) = '' THEN
    NEW.member_code := 'NWP-M-' || lpad(nextval('public.member_code_seq')::text, 4, '0');
  END IF;
  NEW.full_name := btrim(NEW.full_name);
  NEW.address := btrim(NEW.address);
  IF NEW.notes IS NOT NULL THEN
    NEW.notes := nullif(btrim(NEW.notes), '');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.guard_member_identity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.caller_is_ops() AND coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Only committee staff can manage identity records';
  END IF;
  IF NEW.cnic_normalized IS NOT NULL THEN
    NEW.cnic_normalized := regexp_replace(NEW.cnic_normalized, '[^0-9]', '', 'g');
    IF NEW.cnic_normalized !~ '^[0-9]{13}$' THEN
      RAISE EXCEPTION 'CNIC must be 13 digits';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.log_connection_status_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.connection_status_events (
      connection_id, from_status, to_status, reason, actor_id
    )
    VALUES (
      NEW.id,
      NULL,
      NEW.status,
      CASE
        WHEN char_length(btrim(coalesce(NEW.application_notes, ''))) >= 3
          THEN btrim(NEW.application_notes)
        ELSE NULL
      END,
      coalesce(NEW.created_by, auth.uid())
    );
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.connection_status_events (
      connection_id, from_status, to_status, reason, actor_id
    )
    VALUES (
      NEW.id,
      OLD.status,
      NEW.status,
      NULLIF(current_setting('nasirabad.connection_reason', true), ''),
      auth.uid()
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.guard_connection_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM 'applied'::public.connection_status THEN
    RAISE EXCEPTION 'New connections must start as applications';
  END IF;
  IF NEW.connection_code IS NOT NULL THEN
    RAISE EXCEPTION 'Connection codes are assigned on approval';
  END IF;
  NEW.created_by := coalesce(NEW.created_by, auth.uid());
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.guard_connection_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('postgres', 'service_role') THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.connection_code IS DISTINCT FROM OLD.connection_code
     OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
     OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
     OR NEW.member_id IS DISTINCT FROM OLD.member_id
     OR NEW.category IS DISTINCT FROM OLD.category THEN
    RAISE EXCEPTION 'Connection status, code and review fields must be changed through the review functions';
  END IF;

  IF OLD.status IS DISTINCT FROM 'applied'::public.connection_status
     AND NEW.area_id IS DISTINCT FROM OLD.area_id THEN
    RAISE EXCEPTION 'Village area can only be changed on pending applications';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER areas_touch_updated_at
  BEFORE UPDATE ON public.areas
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER members_assign_code
  BEFORE INSERT ON public.members
  FOR EACH ROW
  EXECUTE FUNCTION private.assign_member_code();

CREATE TRIGGER members_touch_updated_at
  BEFORE UPDATE ON public.members
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER member_identity_guard
  BEFORE INSERT OR UPDATE ON public.member_identity
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_member_identity();

CREATE TRIGGER connections_guard_insert
  BEFORE INSERT ON public.connections
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_connection_insert();

CREATE TRIGGER connections_guard_update
  BEFORE UPDATE ON public.connections
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_connection_update();

CREATE TRIGGER connections_touch_updated_at
  BEFORE UPDATE ON public.connections
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER connections_log_status
  AFTER INSERT OR UPDATE OF status ON public.connections
  FOR EACH ROW
  EXECUTE FUNCTION private.log_connection_status_event();

CREATE OR REPLACE FUNCTION public.review_connection(
  connection_id uuid,
  approve boolean,
  area_id uuid,
  reason text
)
RETURNS public.connections
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  current public.connections;
  cleaned_reason text := nullif(btrim(coalesce(reason, '')), '');
  target_area uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT private.caller_is_ops() THEN
    RAISE EXCEPTION 'Only committee staff can review applications';
  END IF;

  SELECT c.* INTO current
  FROM public.connections AS c
  WHERE c.id = connection_id
  FOR UPDATE;

  IF current.id IS NULL THEN
    RAISE EXCEPTION 'Connection application not found';
  END IF;
  IF current.status IS DISTINCT FROM 'applied'::public.connection_status THEN
    RAISE EXCEPTION 'Only pending applications can be reviewed';
  END IF;

  IF approve THEN
    target_area := coalesce(area_id, current.area_id);
    IF target_area IS NULL THEN
      RAISE EXCEPTION 'Assign a village area before approval';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.areas AS a WHERE a.id = target_area AND a.is_active
    ) THEN
      RAISE EXCEPTION 'The selected village area is not active';
    END IF;

    PERFORM set_config('nasirabad.connection_reason', coalesce(cleaned_reason, 'Application approved'), true);

    UPDATE public.connections
    SET
      status = 'active'::public.connection_status,
      area_id = target_area,
      connection_code = 'NWP-C-' || lpad(nextval('public.connection_code_seq')::text, 4, '0'),
      reviewed_at = now(),
      reviewed_by = auth.uid()
    WHERE id = current.id
    RETURNING * INTO current;
  ELSE
    IF cleaned_reason IS NULL OR char_length(cleaned_reason) < 3 THEN
      RAISE EXCEPTION 'A rejection reason is required';
    END IF;

    PERFORM set_config('nasirabad.connection_reason', cleaned_reason, true);

    UPDATE public.connections
    SET
      status = 'rejected'::public.connection_status,
      reviewed_at = now(),
      reviewed_by = auth.uid()
    WHERE id = current.id
    RETURNING * INTO current;
  END IF;

  PERFORM private.write_audit(
    auth.uid(),
    CASE WHEN approve THEN 'connection_approved' ELSE 'connection_rejected' END,
    'connection',
    current.id::text,
    jsonb_build_object(
      'member_id', current.member_id,
      'status', current.status,
      'connection_code', current.connection_code
    )
  );

  RETURN current;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_connection_service_status(
  connection_id uuid,
  new_status public.connection_status,
  reason text
)
RETURNS public.connections
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  current public.connections;
  cleaned_reason text := nullif(btrim(coalesce(reason, '')), '');
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT private.caller_is_ops() THEN
    RAISE EXCEPTION 'Only committee staff can change connection status';
  END IF;
  IF new_status NOT IN (
    'active'::public.connection_status,
    'disconnected'::public.connection_status,
    'suspended'::public.connection_status
  ) THEN
    RAISE EXCEPTION 'Service status must be active, disconnected or suspended';
  END IF;
  IF cleaned_reason IS NULL OR char_length(cleaned_reason) < 3 THEN
    RAISE EXCEPTION 'A reason is required for this status change';
  END IF;

  SELECT c.* INTO current
  FROM public.connections AS c
  WHERE c.id = connection_id
  FOR UPDATE;

  IF current.id IS NULL THEN
    RAISE EXCEPTION 'Connection not found';
  END IF;
  IF current.status NOT IN (
    'active'::public.connection_status,
    'disconnected'::public.connection_status,
    'suspended'::public.connection_status
  ) THEN
    RAISE EXCEPTION 'Only approved connections can change service status';
  END IF;
  IF current.status = new_status THEN
    RAISE EXCEPTION 'Connection is already in that status';
  END IF;

  PERFORM set_config('nasirabad.connection_reason', cleaned_reason, true);

  UPDATE public.connections
  SET status = new_status
  WHERE id = current.id
  RETURNING * INTO current;

  PERFORM private.write_audit(
    auth.uid(),
    'connection_status_changed',
    'connection',
    current.id::text,
    jsonb_build_object('status', current.status, 'connection_code', current.connection_code)
  );

  RETURN current;
END;
$$;

ALTER TABLE public.areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_identity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connection_status_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY areas_select_authenticated
  ON public.areas FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY areas_write_ops
  ON public.areas FOR INSERT TO authenticated
  WITH CHECK (private.caller_is_ops());

CREATE POLICY areas_update_ops
  ON public.areas FOR UPDATE TO authenticated
  USING (private.caller_is_ops())
  WITH CHECK (private.caller_is_ops());

CREATE POLICY members_select_staff
  ON public.members FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY members_select_own
  ON public.members FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY members_insert_ops
  ON public.members FOR INSERT TO authenticated
  WITH CHECK (private.caller_is_ops());

CREATE POLICY members_update_ops
  ON public.members FOR UPDATE TO authenticated
  USING (private.caller_is_ops())
  WITH CHECK (private.caller_is_ops());

CREATE POLICY member_identity_select_ops
  ON public.member_identity FOR SELECT TO authenticated
  USING (private.caller_is_ops());

CREATE POLICY member_identity_insert_ops
  ON public.member_identity FOR INSERT TO authenticated
  WITH CHECK (private.caller_is_ops());

CREATE POLICY member_identity_update_ops
  ON public.member_identity FOR UPDATE TO authenticated
  USING (private.caller_is_ops())
  WITH CHECK (private.caller_is_ops());

CREATE POLICY connections_select_staff
  ON public.connections FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY connections_select_own
  ON public.connections FOR SELECT TO authenticated
  USING (member_id = private.caller_member_id());

CREATE POLICY connections_insert_ops
  ON public.connections FOR INSERT TO authenticated
  WITH CHECK (private.caller_is_ops());

CREATE POLICY connections_update_ops
  ON public.connections FOR UPDATE TO authenticated
  USING (private.caller_is_ops())
  WITH CHECK (private.caller_is_ops());

CREATE POLICY connection_events_select_staff
  ON public.connection_status_events FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY connection_events_select_own
  ON public.connection_status_events FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.connections AS c
      WHERE c.id = connection_id
        AND c.member_id = private.caller_member_id()
    )
  );

REVOKE ALL ON TABLE public.areas FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.members FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.member_identity FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.connections FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.connection_status_events FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.areas TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.members TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.member_identity TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.connections TO authenticated, service_role;
GRANT SELECT ON TABLE public.connection_status_events TO authenticated, service_role;
GRANT INSERT ON TABLE public.connection_status_events TO service_role, postgres;

GRANT ALL ON TABLE public.areas TO postgres, service_role;
GRANT ALL ON TABLE public.members TO postgres, service_role;
GRANT ALL ON TABLE public.member_identity TO postgres, service_role;
GRANT ALL ON TABLE public.connections TO postgres, service_role;
GRANT ALL ON TABLE public.connection_status_events TO postgres, service_role;

GRANT USAGE, SELECT ON SEQUENCE public.member_code_seq TO postgres, service_role, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.connection_code_seq TO postgres, service_role, authenticated;
GRANT USAGE ON TYPE public.connection_category TO authenticated, service_role;
GRANT USAGE ON TYPE public.connection_status TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION private.caller_is_ops() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_is_staff() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_member_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.review_connection(uuid, boolean, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_connection(uuid, boolean, uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.set_connection_service_status(uuid, public.connection_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_connection_service_status(uuid, public.connection_status, text) TO authenticated;

COMMIT;
