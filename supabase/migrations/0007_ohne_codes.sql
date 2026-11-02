-- Umbau 02.11.2026: keine Einladungscodes mehr.
-- Wer mitmacht, wählt seinen Namen aus der Abgeordneten-Liste und bestätigt eine E-Mail-Adresse
-- mit zugelassener Domain (z. B. @bundestag.de). Beide Listen kommen aus dem Google Sheet.

-- Bisherige Testdaten (Test-Abgeordnete, Test-Einträge, Codes) entfernen
delete from public.teilnahmen;
delete from public.abgeordnete;

-- Codes und „Code verloren?“ fallen weg
alter table public.teilnahmen drop column code_id;
drop function public.code_einreichen(text, text, text);
drop function public.code_neu(uuid, text, text);
drop function public.code_sperren(uuid);
drop function public.code_nachschlagen(text);
drop function public.admin_personen();
drop function public.admin_uebersicht();
drop table public.codes;
drop table public.code_anfragen;

-- Abgeordnete kommen aus dem Sheet (Vorname, Nachname, Partei, Fraktion, Titel, optional E-Mail)
alter table public.abgeordnete
  add column vorname text not null default '',
  add column nachname text not null default '',
  add column titel text,
  add column fraktion text,
  add column aktiv boolean not null default true;
create unique index abgeordnete_vor_nachname on public.abgeordnete (lower(vorname), lower(nachname), lower(partei));

-- Zugelassene Domains (zuletzt erfolgreich aus dem Sheet gelesen) und Stand der Listen
alter table public.einstellungen
  add column zugelassene_domains text[] not null default '{bundestag.de}',
  add column domains_stand timestamptz,
  add column abgeordnete_stand timestamptz;

-- Anmeldung: Person aus der Liste + E-Mail. Ergebnis: ok | unbekannt | vergeben
create function public.teilnahme_anfragen(p_abgeordnete_id uuid, p_email text, p_doi_hash text)
returns table (ergebnis text, abgeordnete_name text) language plpgsql as $$
declare
  v_name text;
begin
  select a.name into v_name from public.abgeordnete a where a.id = p_abgeordnete_id and a.aktiv for update;
  if not found then
    return query select 'unbekannt'::text, null::text;
    return;
  end if;
  if exists (select 1 from public.teilnahmen t
             where t.abgeordnete_id = p_abgeordnete_id and t.status in ('bestaetigt', 'eingereicht', 'freigegeben')) then
    return query select 'vergeben'::text, v_name;
    return;
  end if;
  -- Ein erneuter Versuch mit derselben Adresse ersetzt den alten, noch nicht bestätigten
  delete from public.teilnahmen t
    where t.abgeordnete_id = p_abgeordnete_id and lower(t.email) = lower(p_email) and t.status = 'unbestaetigt';
  insert into public.teilnahmen (abgeordnete_id, email, doi_hash, doi_ablauf)
    values (p_abgeordnete_id, p_email, p_doi_hash, now() + interval '48 hours');
  return query select 'ok'::text, v_name;
end $$;

-- Klick auf den Mail-Link. Wer zuerst bestätigt, belegt den Namen.
-- Ergebnis: ok | ungueltig | abgelaufen | vergeben | erledigt
create or replace function public.doi_bestaetigen(p_doi_hash text, p_sitzung_hash text)
returns text language plpgsql as $$
declare
  t public.teilnahmen%rowtype;
begin
  select * into t from public.teilnahmen where doi_hash = p_doi_hash for update;
  if not found then
    return 'ungueltig';
  end if;
  if t.doi_ablauf < now() then
    return 'abgelaufen';
  end if;
  if t.status = 'unbestaetigt' then
    begin
      update public.teilnahmen set status = 'bestaetigt', bestaetigt_am = now() where id = t.id;
    exception when unique_violation then
      return 'vergeben'; -- jemand anderes hat für diese Person schon bestätigt
    end;
    -- andere offene Anmeldungen für dieselbe Person sind damit erledigt
    delete from public.teilnahmen where abgeordnete_id = t.abgeordnete_id and status = 'unbestaetigt' and id <> t.id;
  elsif t.status <> 'bestaetigt' then
    return 'erledigt';
  end if;
  update public.teilnahmen
    set sitzung_hash = p_sitzung_hash, sitzung_ablauf = now() + interval '2 hours'
    where id = t.id;
  return 'ok';
