-- Datensparsamkeit (DSGVO): nichts länger aufheben als nötig.

-- Zurückgezogen = Satz UND E-Mail-Adresse weg. Übrig bleibt nur, dass es einen Eintrag gab.
create or replace function public.zurueckziehen(p_rueckzug_hash text)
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
    set status = 'zurueckgezogen', satz = null, email = null, zurueckgezogen_am = now()
    where rueckzug_hash = p_rueckzug_hash;
  return 'ok';
end $$;
update public.teilnahmen set email = null, satz = null where status = 'zurueckgezogen';

-- Regelmäßiges Aufräumen. Läuft nebenbei mit (siehe rate_limit) und zusätzlich täglich auf dem Server.
create function public.aufraeumen()
returns void language sql as $$
  -- Nie bestätigte Anmeldungen: E-Mail-Adresse einen Tag nach Ablauf des Links löschen
  delete from public.teilnahmen where status = 'unbestaetigt' and doi_ablauf < now() - interval '1 day';
  -- Abgeschlossene „Code verloren?“-Anfragen nach 30 Tagen löschen
  delete from public.code_anfragen where status <> 'offen' and erstellt_am < now() - interval '30 days';
  -- Abgelaufene Sitzungen leeren
  update public.teilnahmen set sitzung_hash = null, sitzung_ablauf = null where sitzung_ablauf < now();
  -- Zähler gegen zu viele Versuche
  delete from public.rate_limits where fenster_start < now() - interval '1 day';
$$;

create or replace function public.rate_limit(p_schluessel text, p_max integer, p_sekunden integer)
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
  if random() < 0.01 then
    perform public.aufraeumen();
  end if;
  return v_anzahl <= p_max;
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
