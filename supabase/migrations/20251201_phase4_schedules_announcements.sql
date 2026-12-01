-- Phase 4: water distribution schedules, announcements and member notifications.

BEGIN;

CREATE TYPE public.weekday AS ENUM (
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday'
);

CREATE TYPE public.announcement_type AS ENUM ('general', 'interruption');
CREATE TYPE public.announcement_audience AS ENUM ('all_members', 'area');

CREATE TABLE public.distribution_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  area_id uuid NOT NULL REFERENCES public.areas (id),
  weekday public.weekday NOT NULL,
  starts_at time NOT NULL,
  ends_at time NOT NULL,
  notes text CHECK (notes IS NULL OR char_length(notes) <= 500),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles (id),
  CONSTRAINT distribution_slots_time_order CHECK (ends_at > starts_at)
);

CREATE INDEX distribution_slots_area_idx ON public.distribution_slots (area_id, weekday);

CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type public.announcement_type NOT NULL DEFAULT 'general',
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 120),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 10 AND 4000),
  audience public.announcement_audience NOT NULL DEFAULT 'all_members',
  area_id uuid REFERENCES public.areas (id),
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  visible_from date,
  visible_until date,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles (id),
  CONSTRAINT announcements_area_required CHECK (
    audience <> 'area'::public.announcement_audience OR area_id IS NOT NULL
  ),
  CONSTRAINT announcements_visible_range CHECK (
    visible_from IS NULL OR visible_until IS NULL OR visible_until >= visible_from
  ),
  CONSTRAINT announcements_interruption_window CHECK (
    type <> 'interruption'::public.announcement_type
    OR (
      starts_at IS NOT NULL
      AND ends_at IS NOT NULL
      AND ends_at > starts_at
    )
  )
);

CREATE INDEX announcements_published_idx ON public.announcements (is_published, type);
CREATE INDEX announcements_area_idx ON public.announcements (area_id);

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  announcement_id uuid REFERENCES public.announcements (id) ON DELETE SET NULL,
  title text NOT NULL,
  body text NOT NULL,
  kind text NOT NULL,
  link_path text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_idx ON public.notifications (user_id, created_at DESC);
CREATE UNIQUE INDEX notifications_user_announcement_idx
  ON public.notifications (user_id, announcement_id)
  WHERE announcement_id IS NOT NULL;

CREATE OR REPLACE FUNCTION private.caller_area_ids()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(array_agg(DISTINCT area_id), ARRAY[]::uuid[])
  FROM (
    SELECT m.area_id
    FROM public.members AS m
    WHERE m.user_id = auth.uid()
      AND m.area_id IS NOT NULL
    UNION
    SELECT c.area_id
    FROM public.connections AS c
    JOIN public.members AS m ON m.id = c.member_id
    WHERE m.user_id = auth.uid()
      AND c.area_id IS NOT NULL
  ) AS areas (area_id);
$$;

CREATE OR REPLACE FUNCTION private.announcement_is_visible(
  item public.announcements
)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT item.is_published
    AND (item.visible_from IS NULL OR item.visible_from <= current_date)
    AND (item.visible_until IS NULL OR item.visible_until >= current_date)
    AND (
      item.audience = 'all_members'::public.announcement_audience
      OR item.area_id = ANY (private.caller_area_ids())
    );
$$;

CREATE TRIGGER distribution_slots_touch_updated_at
  BEFORE UPDATE ON public.distribution_slots
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER announcements_touch_updated_at
  BEFORE UPDATE ON public.announcements
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_updated_at();