end $$;

-- Abgleich mit dem Sheet: neue anlegen, vorhandene aktualisieren, fehlende ausblenden (nie löschen,
-- denn an ihnen können Einträge hängen). p_daten = [{vorname, nachname, partei, fraktion, titel, email}]
create function public.abgeordnete_abgleichen(p_daten jsonb)
returns table (neu integer, aktualisiert integer, ausgeblendet integer) language plpgsql as $$
declare
  v_neu integer := 0;
  v_akt integer := 0;
  v_aus integer := 0;
  z jsonb;
  v_id uuid;
  v_name text;
begin
  drop table if exists _gesehen;
  create temp table _gesehen (id uuid) on commit drop;
  for z in select * from jsonb_array_elements(p_daten) loop
    v_name := trim(concat_ws(' ', nullif(z->>'titel', ''), z->>'vorname', z->>'nachname'));
    select a.id into v_id from public.abgeordnete a
      where lower(a.vorname) = lower(z->>'vorname') and lower(a.nachname) = lower(z->>'nachname') and lower(a.partei) = lower(z->>'partei');
    if v_id is null then
      insert into public.abgeordnete (vorname, nachname, partei, fraktion, titel, email, name, aktiv)
        values (z->>'vorname', z->>'nachname', z->>'partei', nullif(z->>'fraktion', ''), nullif(z->>'titel', ''), nullif(lower(z->>'email'), ''), v_name, true)
        returning id into v_id;
      v_neu := v_neu + 1;
    else
      update public.abgeordnete set fraktion = nullif(z->>'fraktion', ''), titel = nullif(z->>'titel', ''), name = v_name, aktiv = true,
          email = coalesce(nullif(lower(z->>'email'), ''), email)
        where id = v_id;
      v_akt := v_akt + 1;
    end if;
    insert into _gesehen values (v_id);
  end loop;
  update public.abgeordnete set aktiv = false where aktiv and id not in (select id from _gesehen);
  get diagnostics v_aus = row_count;
  update public.einstellungen set abgeordnete_stand = now() where id = 1;
  return query select v_neu, v_akt, v_aus;
end $$;

create function public.admin_personen()
returns table (
  id uuid, name text, partei text, fraktion text, email text, unzustellbar boolean, aktiv boolean,
  einladung_versendet_am timestamptz, erinnerung_versendet_am timestamptz, teilnahme_status text
) language sql stable as $$
  select a.id, a.name, a.partei, a.fraktion, a.email, a.unzustellbar, a.aktiv,
         a.einladung_versendet_am, a.erinnerung_versendet_am, t.status
  from public.abgeordnete a
  left join lateral (
    select status from public.teilnahmen
    where abgeordnete_id = a.id order by erstellt_am desc limit 1
  ) t on true
  order by a.nachname, a.vorname
$$;

create function public.admin_uebersicht()
returns table (
  liste integer, versendet integer, unzustellbar integer, bestaetigt integer,
  wartet integer, freigegeben integer, abgelehnt integer, zurueckgezogen integer
) language sql stable as $$
  select
    (select count(*) from public.abgeordnete where aktiv)::int,
    (select count(*) from public.abgeordnete where einladung_versendet_am is not null)::int,
    (select count(*) from public.abgeordnete where unzustellbar)::int,
    (select count(*) from public.teilnahmen where status in ('bestaetigt', 'eingereicht', 'freigegeben', 'abgelehnt'))::int,
    (select count(*) from public.teilnahmen where status = 'eingereicht')::int,
    (select count(*) from public.teilnahmen where status = 'freigegeben')::int,
    (select count(*) from public.teilnahmen where status = 'abgelehnt')::int,
    (select count(*) from public.teilnahmen where status = 'zurueckgezogen')::int
$$;

create or replace function public.aufraeumen()
returns void language sql as $$
  delete from public.teilnahmen where status = 'unbestaetigt' and doi_ablauf < now() - interval '1 day';
  update public.teilnahmen set email = null where email is not null and eingereicht_am < now() - interval '30 days';
  update public.teilnahmen set sitzung_hash = null, sitzung_ablauf = null where sitzung_ablauf < now();
  delete from public.rate_limits where fenster_start < now() - interval '1 day';
$$;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
