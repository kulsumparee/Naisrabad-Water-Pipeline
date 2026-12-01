-- Verification queries for Phase 2.

-- 1. RLS is enabled on Phase 2 tables.
SELECT c.relname, c.relrowsecurity
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname IN (
    'areas',
    'members',
    'member_identity',
    'connections',
    'connection_status_events'
  )
ORDER BY c.relname;
-- Expect relrowsecurity = true for all five.

-- 2. anon has no table privileges.
SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN (
    'areas',
    'members',
    'member_identity',
    'connections',
    'connection_status_events'
  )
  AND grantee = 'anon';
-- Expect zero rows.

-- 3. Cashier cannot read member_identity (policy names exist only for ops).
SELECT pol.polname, c.relname
FROM pg_policy AS pol
JOIN pg_class AS c ON c.oid = pol.polrelid
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname = 'member_identity'
ORDER BY pol.polname;
-- Expect ops-only policies.

-- 4. Review functions lock search_path.
SELECT p.proname, pg_get_functiondef(p.oid) LIKE '%SET search_path%' AS has_search_path
FROM pg_proc AS p
JOIN pg_namespace AS n ON n.oid = p.pronamespace
WHERE n.nspname IN ('private', 'public')
  AND p.proname IN (
    'caller_is_ops',
    'review_connection',
    'set_connection_service_status',
    'guard_member_identity'
  );
-- Expect has_search_path = true.

-- 5. Connection write policies exist.
SELECT pol.polname, c.relname
FROM pg_policy AS pol
JOIN pg_class AS c ON c.oid = pol.polrelid
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('areas', 'members', 'connections')
ORDER BY c.relname, pol.polname;
