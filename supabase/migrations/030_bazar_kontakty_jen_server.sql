-- 030_bazar_kontakty_jen_server.sql
-- Úkol 1ec4feeb (zbytkové riziko z hlavičky migrace 029).
--
-- 1) Telefon a e-mail prodejce šly stáhnout hromadně. Politika bazar_listings_select pouští
--    anon i authenticated ke každému řádku se `status <> 'pending_claim'` a obě role měly
--    SELECT na celou tabulku, takže stačil veřejný anon klíč:
--      GET /rest/v1/bazar_listings?select=phone,email
--    Dnes je 0 viditelných inzerátů (bazar je pozastavený, 13 skrytých), s prvním aktivním
--    by ale šly kontakty všech prodejců stáhnout jedním dotazem.
--    Web kontakt čte jen na serveru: detail inzerátu src/pages/bazar/[id].astro přes
--    createServerClient (service_role). Pod anon klíčem čtou bazar_listings jen
--    FreshBazarListings, hledat.astro a sitemap-entries.ts, všechny s výčtem sloupců bez
--    phone/email. Prohlížeč s tabulkou nepracuje vůbec (klient v prohlížeči dělá jen auth).
--    Proto: anon i authenticated dostanou SELECT jen na sloupce bez phone a email.
--
-- 2) Přihlášený prodejce si mohl sám zapnout TOP inzerát zdarma. authenticated měla na
--    bazar_listings INSERT / UPDATE / DELETE a politika bazar_listings_update hlídá jen
--    vlastníka (auth.uid() = user_id), ne sloupce. Stačil vlastní JWT po registraci:
--      PATCH /rest/v1/bazar_listings?id=eq.<můj inzerát>  {"featured":true,"featured_until":"2099-01-01"}
--    nebo totéž přes POST /rest/v1/rpc/bazar_extend_featured (funkce je SECURITY INVOKER,
--    spustitelná pro PUBLIC). Stejně šlo přepsat status (obejít moderaci a expiraci), views,
--    nebo vložit inzerát mimo formulář (bez validace, limitu a honeypotu).
--    Web píše do bazar_listings i bazar_images výhradně přes service_role (novy.astro,
--    moje/*, admin/*, api/*, cron), stejně jako u bazar_users v 025. Proto authenticated
--    zápisy na obou tabulkách ztrácí a bazar_extend_featured smí volat jen service_role.
--
-- ‼️ Nový sloupec v bazar_listings je pro anon/authenticated skrytý, dokud nedostane
--    `grant select (sloupec) on public.bazar_listings to anon, authenticated;`.
--    Kdo ho začne číst pod anon klíčem (FreshBazarListings, hledat, sitemap), dostane 42501.
--
-- Pořadí nasazení: kód se nemění, migraci jde pustit kdykoli.
-- Návrat: `grant select on public.bazar_listings to anon, authenticated;`
--         `grant insert, update, delete on public.bazar_listings, public.bazar_images to authenticated;`
--         `grant execute on function public.bazar_extend_featured(uuid, integer, text) to public;`
--
-- Tabulky vlastní postgres i supabase_admin → spouštět jako supabase_admin.
-- POZOR (split-brain): aplikovat na self-hosted prod (supabase.samecdigital.com).
-- Test: node scripts/migrace-nanecisto.mjs supabase/migrations/030_bazar_kontakty_jen_server.sql \
--         supabase/tests/030_bazar_kontakty_jen_server.test.sql
-- (zapíše se do transakce a vše vrátí ROLLBACKem).

begin;

-- 1) Čtení bez kontaktu ---------------------------------------------------------------
-- Seznam sloupců se skládá z tabulky v okamžiku spuštění (stejně jako 029, sekce 3).
-- Filtry a řazení (status, category, brand, created_at, ...) potřebují SELECT na sloupci,
-- proto zůstávají povolené. Politika bazar_images_select čte bazar_listings.id a .status,
-- ty taky.
do $$
declare
  cols text;
begin
  revoke select on public.bazar_listings from anon, authenticated;
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into cols
    from information_schema.columns
   where table_schema = 'public'
     and table_name = 'bazar_listings'
     and column_name not in ('phone', 'email');
  execute format('grant select (%s) on public.bazar_listings to anon, authenticated', cols);
end
$$;

-- 2) Zápisy jen přes server ------------------------------------------------------------
-- (anon zápisy vzala už 029, sekce 2.)
revoke insert, update, delete on public.bazar_listings from authenticated;
revoke insert, update, delete on public.bazar_images   from authenticated;

revoke execute on function public.bazar_extend_featured(uuid, integer, text) from public, anon, authenticated;
grant  execute on function public.bazar_extend_featured(uuid, integer, text) to service_role;

commit;
