-- Merkt sich, wer schon einen Brief-Code bekommen hat. Sonst würde jeder weitere
-- Brief-Export neue Codes erzeugen und Briefe ungültig machen, die schon in der Post sind.
alter table public.abgeordnete add column brief_versendet_am timestamptz;

drop function public.admin_personen();
create function public.admin_personen()
returns table (
  id uuid, name text, partei text, wahlkreis text, email text, unzustellbar boolean,
  einladung_versendet_am timestamptz, erinnerung_versendet_am timestamptz, brief_versendet_am timestamptz,
  code_status text, code_hinweis text, code_erstellt_am timestamptz, teilnahme_status text
) language sql stable as $$
  select a.id, a.name, a.partei, a.wahlkreis, a.email, a.unzustellbar,
         a.einladung_versendet_am, a.erinnerung_versendet_am, a.brief_versendet_am,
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

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
