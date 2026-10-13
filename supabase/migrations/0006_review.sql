-- Verbesserungen aus dem Sicherheits-Check (docs/owasp-review.md).

-- F2: Protokoll aller Admin-Aktionen + Original-Satz bleibt immer erhalten
create table public.admin_protokoll (
  id bigint generated always as identity primary key,
  zeit timestamptz not null default now(),
  admin text not null,
  aktion text not null,
  ziel uuid,
  details jsonb
);
alter table public.admin_protokoll enable row level security;
alter table public.teilnahmen add column satz_original text check (char_length(satz_original) <= 280);

create or replace function public.satz_einreichen(p_sitzung_hash text, p_satz text, p_rueckzug_hash text)
returns table (email text, abgeordnete_name text) language plpgsql as $$
begin
  return query
    update public.teilnahmen t
      set satz = p_satz, satz_original = p_satz, status = 'eingereicht', einwilligung_am = now(), eingereicht_am = now(),
          rueckzug_hash = p_rueckzug_hash, sitzung_hash = null, sitzung_ablauf = null
      from public.abgeordnete a
      where a.id = t.abgeordnete_id and t.sitzung_hash = p_sitzung_hash
        and t.status = 'bestaetigt' and t.sitzung_ablauf > now()
      returning t.email, a.name;
end $$;

-- F5: Person vor dem Versand reservieren, damit ein Doppelklick niemanden doppelt anschreibt
alter table public.abgeordnete add column versand_sperre timestamptz;
create function public.versand_reservieren(p_id uuid)
returns boolean language sql as $$
  update public.abgeordnete set versand_sperre = now()
  where id = p_id and (versand_sperre is null or versand_sperre < now() - interval '10 minutes')
  returning true
$$;

-- F7: kürzere Speicherfristen
create or replace function public.aufraeumen()
returns void language sql as $$
  delete from public.teilnahmen where status = 'unbestaetigt' and doi_ablauf < now() - interval '1 day';
  delete from public.code_anfragen where status <> 'offen' and erstellt_am < now() - interval '30 days';
  delete from public.code_anfragen where erstellt_am < now() - interval '60 days';
  -- Die E-Mail-Adresse braucht nach der Eingangsbestätigung niemand mehr (Zurückziehen geht über den Link)
  update public.teilnahmen set email = null where email is not null and eingereicht_am < now() - interval '30 days';
  update public.teilnahmen set sitzung_hash = null, sitzung_ablauf = null where sitzung_ablauf < now();
  delete from public.rate_limits where fenster_start < now() - interval '1 day';
$$;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
