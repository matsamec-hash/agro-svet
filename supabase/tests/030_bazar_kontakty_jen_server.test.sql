-- Test migrace 030_bazar_kontakty_jen_server.sql. Spouští se přes scripts/migrace-nanecisto.mjs,
-- které ho pustí PŘED i PO migraci a nakonec vše vrátí ROLLBACKem.
-- Proměnná :faze je PRED / PO. Nic se tu skutečně nezapisuje: zápisová práva se ověřují
-- přes has_*_privilege.
-- PŘED migrací mají padat řádky „skryté“, „nesmí“ a invarianty (test tím dokazuje, že funguje).

-- ---------------------------------------------------------------- anon: výpisy webu dál fungují
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true) \g /dev/null

select pg_temp.expect(:'faze', 'anon', 'bazar_listings: sloupce FreshBazarListings / hledat', $q$select id, title, price, location, category, brand, year_of_manufacture, power_hp, created_at from bazar_listings where status = 'active' order by created_at desc limit 1$q$, 'ok');
select pg_temp.expect(:'faze', 'anon', 'bazar_listings: sloupce sitemapy', $q$select id, updated_at, created_at, category, brand, attributes from bazar_listings where status = 'active' limit 1$q$, 'ok');
select pg_temp.expect(:'faze', 'anon', 'bazar_listings + bazar_images (embed jako FreshBazarListings)', $q$select l.id, i.storage_path, i.position from bazar_listings l left join bazar_images i on i.listing_id = l.id limit 1$q$, 'ok');
select pg_temp.expect(:'faze', 'anon', 'bazar_images (politika čte bazar_listings.id/status)', $q$select count(*) from bazar_images$q$, 'ok');

-- ---------------------------------------------------------------- anon: kontakt skrytý
select pg_temp.expect(:'faze', 'anon', 'bazar_listings.phone skryté', $q$select phone from bazar_listings limit 1$q$, 'ERR 42501');
select pg_temp.expect(:'faze', 'anon', 'bazar_listings.email skryté', $q$select email from bazar_listings limit 1$q$, 'ERR 42501');
select pg_temp.expect(:'faze', 'anon', 'bazar_listings: select * nejde', $q$select * from bazar_listings limit 1$q$, 'ERR 42501');
select pg_temp.expect(:'faze', 'anon', 'bazar_listings: filtr podle phone nejde (hádání po znacích)', $q$select id from bazar_listings where phone like '7%' limit 1$q$, 'ERR 42501');
reset role;

-- ---------------------------------------------------------------- authenticated: totéž co anon
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true) \g /dev/null
select pg_temp.expect(:'faze', 'authenticated', 'bazar_listings: veřejné sloupce', $q$select id, title, price, status, featured, featured_until from bazar_listings limit 1$q$, 'ok');
select pg_temp.expect(:'faze', 'authenticated', 'bazar_images (politika čte bazar_listings.id/status)', $q$select count(*) from bazar_images$q$, 'ok');
select pg_temp.expect(:'faze', 'authenticated', 'bazar_listings.phone skryté', $q$select phone from bazar_listings limit 1$q$, 'ERR 42501');
select pg_temp.expect(:'faze', 'authenticated', 'bazar_listings.email skryté', $q$select email from bazar_listings limit 1$q$, 'ERR 42501');
select pg_temp.expect(:'faze', 'authenticated', 'bazar_listings: select * nejde', $q$select * from bazar_listings limit 1$q$, 'ERR 42501');
reset role;

-- ---------------------------------------------------------------- service_role: server dál čte kontakt
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true) \g /dev/null
select pg_temp.expect(:'faze', 'service_role', 'bazar_listings: phone, email (detail inzerátu)', $q$select phone, email from bazar_listings limit 1$q$, 'ok');
select pg_temp.expect(:'faze', 'service_role', 'bazar_listings: select *', $q$select * from bazar_listings limit 1$q$, 'ok');
reset role;

-- ---------------------------------------------------------------- oprávnění (nic se nezapisuje)
select pg_temp.expect_val(:'faze', 'anon nevidí sloupec phone', $q$select has_column_privilege('anon', 'public.bazar_listings', 'phone', 'select')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'anon nevidí sloupec email', $q$select has_column_privilege('anon', 'public.bazar_listings', 'email', 'select')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'authenticated nevidí sloupec phone', $q$select has_column_privilege('authenticated', 'public.bazar_listings', 'phone', 'select')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'authenticated nevidí sloupec email', $q$select has_column_privilege('authenticated', 'public.bazar_listings', 'email', 'select')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'anon vidí všechny sloupce kromě phone/email', $q$select count(*) filter (where not has_column_privilege('anon', 'public.bazar_listings', column_name::text, 'select'))::text from information_schema.columns where table_schema = 'public' and table_name = 'bazar_listings'$q$, '2');
select pg_temp.expect_val(:'faze', 'authenticated vidí všechny sloupce kromě phone/email', $q$select count(*) filter (where not has_column_privilege('authenticated', 'public.bazar_listings', column_name::text, 'select'))::text from information_schema.columns where table_schema = 'public' and table_name = 'bazar_listings'$q$, '2');
select pg_temp.expect_val(:'faze', 'service_role vidí phone', $q$select has_column_privilege('service_role', 'public.bazar_listings', 'phone', 'select')::text$q$, 'true');

