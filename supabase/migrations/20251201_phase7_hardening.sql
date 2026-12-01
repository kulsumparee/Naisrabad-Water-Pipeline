-- Phase 7: force RLS, revoke leftover PUBLIC execute, and add lookup indexes.
-- Apply after Phase 6. Does not change billing amounts or due dates.

BEGIN;

ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.areas FORCE ROW LEVEL SECURITY;
ALTER TABLE public.members FORCE ROW LEVEL SECURITY;
ALTER TABLE public.member_identity FORCE ROW LEVEL SECURITY;
ALTER TABLE public.connections FORCE ROW LEVEL SECURITY;
ALTER TABLE public.connection_status_events FORCE ROW LEVEL SECURITY;
ALTER TABLE public.billing_policies FORCE ROW LEVEL SECURITY;
ALTER TABLE public.bills FORCE ROW LEVEL SECURITY;
ALTER TABLE public.payments FORCE ROW LEVEL SECURITY;
ALTER TABLE public.receipts FORCE ROW LEVEL SECURITY;
ALTER TABLE public.receipt_sequences FORCE ROW LEVEL SECURITY;
ALTER TABLE public.distribution_slots FORCE ROW LEVEL SECURITY;
ALTER TABLE public.announcements FORCE ROW LEVEL SECURITY;
ALTER TABLE public.notifications FORCE ROW LEVEL SECURITY;
ALTER TABLE public.complaints FORCE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_jobs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_sequences FORCE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_sequences FORCE ROW LEVEL SECURITY;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.caller_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_is_active() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_has_role(public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_is_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_profile() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_is_ops() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_is_staff() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_member_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.caller_area_ids() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.announcement_is_visible(public.announcements) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.touch_updated_at() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.touch_profile_updated_at() TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.my_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_password_change() TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_connection(uuid, boolean, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_connection_service_status(uuid, public.connection_status, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_billing_policy(numeric, numeric, integer, numeric, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_monthly_bills(integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_overdue_bills() TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_bill_payment(uuid, numeric, public.payment_method, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_advance_payment(uuid, numeric, public.payment_method, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_announcement(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unpublish_announcement(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_notification_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_complaint(text, text, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_complaint(uuid, public.complaint_status, uuid, text) TO authenticated;

CREATE INDEX IF NOT EXISTS complaints_assigned_idx ON public.complaints (assigned_to);
CREATE INDEX IF NOT EXISTS maintenance_jobs_assigned_idx ON public.maintenance_jobs (assigned_to);
CREATE INDEX IF NOT EXISTS notifications_unread_idx
  ON public.notifications (user_id)
  WHERE read_at IS NULL;

COMMIT;
