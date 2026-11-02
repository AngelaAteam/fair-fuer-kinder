-- Umbau 02.11.2026: keine Codes, keine Prüfung beim Eintragen.
-- Wer den Link hat (Abgeordnete und ihre Büros), registriert sich mit Name, Partei und E-Mail und kann
-- danach freiwillig ein Zitat teilen. Jeder Eintrag geht sofort ins Google Sheet (Tab „Unterstützer“);
-- dort wird vor der Veröffentlichung geprüft (Domain offiziell? Name auf der Liste?) und freigegeben.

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
  drop column sitzung_ablauf,
  drop column doi_hash,
  drop column doi_ablauf,
  drop column rueckzug_hash,
  drop column bestaetigt_am;
drop table public.codes;
drop table public.code_anfragen;
drop table public.abgeordnete;

alter table public.teilnahmen
  add column name text check (char_length(name) between 1 and 200),
  add column partei text check (char_length(partei) between 1 and 100),
  add column zitat_hash text unique,
  add column zitat_ablauf timestamptz,
  add column im_sheet boolean not null default false,
  add column sheet_zitat_offen boolean not null default false,
  add column sheet_loeschen_offen boolean not null default false;
-- Status: eingereicht (registriert) → freigegeben | abgelehnt; geloescht (auf Wunsch, alles Persönliche weg)
alter table public.teilnahmen drop constraint teilnahmen_status_check;
alter table public.teilnahmen alter column status set default 'eingereicht';
alter table public.teilnahmen add constraint teilnahmen_status_check
  check (status in ('eingereicht', 'freigegeben', 'abgelehnt', 'geloescht'));

-- Registrierung: Name, Partei, E-Mail. Ohne Zitat — das kann im Dialog danach folgen.
-- p_zitat_hash erlaubt genau diesem Browser, eine Stunde lang ein Zitat nachzureichen.
create function public.eintrag_anlegen(p_name text, p_partei text, p_email text, p_zitat_hash text)
returns uuid language sql as $$
  insert into public.teilnahmen (name, partei, email, status, eingereicht_am, einwilligung_am, zitat_hash, zitat_ablauf)
  values (p_name, p_partei, p_email, 'eingereicht', now(), now(), p_zitat_hash, now() + interval '1 hour')
  returning id
$$;

-- Freiwilliges Zitat nachreichen (einmal). Liefert die ID, sonst nichts.
create function public.zitat_speichern(p_zitat_hash text, p_satz text)
returns table (id uuid, name text) language plpgsql as $$
#variable_conflict use_column
begin
  return query
    update public.teilnahmen t
      set satz = p_satz, satz_original = p_satz, zitat_hash = null, zitat_ablauf = null, sheet_zitat_offen = true
      where t.zitat_hash = p_zitat_hash and t.zitat_ablauf > now() and t.satz is null and t.status = 'eingereicht'
      returning t.id, t.name;
end $$;

create function public.oeffentliche_stimmen()
returns table (id uuid, name text, partei text, satz text) language sql stable as $$
  select t.id, t.name, t.partei, t.satz from public.teilnahmen t
  where t.status = 'freigegeben'
  order by t.name, t.id
$$;

-- Löschen auf Wunsch (Admin): alles Persönliche sofort weg, auch im Sheet (sheet_loeschen_offen)
create function public.eintrag_loeschen(p_id uuid)
returns boolean language plpgsql as $$
begin
  update public.teilnahmen
    set status = 'geloescht', name = null, partei = null, email = null, satz = null, satz_original = null,
        zitat_hash = null, zitat_ablauf = null, zurueckgezogen_am = now(), sheet_loeschen_offen = im_sheet, sheet_zitat_offen = false
    where id = p_id and status <> 'geloescht';
  return found;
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
returns table (eingereicht integer, mit_zitat integer, freigegeben integer, abgelehnt integer, geloescht integer, nicht_im_sheet integer)
language sql stable as $$
  select
    (select count(*) from public.teilnahmen where status = 'eingereicht')::int,
    (select count(*) from public.teilnahmen where status <> 'geloescht' and satz is not null)::int,
    (select count(*) from public.teilnahmen where status = 'freigegeben')::int,
    (select count(*) from public.teilnahmen where status = 'abgelehnt')::int,
    (select count(*) from public.teilnahmen where status = 'geloescht')::int,
    (select count(*) from public.teilnahmen
      where (status <> 'geloescht' and (not im_sheet or sheet_zitat_offen)) or sheet_loeschen_offen)::int
$$;

create or replace function public.aufraeumen()
returns void language sql as $$
  update public.teilnahmen set zitat_hash = null, zitat_ablauf = null where zitat_ablauf < now();
  delete from public.rate_limits where fenster_start < now() - interval '1 day';
$$;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
