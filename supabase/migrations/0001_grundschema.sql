-- Grundschema „Fair für Kinder“.
-- Zugriff nur über den Server (Service-Schlüssel). Browser-Rollen (anon,
-- authenticated) dürfen nichts: RLS an, keine Regeln, Rechte entzogen.

create table public.abgeordnete (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  partei text not null check (char_length(partei) between 1 and 100),
  wahlkreis text,
  email text,
  erstellt_am timestamptz not null default now()
);

-- Codes liegen nur als Fingerabdruck (HMAC-SHA256) vor, nie im Klartext.
create table public.codes (
  id uuid primary key default gen_random_uuid(),
  abgeordnete_id uuid not null references public.abgeordnete on delete cascade,
  code_hash text not null unique,
  status text not null default 'aktiv' check (status in ('aktiv', 'eingeloest', 'widerrufen')),
  erstellt_am timestamptz not null default now(),
  eingeloest_am timestamptz,
  widerrufen_am timestamptz
);
-- Pro Person höchstens ein gültiger Code
create unique index codes_ein_gueltiger_pro_person on public.codes (abgeordnete_id) where status <> 'widerrufen';

-- Ablauf: unbestaetigt (Mail raus) → bestaetigt (Link geklickt, Code eingelöst)
--         → eingereicht (Satz geschrieben) → freigegeben | abgelehnt; jederzeit zurueckgezogen
create table public.teilnahmen (
  id uuid primary key default gen_random_uuid(),
  code_id uuid not null references public.codes on delete cascade,
  abgeordnete_id uuid not null references public.abgeordnete on delete cascade,
  email text,
  status text not null default 'unbestaetigt'
    check (status in ('unbestaetigt', 'bestaetigt', 'eingereicht', 'freigegeben', 'abgelehnt', 'zurueckgezogen')),
  doi_hash text unique,
  doi_ablauf timestamptz,
  sitzung_hash text unique,
  sitzung_ablauf timestamptz,
  rueckzug_hash text unique,
  satz text check (char_length(satz) between 1 and 280),
  einwilligung_am timestamptz,
  erstellt_am timestamptz not null default now(),
  bestaetigt_am timestamptz,
  eingereicht_am timestamptz,
  entschieden_am timestamptz,
  zurueckgezogen_am timestamptz
);
-- Pro Person höchstens ein laufender oder veröffentlichter Eintrag
create unique index teilnahmen_eine_pro_person on public.teilnahmen (abgeordnete_id)
  where status in ('bestaetigt', 'eingereicht', 'freigegeben');

-- „Code verloren?“-Anfragen zur Prüfung im Admin
create table public.code_anfragen (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  partei text not null check (char_length(partei) between 1 and 100),
  email text not null check (char_length(email) between 3 and 254),
  status text not null default 'offen' check (status in ('offen', 'erledigt', 'abgelehnt')),
  erstellt_am timestamptz not null default now()
);

-- Zähler gegen zu viele Versuche. Schlüssel = Aktion + Fingerabdruck der IP (keine IP im Klartext).
create table public.rate_limits (
  schluessel text primary key,
  fenster_start timestamptz not null,
  anzahl integer not null
);

-- Inhalte aus dem Admin (genau eine Zeile)
create table public.einstellungen (
  id integer primary key default 1 check (id = 1),
  petitionstext text not null default '',
  ergebnis_datum date
);
insert into public.einstellungen (petitionstext, ergebnis_datum) values ('', '2026-10-20');

-- ── Funktionen: jeder Schritt läuft am Stück (keine halben Zustände, kein doppeltes Einlösen) ──

create function public.rate_limit(p_schluessel text, p_max integer, p_sekunden integer)
returns boolean language plpgsql as $$
declare
  v_anzahl integer;
begin
  insert into public.rate_limits as r (schluessel, fenster_start, anzahl)
  values (p_schluessel, now(), 1)
  on conflict (schluessel) do update set
    anzahl = case when r.fenster_start < now() - make_interval(secs => p_sekunden) then 1 else r.anzahl + 1 end,
    fenster_start = case when r.fenster_start < now() - make_interval(secs => p_sekunden) then now() else r.fenster_start end
  returning anzahl into v_anzahl;
  -- gelegentlich aufräumen
  if random() < 0.01 then
    delete from public.rate_limits where fenster_start < now() - interval '1 day';
  end if;
  return v_anzahl <= p_max;
end $$;

