-- Admin-Bereich: Versand-Status, Code-Verwaltung, Übersicht.

alter table public.abgeordnete
  add column einladung_versendet_am timestamptz,
  add column erinnerung_versendet_am timestamptz,
  add column unzustellbar boolean not null default false;
create unique index abgeordnete_email_einmalig on public.abgeordnete (lower(email)) where email is not null;

-- Die ersten zwei Zeichen des Codes: genug zum Wiedererkennen am Telefon, zu wenig zum Raten
alter table public.codes add column hinweis text check (hinweis ~ '^[2-9A-HJ-NP-Z]{2}$');

-- Neuer Code für eine Person. Alter Code wird gesperrt, offene Bestätigungen verfallen.
-- Ergebnis: ok | hat_teilgenommen (dann bleibt alles, wie es ist)
create function public.code_neu(p_abgeordnete_id uuid, p_code_hash text, p_hinweis text)
returns text language plpgsql as $$
begin
  perform 1 from public.abgeordnete where id = p_abgeordnete_id for update;
  if exists (select 1 from public.teilnahmen
             where abgeordnete_id = p_abgeordnete_id and status in ('bestaetigt', 'eingereicht', 'freigegeben')) then
    return 'hat_teilgenommen';
  end if;
  update public.codes set status = 'widerrufen', widerrufen_am = now()
    where abgeordnete_id = p_abgeordnete_id and status <> 'widerrufen';
  delete from public.teilnahmen where abgeordnete_id = p_abgeordnete_id and status = 'unbestaetigt';
  insert into public.codes (abgeordnete_id, code_hash, hinweis) values (p_abgeordnete_id, p_code_hash, p_hinweis);
  return 'ok';
end $$;

-- Code sperren, ohne einen neuen zu erzeugen. Ein schon eingelöster Code bleibt eingelöst.
create function public.code_sperren(p_abgeordnete_id uuid)
returns integer language plpgsql as $$
declare
  v_anzahl integer;
begin
  update public.codes set status = 'widerrufen', widerrufen_am = now()
    where abgeordnete_id = p_abgeordnete_id and status = 'aktiv';
  get diagnostics v_anzahl = row_count;
  delete from public.teilnahmen where abgeordnete_id = p_abgeordnete_id and status = 'unbestaetigt';
  return v_anzahl;
end $$;

-- „Wem gehört dieser Code?“ — Admin tippt einen Code ein, die Datenbank vergleicht Fingerabdrücke
create function public.code_nachschlagen(p_code_hash text)
returns table (abgeordnete_id uuid, name text, partei text, status text) language sql stable as $$
  select a.id, a.name, a.partei, c.status
  from public.codes c join public.abgeordnete a on a.id = c.abgeordnete_id
  where c.code_hash = p_code_hash
$$;

-- Eine Zeile pro Person mit aktuellem Stand für die Admin-Liste
create function public.admin_personen()
returns table (
  id uuid, name text, partei text, wahlkreis text, email text, unzustellbar boolean,
  einladung_versendet_am timestamptz, erinnerung_versendet_am timestamptz,
  code_status text, code_hinweis text, code_erstellt_am timestamptz, teilnahme_status text
) language sql stable as $$
  select a.id, a.name, a.partei, a.wahlkreis, a.email, a.unzustellbar,
         a.einladung_versendet_am, a.erinnerung_versendet_am,
         c.status, c.hinweis, c.erstellt_am, t.status
  from public.abgeordnete a
  left join lateral (
    select status, hinweis, erstellt_am from public.codes
    where abgeordnete_id = a.id order by (status <> 'widerrufen') desc, erstellt_am desc limit 1
  ) c on true
  left join lateral (
    select status from public.teilnahmen
    where abgeordnete_id = a.id order by erstellt_am desc limit 1
  ) t on true
  order by a.name
$$;

create function public.admin_uebersicht()
returns table (
  eingeladen integer, versendet integer, unzustellbar integer, eingeloest integer,
  wartet integer, freigegeben integer, abgelehnt integer, zurueckgezogen integer, offene_anfragen integer
) language sql stable as $$
  select
    (select count(*) from public.abgeordnete)::int,
    (select count(*) from public.abgeordnete where einladung_versendet_am is not null)::int,
    (select count(*) from public.abgeordnete where unzustellbar)::int,
    (select count(distinct abgeordnete_id) from public.codes where status = 'eingeloest')::int,
    (select count(*) from public.teilnahmen where status = 'eingereicht')::int,
    (select count(*) from public.teilnahmen where status = 'freigegeben')::int,
    (select count(*) from public.teilnahmen where status = 'abgelehnt')::int,
    (select count(*) from public.teilnahmen where status = 'zurueckgezogen')::int,
    (select count(*) from public.code_anfragen where status = 'offen')::int
$$;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
