SELECT c.relname, c.relrowsecurity
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname IN ('complaints', 'maintenance_jobs', 'complaint_sequences', 'maintenance_sequences')
ORDER BY c.relname;

SELECT grantee, table_name
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('complaints', 'maintenance_jobs')
  AND grantee = 'anon';

SELECT p.proname, pg_get_functiondef(p.oid) LIKE '%SET search_path%' AS has_search_path
FROM pg_proc AS p
WHERE p.proname IN (
  'submit_complaint',
  'update_complaint',
  'next_complaint_code',
  'next_maintenance_code',
  'notify_on_complaint'
)
ORDER BY p.proname;

SELECT pol.polname, c.relname
FROM pg_policy AS pol
JOIN pg_class AS c ON c.oid = pol.polrelid
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('complaints', 'maintenance_jobs', 'profiles')
  AND pol.polname IN (
    'complaints_select_ops',
    'complaints_select_own',
    'maintenance_select_ops',
    'maintenance_insert_ops',
    'maintenance_update_ops',
    'profiles_select_staff_ops'
  )
ORDER BY c.relname, pol.polname;
