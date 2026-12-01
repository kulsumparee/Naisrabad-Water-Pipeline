-- Tables in public must have RLS forced.
SELECT c.relname
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity)
ORDER BY c.relname;

-- Anon must not have table grants.
SELECT grantee, table_name
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'PUBLIC');

-- Anon must not execute app functions.
SELECT n.nspname, p.proname
FROM pg_proc AS p
JOIN pg_namespace AS n ON n.oid = p.pronamespace
WHERE n.nspname IN ('public', 'private')
  AND has_function_privilege('anon', p.oid, 'EXECUTE')
ORDER BY 1, 2;

-- SECURITY DEFINER functions must lock search_path.
SELECT n.nspname, p.proname
FROM pg_proc AS p
JOIN pg_namespace AS n ON n.oid = p.pronamespace
WHERE n.nspname IN ('public', 'private')
  AND p.prosecdef
  AND pg_get_functiondef(p.oid) NOT LIKE '%search_path%'
ORDER BY 1, 2;
