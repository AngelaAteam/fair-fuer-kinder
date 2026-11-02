-- Umbau 02.11.2026: keine Codes, keine Prüfung beim Eintragen.
-- Wer den Link hat (Abgeordnete und ihre Büros), trägt Name, Partei, E-Mail und Satz ein und
-- bestätigt per Mail-Link. Jeder bestätigte Eintrag geht sofort ins Google Sheet; dort wird vor der
-- Veröffentlichung geprüft (Domain offiziell? Name auf der Abgeordneten-Liste?) und freigegeben.

-- Bisherige Testdaten entfernen
delete from public.teilnahmen;

drop function public.code_einreichen(text, text, text);
drop function public.code_neu(uuid, text, text);
drop function public.code_sperren(uuid);
drop function public.code_nachschlagen(text);
drop function public.admin_personen();
drop function public.admin_uebersicht();
drop function public.versand_reservieren(uuid);
drop function public.doi_bestaetigen(text, text);
drop function public.sitzung_laden(text);
drop function public.satz_einreichen(text, text, text);
drop function public.oeffentliche_stimmen();
drop function public.zurueckziehen(text);

alter table public.teilnahmen
  drop column code_id,
  drop column abgeordnete_id,
  drop column sitzung_hash,
  drop column sitzung_ablauf;
drop table public.codes;
drop table public.code_anfragen;
drop table public.abgeordnete;

alter table public.teilnahmen
  add column name text check (char_length(name) between 1 and 200),
  add column partei text check (char_length(partei) between 1 and 100),
  add column im_sheet boolean not null default false,
  add column sheet_rueckzug_offen boolean not null default false;
-- Status jetzt: unbestaetigt → eingereicht (Link geklickt) → freigegeben | abgelehnt; jederzeit zurueckgezogen
alter table public.teilnahmen drop constraint teilnahmen_status_check;
alter table public.teilnahmen add constraint teilnahmen_status_check
  check (status in ('unbestaetigt', 'eingereicht', 'freigegeben', 'abgelehnt', 'zurueckgezogen'));

-- Schritt 1: Eintrag anlegen (noch unbestätigt). Liefert die ID.
create function public.eintrag_anlegen(p_name text, p_partei text, p_email text, p_satz text, p_doi_hash text)
returns uuid language sql as $$
  insert into public.teilnahmen (name, partei, email, satz, satz_original, doi_hash, doi_ablauf, einwilligung_am)
  values (p_name, p_partei, p_email, p_satz, p_satz, p_doi_hash, now() + interval '48 hours', now())
  returning id
$$;

-- Schritt 2: Klick auf den Mail-Link. Ergebnis: ok | ungueltig | abgelaufen | erledigt
create function public.eintrag_bestaetigen(p_doi_hash text, p_rueckzug_hash text)
returns table (ergebnis text, id uuid, name text, partei text, email text, satz text, eingereicht_am timestamptz)
language plpgsql as $$
#variable_conflict use_column
declare
  t public.teilnahmen%rowtype;
begin
  select * into t from public.teilnahmen where doi_hash = p_doi_hash for update;
  if not found then
    return query select 'ungueltig'::text, null::uuid, null::text, null::text, null::text, null::text, null::timestamptz;
    return;
  end if;
  if t.status <> 'unbestaetigt' then
    return query select 'erledigt'::text, null::uuid, null::text, null::text, null::text, null::text, null::timestamptz;
    return;
  end if;
  if t.doi_ablauf < now() then
    return query select 'abgelaufen'::text, null::uuid, null::text, null::text, null::text, null::text, null::timestamptz;
    return;
  end if;
  update public.teilnahmen
    set status = 'eingereicht', eingereicht_am = now(), bestaetigt_am = now(), rueckzug_hash = p_rueckzug_hash
    where id = t.id;
  return query select 'ok'::text, t.id, t.name, t.partei, t.email, t.satz, now();
end $$;

create function public.oeffentliche_stimmen()
returns table (id uuid, name text, partei text, satz text) language sql stable as $$
  select t.id, t.name, t.partei, t.satz from public.teilnahmen t
  where t.status = 'freigegeben'
  order by t.name, t.id
$$;

-- Link „Eintrag zurückziehen“: alles Persönliche sofort weg, auch im Sheet (sheet_rueckzug_offen)
create function public.zurueckziehen(p_rueckzug_hash text)
returns table (ergebnis text, id uuid) language plpgsql as $$
#variable_conflict use_column
declare
  t public.teilnahmen%rowtype;
begin
  select * into t from public.teilnahmen where rueckzug_hash = p_rueckzug_hash for update;
  if not found then
    return query select 'ungueltig'::text, null::uuid;
    return;
  end if;
  if t.status = 'zurueckgezogen' then
    return query select 'schon'::text, t.id;
    return;
  end if;
  update public.teilnahmen
    set status = 'zurueckgezogen', name = null, partei = null, email = null, satz = null, satz_original = null,
        zurueckgezogen_am = now(), sheet_rueckzug_offen = im_sheet
    where id = t.id;
  return query select 'ok'::text, t.id;
end $$;

-- Freigaben aus dem Sheet übernehmen. p_daten = [{id, freigeben: true|false}]; leere Zellen kommen gar nicht erst mit.
create function public.freigaben_uebernehmen(p_daten jsonb)
returns table (freigegeben integer, abgelehnt integer) language plpgsql as $$
declare
  v_frei integer;
  v_ab integer;
begin
  update public.teilnahmen t set status = 'freigegeben', entschieden_am = now()
    from jsonb_to_recordset(p_daten) as d(id uuid, freigeben boolean)
    where t.id = d.id and d.freigeben and t.status in ('eingereicht', 'abgelehnt');
  get diagnostics v_frei = row_count;
  update public.teilnahmen t set status = 'abgelehnt', entschieden_am = now()
    from jsonb_to_recordset(p_daten) as d(id uuid, freigeben boolean)
    where t.id = d.id and not d.freigeben and t.status in ('eingereicht', 'freigegeben');
  get diagnostics v_ab = row_count;
  return query select v_frei, v_ab;
end $$;

create function public.admin_uebersicht()
returns table (unbestaetigt integer, eingereicht integer, freigegeben integer, abgelehnt integer, zurueckgezogen integer, nicht_im_sheet integer)
language sql stable as $$
  select
    (select count(*) from public.teilnahmen where status = 'unbestaetigt')::int,
    (select count(*) from public.teilnahmen where status = 'eingereicht')::int,
    (select count(*) from public.teilnahmen where status = 'freigegeben')::int,
    (select count(*) from public.teilnahmen where status = 'abgelehnt')::int,
    (select count(*) from public.teilnahmen where status = 'zurueckgezogen')::int,
    (select count(*) from public.teilnahmen
      where (status in ('eingereicht', 'freigegeben', 'abgelehnt') and not im_sheet) or sheet_rueckzug_offen)::int
$$;

create or replace function public.aufraeumen()
returns void language sql as $$
  -- Nie bestätigte Einträge (inkl. Satz und Adresse) einen Tag nach Ablauf des Links löschen
  delete from public.teilnahmen where status = 'unbestaetigt' and doi_ablauf < now() - interval '1 day';
  delete from public.rate_limits where fenster_start < now() - interval '1 day';
$$;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
