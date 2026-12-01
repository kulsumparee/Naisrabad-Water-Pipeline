-- Phase 6: complaints, maintenance records and staff-facing reports support.
-- Apply after Phase 5. Does not change billing amounts or due dates.

BEGIN;

CREATE TYPE public.complaint_status AS ENUM (
  'open',
  'investigating',
  'resolved',
  'closed'
);

CREATE TYPE public.maintenance_status AS ENUM (
  'planned',
  'in_progress',
  'completed',
  'cancelled'
);

CREATE TABLE public.complaint_sequences (
  year integer PRIMARY KEY,
  last_value bigint NOT NULL
);

CREATE TABLE public.maintenance_sequences (
  year integer PRIMARY KEY,
  last_value bigint NOT NULL
);

CREATE TABLE public.complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_code text NOT NULL UNIQUE,
  member_id uuid NOT NULL REFERENCES public.members (id),
  connection_id uuid REFERENCES public.connections (id),
  area_id uuid REFERENCES public.areas (id),
  subject text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 5 AND 120),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 10 AND 2000),
  status public.complaint_status NOT NULL DEFAULT 'open',
  assigned_to uuid REFERENCES public.profiles (id),
  resolution_notes text CHECK (
    resolution_notes IS NULL OR char_length(btrim(resolution_notes)) BETWEEN 3 AND 2000
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles (id)
);

CREATE INDEX complaints_member_idx ON public.complaints (member_id, created_at DESC);
CREATE INDEX complaints_status_idx ON public.complaints (status);
CREATE INDEX complaints_area_idx ON public.complaints (area_id);

CREATE TABLE public.maintenance_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_code text NOT NULL UNIQUE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 5 AND 120),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 10 AND 2000),
  area_id uuid REFERENCES public.areas (id),
  connection_id uuid REFERENCES public.connections (id),
  status public.maintenance_status NOT NULL DEFAULT 'planned',
  assigned_to uuid REFERENCES public.profiles (id),
  scheduled_for date,
  completed_at timestamptz,
  resolution_notes text CHECK (
    resolution_notes IS NULL OR char_length(btrim(resolution_notes)) BETWEEN 3 AND 2000
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles (id)
);

CREATE INDEX maintenance_jobs_status_idx ON public.maintenance_jobs (status);
CREATE INDEX maintenance_jobs_area_idx ON public.maintenance_jobs (area_id);

CREATE OR REPLACE FUNCTION private.next_complaint_code(issued_at timestamptz)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  issue_year integer := extract(year FROM issued_at)::integer;
  next_value bigint;
BEGIN
  INSERT INTO public.complaint_sequences (year, last_value)
  VALUES (issue_year, 1)
  ON CONFLICT (year) DO UPDATE
    SET last_value = public.complaint_sequences.last_value + 1
  RETURNING last_value INTO next_value;

  RETURN 'CMP-' || issue_year::text || '-' || lpad(next_value::text, 6, '0');
END;
$$;

CREATE OR REPLACE FUNCTION private.next_maintenance_code(issued_at timestamptz)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  issue_year integer := extract(year FROM issued_at)::integer;
  next_value bigint;
BEGIN
  INSERT INTO public.maintenance_sequences (year, last_value)
  VALUES (issue_year, 1)
  ON CONFLICT (year) DO UPDATE
    SET last_value = public.maintenance_sequences.last_value + 1
  RETURNING last_value INTO next_value;

  RETURN 'MNT-' || issue_year::text || '-' || lpad(next_value::text, 6, '0');
END;
$$;

CREATE OR REPLACE FUNCTION private.fill_complaint_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.complaint_code IS NULL OR btrim(NEW.complaint_code) = '' THEN
    NEW.complaint_code := private.next_complaint_code(coalesce(NEW.created_at, now()));
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.fill_maintenance_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.job_code IS NULL OR btrim(NEW.job_code) = '' THEN
    NEW.job_code := private.next_maintenance_code(coalesce(NEW.created_at, now()));
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER complaints_fill_code
  BEFORE INSERT ON public.complaints
  FOR EACH ROW
  EXECUTE FUNCTION private.fill_complaint_code();

CREATE TRIGGER complaints_touch_updated_at
  BEFORE UPDATE ON public.complaints
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER maintenance_jobs_fill_code
  BEFORE INSERT ON public.maintenance_jobs
  FOR EACH ROW
  EXECUTE FUNCTION private.fill_maintenance_code();

CREATE TRIGGER maintenance_jobs_touch_updated_at
  BEFORE UPDATE ON public.maintenance_jobs
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_updated_at();

