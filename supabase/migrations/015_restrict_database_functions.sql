-- Migration 015: Only the backend may run functions that skip the access rules
--
-- Postgres lets everyone run new functions, and the ones below run with full rights. Until this
-- migration, anyone with the website's public key could call them: to wipe every class
-- (clear_all_test_data), or to make accounts and classes for other people.
-- The backend uses the service role, so it is not affected. Safe to run more than once.

DO $$
DECLARE
    f RECORD;
BEGIN
    FOR f IN
        SELECT p.oid::regprocedure AS name
        FROM pg_proc p
        WHERE p.pronamespace = 'public'::regnamespace
        AND p.prosecdef
        AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.name);
        EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.name);
    END LOOP;
END $$;
