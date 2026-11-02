export type Person = {
  id: string; name: string; partei: string; fraktion: string | null; email: string | null; unzustellbar: boolean; aktiv: boolean
  einladung_versendet_am: string | null; erinnerung_versendet_am: string | null; teilnahme_status: string | null
}

export const hatTeilgenommen = (p: Person) => ['bestaetigt', 'eingereicht', 'freigegeben'].includes(p.teilnahme_status ?? '')
