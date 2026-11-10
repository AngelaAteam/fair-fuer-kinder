-- Öffentlicher Zähler: nur freigegebene Einträge, nur Anzahl pro Partei — keine Namen, unabhängig vom Ergebnis-Datum
create function public.stimmen_zaehlen()
returns table (partei text, anzahl integer) language sql stable as $$
  select t.partei, count(*)::int from public.teilnahmen t
  where t.status = 'freigegeben'
  group by t.partei
  order by count(*) desc, t.partei
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
