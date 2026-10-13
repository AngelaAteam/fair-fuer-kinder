export type Person = {
  id: string; name: string; partei: string; wahlkreis: string | null; email: string | null; unzustellbar: boolean
  einladung_versendet_am: string | null; erinnerung_versendet_am: string | null
  code_status: string | null; code_hinweis: string | null; code_erstellt_am: string | null; teilnahme_status: string | null
}
