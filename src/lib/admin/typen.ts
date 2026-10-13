export type Person = {
  id: string; name: string; partei: string; wahlkreis: string | null; email: string | null; unzustellbar: boolean
  einladung_versendet_am: string | null; erinnerung_versendet_am: string | null; brief_versendet_am: string | null
  code_status: string | null; code_hinweis: string | null; code_erstellt_am: string | null; teilnahme_status: string | null
}

export const hatTeilgenommen = (p: Person) => ['bestaetigt', 'eingereicht', 'freigegeben'].includes(p.teilnahme_status ?? '')

/** Ohne (zustellbare) Mail, noch kein Brief-Code, noch nicht teilgenommen */
export const brauchtBrief = (p: Person) => (!p.email || p.unzustellbar) && !p.brief_versendet_am && !hatTeilgenommen(p)
