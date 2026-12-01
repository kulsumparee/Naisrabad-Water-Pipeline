SELECT p.proname, pg_get_functiondef(p.oid) LIKE '%SET search_path%' AS has_search_path
FROM pg_proc AS p
WHERE p.proname IN (
  'notify_member',
  'notify_on_bill',
  'notify_on_receipt',
  'notify_on_connection_status',
  'mark_all_notifications_read'
)
ORDER BY p.proname;

SELECT tgname, relname
FROM pg_trigger AS t
JOIN pg_class AS c ON c.oid = t.tgrelid
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND NOT t.tgisinternal
  AND tgname IN (
    'bills_notify_member',
    'receipts_notify_member',
    'connections_notify_member'
  )
ORDER BY tgname;

SELECT grantee
FROM information_schema.routine_privileges
WHERE routine_schema = 'public'
  AND routine_name = 'mark_all_notifications_read'
  AND grantee = 'anon';