select pg_temp.expect_val(:'faze', 'authenticated nesmí UPDATE bazar_listings (TOP zdarma)', $q$select has_table_privilege('authenticated', 'public.bazar_listings', 'update')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'authenticated nesmí UPDATE ani jednoho sloupce bazar_listings', $q$select has_any_column_privilege('authenticated', 'public.bazar_listings', 'update')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'authenticated nesmí INSERT bazar_listings', $q$select has_any_column_privilege('authenticated', 'public.bazar_listings', 'insert')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'authenticated nesmí DELETE bazar_listings', $q$select has_table_privilege('authenticated', 'public.bazar_listings', 'delete')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'authenticated nesmí INSERT bazar_images', $q$select has_any_column_privilege('authenticated', 'public.bazar_images', 'insert')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'authenticated nesmí UPDATE bazar_images', $q$select has_any_column_privilege('authenticated', 'public.bazar_images', 'update')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'authenticated nesmí DELETE bazar_images', $q$select has_table_privilege('authenticated', 'public.bazar_images', 'delete')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'service_role smí UPDATE bazar_listings', $q$select has_table_privilege('service_role', 'public.bazar_listings', 'update')::text$q$, 'true');

select pg_temp.expect_val(:'faze', 'anon nesmí volat bazar_extend_featured', $q$select has_function_privilege('anon', 'public.bazar_extend_featured(uuid,integer,text)', 'execute')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'authenticated nesmí volat bazar_extend_featured', $q$select has_function_privilege('authenticated', 'public.bazar_extend_featured(uuid,integer,text)', 'execute')::text$q$, 'false');
select pg_temp.expect_val(:'faze', 'service_role smí volat bazar_extend_featured', $q$select has_function_privilege('service_role', 'public.bazar_extend_featured(uuid,integer,text)', 'execute')::text$q$, 'true');

-- ---------------------------------------------------------------- invarianty (hlídají i obcházky)
-- Pohled nad bazar_listings běží s právy vlastníka → kontakt by unikl jinudy.
select pg_temp.expect_val(:'faze', 'žádný pohled s phone/email z bazar_listings není čitelný pro anon/authenticated', $q$select count(distinct v.oid)::text from pg_depend d join pg_rewrite r on r.oid = d.objid join pg_class v on v.oid = r.ev_class join pg_attribute a on a.attrelid = d.refobjid and a.attnum = d.refobjsubid where d.refobjid = 'public.bazar_listings'::regclass and a.attname in ('phone', 'email') and v.oid <> 'public.bazar_listings'::regclass and (has_table_privilege('anon', v.oid, 'select') or has_table_privilege('authenticated', v.oid, 'select'))$q$, '0');
-- Funkce, která sahá na bazar_listings, smí volat jen server.
select pg_temp.expect_val(:'faze', 'funkce nad bazar_listings nevolá anon ani authenticated', $q$select coalesce(string_agg(p.proname::text, ',' order by p.proname), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosrc ilike '%bazar_listings%' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))$q$, '');
-- Z 029 (seznam bez bazar_listings, ta má od 030 sloupcový grant).
select pg_temp.expect_val(:'faze', 'anon nemá na žádné tabulce jiné právo než SELECT', $q$select count(*)::text from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join lateral aclexplode(c.relacl) a join pg_roles r on r.oid = a.grantee where n.nspname = 'public' and c.relkind in ('r', 'p') and r.rolname = 'anon' and a.privilege_type <> 'SELECT'$q$, '0');
select pg_temp.expect_val(:'faze', 'anon má SELECT na celé tabulce jen u veřejných tabulek', $q$select coalesce(string_agg(c.relname::text, ',' order by c.relname), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join lateral aclexplode(c.relacl) a join pg_roles r on r.oid = a.grantee where n.nspname = 'public' and c.relkind in ('r', 'p') and r.rolname = 'anon' and a.privilege_type = 'SELECT'$q$, 'anketa_hlasy,article_translations,bazar_images,companies,contest_finalists,contest_rounds,images,interview_people,people,redirects,tag_metadata');