CREATE OR REPLACE FUNCTION private.notify_on_complaint()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM private.notify_member(
      NEW.member_id,
      'Complaint received',
      'Complaint ' || NEW.complaint_code || ' was submitted. The committee will update this ticket.',
      'complaint',
      '/member/complaints'
    );
    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    PERFORM private.notify_member(
      NEW.member_id,
      'Complaint updated',
      'Complaint ' || NEW.complaint_code || ' is now ' || replace(NEW.status::text, '_', ' ') || '.',
      'complaint',
      '/member/complaints'
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER complaints_notify_member
  AFTER INSERT OR UPDATE OF status ON public.complaints
  FOR EACH ROW
  EXECUTE FUNCTION private.notify_on_complaint();

CREATE OR REPLACE FUNCTION public.submit_complaint(
  subject text,
  body text,
  connection_id uuid DEFAULT NULL,
  target_member uuid DEFAULT NULL
)
RETURNS public.complaints
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  member public.members;
  connection public.connections;
  item public.complaints;
  cleaned_subject text := btrim(coalesce(subject, ''));
  cleaned_body text := btrim(coalesce(body, ''));
  member_id uuid;
  linked_connection uuid;
  linked_area uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF private.caller_is_ops() THEN
    member_id := target_member;
    IF member_id IS NULL THEN
      RAISE EXCEPTION 'Select the household for this complaint';
    END IF;
  ELSE
    member_id := private.caller_member_id();
    IF member_id IS NULL THEN
      RAISE EXCEPTION 'No household is linked to this login';
    END IF;
  END IF;

  IF char_length(cleaned_subject) < 5 OR char_length(cleaned_subject) > 120 THEN
    RAISE EXCEPTION 'Subject must be between 5 and 120 characters';
  END IF;
  IF char_length(cleaned_body) < 10 OR char_length(cleaned_body) > 2000 THEN
    RAISE EXCEPTION 'Describe the problem in 10 to 2000 characters';
  END IF;

  SELECT m.* INTO member FROM public.members AS m WHERE m.id = member_id;
  IF member.id IS NULL THEN
    RAISE EXCEPTION 'Member not found';
  END IF;
  IF NOT member.is_active THEN
    RAISE EXCEPTION 'Complaints cannot be opened for an inactive household';
  END IF;

  linked_area := member.area_id;
  IF connection_id IS NOT NULL THEN
    SELECT c.* INTO connection FROM public.connections AS c WHERE c.id = connection_id;
    IF connection.id IS NULL OR connection.member_id IS DISTINCT FROM member.id THEN
      RAISE EXCEPTION 'Choose a connection that belongs to this household';
    END IF;
    linked_connection := connection.id;
    linked_area := coalesce(connection.area_id, member.area_id);
  END IF;

  INSERT INTO public.complaints (
    member_id,
    connection_id,
    area_id,
    subject,
    body,
    created_by
  )
  VALUES (
    member.id,
    linked_connection,
    linked_area,
    cleaned_subject,
    cleaned_body,
    auth.uid()
  )
  RETURNING * INTO item;

  PERFORM private.write_audit(
    auth.uid(),
    'complaint_submitted',
    'complaint',
    item.id::text,
    jsonb_build_object('complaint_code', item.complaint_code)
  );

  RETURN item;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_complaint(
  target uuid,
  new_status public.complaint_status,
  assigned_to uuid,
  resolution_notes text
)
RETURNS public.complaints
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  item public.complaints;
  notes text := nullif(btrim(coalesce(resolution_notes, '')), '');
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT private.caller_is_ops() THEN
    RAISE EXCEPTION 'Only committee staff can update complaints';
  END IF;

  IF new_status IN (
    'resolved'::public.complaint_status,
    'closed'::public.complaint_status
  ) AND (notes IS NULL OR char_length(notes) < 3) THEN
    RAISE EXCEPTION 'Add a resolution note of at least 3 characters';
  END IF;

  IF assigned_to IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id = assigned_to
      AND p.is_active
      AND p.role IN (
        'super_admin'::public.app_role,
        'committee'::public.app_role,
        'cashier'::public.app_role
      )
  ) THEN
    RAISE EXCEPTION 'Assign an active staff account';
  END IF;

  UPDATE public.complaints
  SET
    status = new_status,
    assigned_to = assigned_to,
    resolution_notes = notes
  WHERE id = target
  RETURNING * INTO item;

  IF item.id IS NULL THEN
    RAISE EXCEPTION 'Complaint not found';
  END IF;

  PERFORM private.write_audit(
    auth.uid(),
    'complaint_updated',
    'complaint',
    item.id::text,
    jsonb_build_object('status', item.status, 'complaint_code', item.complaint_code)
  );

  RETURN item;
END;
$$;

CREATE POLICY profiles_select_staff_ops
  ON public.profiles FOR SELECT TO authenticated
  USING (
    private.caller_is_ops()
    AND role IN (
      'super_admin'::public.app_role,
      'committee'::public.app_role,
      'cashier'::public.app_role
    )
  );

ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_sequences ENABLE ROW LEVEL SECURITY;

CREATE POLICY complaints_select_ops
  ON public.complaints FOR SELECT TO authenticated
  USING (private.caller_is_ops());

CREATE POLICY complaints_select_own
  ON public.complaints FOR SELECT TO authenticated
  USING (member_id = private.caller_member_id());

CREATE POLICY maintenance_select_ops
  ON public.maintenance_jobs FOR SELECT TO authenticated
  USING (private.caller_is_ops());

CREATE POLICY maintenance_insert_ops
  ON public.maintenance_jobs FOR INSERT TO authenticated
  WITH CHECK (private.caller_is_ops());

CREATE POLICY maintenance_update_ops
  ON public.maintenance_jobs FOR UPDATE TO authenticated
  USING (private.caller_is_ops())
  WITH CHECK (private.caller_is_ops());

REVOKE ALL ON TABLE public.complaints FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.maintenance_jobs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.complaint_sequences FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.maintenance_sequences FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.complaints TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.maintenance_jobs TO authenticated, service_role;

GRANT ALL ON TABLE public.complaints TO postgres, service_role;
GRANT ALL ON TABLE public.maintenance_jobs TO postgres, service_role;
GRANT ALL ON TABLE public.complaint_sequences TO postgres, service_role;
GRANT ALL ON TABLE public.maintenance_sequences TO postgres, service_role;

GRANT USAGE ON TYPE public.complaint_status TO authenticated, service_role;
GRANT USAGE ON TYPE public.maintenance_status TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.submit_complaint(text, text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_complaint(text, text, uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.update_complaint(uuid, public.complaint_status, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_complaint(uuid, public.complaint_status, uuid, text) TO authenticated;

COMMIT;
