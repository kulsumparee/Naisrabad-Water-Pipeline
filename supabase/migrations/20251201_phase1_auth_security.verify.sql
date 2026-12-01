-- Verification queries for Phase 1. Run after applying the migration.
-- Expected notes are in comments. Do not skip failures.

-- 1. Private schema is not usable by anon/authenticated.
SELECT nspname, nspacl
FROM pg_namespace
WHERE nspname = 'private';

-- 2. RLS is enabled on every exposed table created in Phase 1.
SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('profiles', 'audit_logs')
  AND c.relkind = 'r';
-- Expect relrowsecurity = true for both.

-- 3. SECURITY DEFINER helpers use a locked search_path.
SELECT p.proname, pg_get_functiondef(p.oid) LIKE '%SET search_path%' AS has_search_path
FROM pg_proc AS p
JOIN pg_namespace AS n ON n.oid = p.pronamespace
WHERE n.nspname IN ('private', 'public')
  AND p.proname IN (
    'caller_is_super_admin',
    'write_audit',
    'guard_profile_changes',
    'complete_password_change',
    'bootstrap_first_super_admin',
    'redact_secrets'
  );
-- Expect has_search_path = true for all.

-- 4. anon has no table privileges on Phase 1 tables.
SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('profiles', 'audit_logs')
  AND grantee = 'anon';
-- Expect zero rows.

-- 5. authenticated cannot insert, update or delete profiles/audit_logs.
SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('profiles', 'audit_logs')
  AND grantee = 'authenticated';
-- Expect SELECT only.

-- 6. Bootstrap is not executable by anon, authenticated or service_role.
SELECT grantee, routine_name, privilege_type
FROM information_schema.routine_privileges
WHERE routine_schema = 'private'
  AND routine_name = 'bootstrap_first_super_admin';
-- Expect postgres only.

-- 7. Policies exist for own-profile, staff admin, members, and audit logs.
SELECT pol.polname, c.relname
FROM pg_policy AS pol
JOIN pg_class AS c ON c.oid = pol.polrelid
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('profiles', 'audit_logs')
ORDER BY c.relname, pol.polname;
