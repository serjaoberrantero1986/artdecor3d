-- Synthetic seed only; execute only after independently approved isolation.
-- This SQL guard is defense in depth, not proof of host or network identity.
\set ON_ERROR_STOP on
BEGIN;
DO $$
BEGIN
 IF current_database() <> 'artdecor_q052' OR current_user <> 'q052_owner'
    OR inet_server_addr() IS NOT NULL
    OR current_setting('q052.synthetic', true) IS DISTINCT FROM 'yes'
    OR (SELECT array_agg(version ORDER BY version) FROM ad_schema_migrations) IS DISTINCT FROM ARRAY[1,2,3,4,5,6,7,8,9,10,11,12]
 THEN RAISE EXCEPTION 'Q052 seed blocked'; END IF;
END $$;
INSERT INTO ad_users(id,email,name,password_hash,role) VALUES
 ('00000000-0000-4000-8000-000000000052','admin@example.test','Administrador ficticio','!q052-disabled','admin');
INSERT INTO ad_products(code,name,kind,width_cm,height_cm,description,price_cents,status,category,material,availability)
 SELECT 'Q052-P0'||n, 'Produto ficticio '||n, 'area', 10, 10, 'Fixture Q052', n*1000,'active','Fixture','Gesso','ready'
 FROM generate_series(1,4) AS n;
DO $$
BEGIN
 IF (SELECT count(*) FROM ad_products WHERE code IN ('Q052-P01','Q052-P02','Q052-P03','Q052-P04')) <> 4
    OR (SELECT sum(price_cents) FROM ad_products WHERE code IN ('Q052-P01','Q052-P02','Q052-P03','Q052-P04')) <> 10000
    OR (SELECT count(*) FROM ad_users WHERE email='admin@example.test' AND role='admin') <> 1
 THEN RAISE EXCEPTION 'Q052 seed verification failed'; END IF;
END $$;
COMMIT;
