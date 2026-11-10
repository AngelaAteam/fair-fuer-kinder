-- Datenschutz-Nachschärfung (10.11.2026)
-- 1. Einwilligungsnachweis: welche Textfassung und wann ein Zitat ergänzt wurde
-- 2. Löschen entfernt auch Zitat-Texte aus dem Admin-Protokoll
-- 3. Zähler gegen Missbrauch nach 2 Stunden löschen (längstes Zeitfenster ist 1 Stunde)

alter table public.teilnahmen add column einwilligung_version text check (char_length(einwilligung_version) <= 40);
alter table public.teilnahmen add column zitat_am timestamptz;
-- Bisherige Einträge haben die erste Fassung bestätigt (Text in src/lib/einwilligung.ts)
update public.teilnahmen set einwilligung_version = 'v1' where einwilligung_am is not null;

-- Die alte Fassung mit 4 Parametern bleibt bis zum Deploy bestehen, damit die laufende Seite nicht ausfällt
-- (wird in 0009 entfernt).
create function public.eintrag_anlegen(p_name text, p_partei text, p_email text, p_zitat_hash text, p_einwilligung_version text)
returns uuid language sql as $$
  insert into public.teilnahmen (name, partei, email, status, eingereicht_am, einwilligung_am, einwilligung_version, zitat_hash, zitat_ablauf)
  values (p_name, p_partei, p_email, 'eingereicht', now(), now(), p_einwilligung_version, p_zitat_hash, now() + interval '1 hour')
  returning id
$$;

create or replace function public.zitat_speichern(p_zitat_hash text, p_satz text)
returns table (id uuid, name text) language plpgsql as $$
#variable_conflict use_column
begin
  return query
    update public.teilnahmen t
      set satz = p_satz, satz_original = p_satz, zitat_am = now(), zitat_hash = null, zitat_ablauf = null, sheet_zitat_offen = true
      where t.zitat_hash = p_zitat_hash and t.zitat_ablauf > now() and t.satz is null and t.status = 'eingereicht'
      returning t.id, t.name;
end $$;

-- Zurück bleiben nur ID, Status und Zeitpunkte (Einwilligung, Zitat, Löschung) — ohne Personenbezug
create or replace function public.eintrag_loeschen(p_id uuid)
returns boolean language plpgsql as $$
begin
  update public.teilnahmen
    set status = 'geloescht', name = null, partei = null, email = null, satz = null, satz_original = null,
        zitat_hash = null, zitat_ablauf = null, zurueckgezogen_am = now(), sheet_loeschen_offen = im_sheet, sheet_zitat_offen = false
    where id = p_id and status <> 'geloescht';
  if not found then
    return false;
  end if;
  update public.admin_protokoll set details = null where ziel = p_id and details is not null;
  return true;
end $$;

create or replace function public.aufraeumen()
returns void language sql as $$
  update public.teilnahmen set zitat_hash = null, zitat_ablauf = null where zitat_ablauf < now();
  delete from public.rate_limits where fenster_start < now() - interval '2 hours';
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