-- Schritt 2: Code + E-Mail. Liefert nichts, wenn der Code unbekannt, eingelöst oder widerrufen ist.
create function public.code_einreichen(p_code_hash text, p_email text, p_doi_hash text)
returns table (teilnahme_id uuid, abgeordnete_name text) language plpgsql as $$
declare
  c public.codes%rowtype;
begin
  select * into c from public.codes where code_hash = p_code_hash and status = 'aktiv' for update;
  if not found then
    return;
  end if;
  -- Ein erneuter Versuch ersetzt den alten, noch nicht bestätigten
  delete from public.teilnahmen t where t.code_id = c.id and t.status = 'unbestaetigt';
  return query
    insert into public.teilnahmen as t (code_id, abgeordnete_id, email, doi_hash, doi_ablauf)
    values (c.id, c.abgeordnete_id, p_email, p_doi_hash, now() + interval '48 hours')
    returning t.id, (select a.name from public.abgeordnete a where a.id = c.abgeordnete_id);
end $$;

-- Klick auf den Mail-Link. Erst hier wird der Code endgültig eingelöst.
-- Solange der Satz fehlt, meldet der Link erneut an (z. B. nach geschlossenem Browser).
-- Ergebnis: ok | ungueltig | abgelaufen | vergeben | erledigt
create function public.doi_bestaetigen(p_doi_hash text, p_sitzung_hash text)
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
    update public.codes set status = 'eingeloest', eingeloest_am = now() where id = t.code_id and status = 'aktiv';
    if not found then
      return 'vergeben';
    end if;
    update public.teilnahmen set status = 'bestaetigt', bestaetigt_am = now() where id = t.id;
  elsif t.status <> 'bestaetigt' then
    return 'erledigt';
  end if;
  update public.teilnahmen
    set sitzung_hash = p_sitzung_hash, sitzung_ablauf = now() + interval '2 hours'
    where id = t.id;
  return 'ok';
end $$;

create function public.sitzung_laden(p_sitzung_hash text)
returns table (abgeordnete_name text, partei text) language sql stable as $$
  select a.name, a.partei
  from public.teilnahmen t join public.abgeordnete a on a.id = t.abgeordnete_id
  where t.sitzung_hash = p_sitzung_hash and t.status = 'bestaetigt' and t.sitzung_ablauf > now()
$$;

-- Schritt 3: Satz speichern. Name und Partei kommen aus dem Code, nicht aus der Eingabe.
create function public.satz_einreichen(p_sitzung_hash text, p_satz text, p_rueckzug_hash text)
returns table (email text, abgeordnete_name text) language plpgsql as $$
begin
  return query
    update public.teilnahmen t
      set satz = p_satz, status = 'eingereicht', einwilligung_am = now(), eingereicht_am = now(),
          rueckzug_hash = p_rueckzug_hash, sitzung_hash = null, sitzung_ablauf = null
      from public.abgeordnete a
      where a.id = t.abgeordnete_id and t.sitzung_hash = p_sitzung_hash
        and t.status = 'bestaetigt' and t.sitzung_ablauf > now()
      returning t.email, a.name;
end $$;

-- Link „Eintrag zurückziehen“ aus der Bestätigungs-Mail. Ergebnis: ok | schon | ungueltig
create function public.zurueckziehen(p_rueckzug_hash text)
returns text language plpgsql as $$
declare
  v_status text;
begin
  select status into v_status from public.teilnahmen where rueckzug_hash = p_rueckzug_hash for update;
  if not found then
    return 'ungueltig';
  end if;
  if v_status = 'zurueckgezogen' then
    return 'schon';
  end if;
  update public.teilnahmen
    set status = 'zurueckgezogen', satz = null, zurueckgezogen_am = now()
    where rueckzug_hash = p_rueckzug_hash;
  return 'ok';
end $$;

create function public.oeffentliche_stimmen()
returns table (id uuid, name text, partei text, satz text) language sql stable as $$
  select t.id, a.name, a.partei, t.satz
  from public.teilnahmen t join public.abgeordnete a on a.id = t.abgeordnete_id
  where t.status = 'freigegeben'
  order by t.entschieden_am, t.id
$$;

-- ── Rechte ──
alter table public.abgeordnete enable row level security;
alter table public.codes enable row level security;
alter table public.teilnahmen enable row level security;
alter table public.code_anfragen enable row level security;
alter table public.rate_limits enable row level security;
alter table public.einstellungen enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