CREATE OR REPLACE FUNCTION public.publish_announcement(target uuid)
RETURNS public.announcements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  item public.announcements;
  inserted integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT private.caller_is_ops() THEN
    RAISE EXCEPTION 'Only committee staff can publish announcements';
  END IF;

  SELECT a.* INTO item FROM public.announcements AS a WHERE a.id = target FOR UPDATE;
  IF item.id IS NULL THEN
    RAISE EXCEPTION 'Announcement not found';
  END IF;

  UPDATE public.announcements
  SET is_published = true, published_at = coalesce(published_at, now())
  WHERE id = item.id
  RETURNING * INTO item;

  INSERT INTO public.notifications (user_id, announcement_id, title, body, kind, link_path)
  SELECT
    m.user_id,
    item.id,
    item.title,
    left(item.body, 280),
    item.type::text,
    CASE
      WHEN item.type = 'interruption'::public.announcement_type THEN '/member/schedule'
      ELSE '/member/announcements'
    END
  FROM public.members AS m
  JOIN public.profiles AS p ON p.id = m.user_id
  WHERE m.user_id IS NOT NULL
    AND m.is_active
    AND p.is_active
    AND p.role = 'member'::public.app_role
    AND (
      item.audience = 'all_members'::public.announcement_audience
      OR m.area_id = item.area_id
      OR EXISTS (
        SELECT 1
        FROM public.connections AS c
        WHERE c.member_id = m.id
          AND c.area_id = item.area_id
      )
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.notifications AS n
      WHERE n.user_id = m.user_id
        AND n.announcement_id = item.id
    );

  GET DIAGNOSTICS inserted = ROW_COUNT;

  PERFORM private.write_audit(
    auth.uid(),
    'announcement_published',
    'announcement',
    item.id::text,
    jsonb_build_object('type', item.type, 'notifications', inserted)
  );

  RETURN item;
END;
$$;

CREATE OR REPLACE FUNCTION public.unpublish_announcement(target uuid)
RETURNS public.announcements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  item public.announcements;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT private.caller_is_ops() THEN
    RAISE EXCEPTION 'Only committee staff can unpublish announcements';
  END IF;

  UPDATE public.announcements
  SET is_published = false
  WHERE id = target
  RETURNING * INTO item;

  IF item.id IS NULL THEN
    RAISE EXCEPTION 'Announcement not found';
  END IF;

  PERFORM private.write_audit(
    auth.uid(),
    'announcement_unpublished',
    'announcement',
    item.id::text,
    jsonb_build_object('type', item.type)
  );

  RETURN item;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_notification_read(target uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  UPDATE public.notifications
  SET read_at = now()
  WHERE id = target
    AND user_id = auth.uid()
    AND read_at IS NULL;
END;
$$;

ALTER TABLE public.distribution_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY distribution_slots_select_staff
  ON public.distribution_slots FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY distribution_slots_select_members
  ON public.distribution_slots FOR SELECT TO authenticated
  USING (
    is_active
    AND area_id = ANY (private.caller_area_ids())
  );

CREATE POLICY distribution_slots_insert_ops
  ON public.distribution_slots FOR INSERT TO authenticated
  WITH CHECK (private.caller_is_ops());

CREATE POLICY distribution_slots_update_ops
  ON public.distribution_slots FOR UPDATE TO authenticated
  USING (private.caller_is_ops())
  WITH CHECK (private.caller_is_ops());

CREATE POLICY announcements_select_staff
  ON public.announcements FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY announcements_select_members
  ON public.announcements FOR SELECT TO authenticated
  USING (private.announcement_is_visible(announcements));

CREATE POLICY announcements_insert_ops
  ON public.announcements FOR INSERT TO authenticated
  WITH CHECK (private.caller_is_ops());

CREATE POLICY announcements_update_ops
  ON public.announcements FOR UPDATE TO authenticated
  USING (private.caller_is_ops())
  WITH CHECK (private.caller_is_ops());

CREATE POLICY notifications_select_staff
  ON public.notifications FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY notifications_select_own
  ON public.notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid());

REVOKE ALL ON TABLE public.distribution_slots FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.announcements FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.notifications FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.distribution_slots TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.announcements TO authenticated, service_role;
GRANT SELECT ON TABLE public.notifications TO authenticated, service_role;

GRANT ALL ON TABLE public.distribution_slots TO postgres, service_role;
GRANT ALL ON TABLE public.announcements TO postgres, service_role;
GRANT ALL ON TABLE public.notifications TO postgres, service_role;

GRANT USAGE ON TYPE public.weekday TO authenticated, service_role;
GRANT USAGE ON TYPE public.announcement_type TO authenticated, service_role;
GRANT USAGE ON TYPE public.announcement_audience TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION private.caller_area_ids() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.announcement_is_visible(public.announcements) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.publish_announcement(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_announcement(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.unpublish_announcement(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unpublish_announcement(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.mark_notification_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_notification_read(uuid) TO authenticated;

COMMIT;
