SELECT c.relname, c.relrowsecurity
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname IN ('distribution_slots', 'announcements', 'notifications')
ORDER BY c.relname;

SELECT grantee, table_name
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('distribution_slots', 'announcements', 'notifications')
  AND grantee = 'anon';

SELECT p.proname, pg_get_functiondef(p.oid) LIKE '%SET search_path%' AS has_search_path
FROM pg_proc AS p
WHERE p.proname IN (
  'publish_announcement',
  'unpublish_announcement',
  'mark_notification_read',
  'caller_area_ids'
);

SELECT pol.polname, c.relname
FROM pg_policy AS pol
JOIN pg_class AS c ON c.oid = pol.polrelid
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('distribution_slots', 'announcements', 'notifications')
ORDER BY c.relname, pol.polname;
