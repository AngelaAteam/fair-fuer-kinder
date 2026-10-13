-- Nur prüfen, nicht zählen: Ist dieser Besucher für diese Aktion gerade gesperrt?
-- So zählen bei der Code-Eingabe nur Fehlversuche. Wichtig, weil viele Bundestagsbüros
-- sich vermutlich eine Internet-Adresse teilen.
create function public.rate_limit_gesperrt(p_schluessel text, p_max integer, p_sekunden integer)
returns boolean language sql stable as $$
  select coalesce((
    select anzahl >= p_max from public.rate_limits
    where schluessel = p_schluessel and fenster_start >= now() - make_interval(secs => p_sekunden)
  ), false)
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
