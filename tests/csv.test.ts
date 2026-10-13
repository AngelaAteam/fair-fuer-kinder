import { test } from 'node:test'
import assert from 'node:assert/strict'
import { csvLesen, csvSchreiben } from '../src/lib/csv.ts'

test('CSV aus Excel (Semikolon, BOM, Anführungszeichen, Umlaute)', () => {
  const r = csvLesen('﻿Name;Partei;E-Mail;Wahlkreis\r\n"Müller, Jörg";SPD;joerg.mueller@bundestag.de;Köln I\r\nErika Muster;Grüne;;\r\n')
  assert.deepEqual(r.fehler, [])
  assert.deepEqual(r.zeilen[0], { name: 'Müller, Jörg', partei: 'SPD', email: 'joerg.mueller@bundestag.de', wahlkreis: 'Köln I' })
  assert.equal(r.zeilen[1].email, null, 'ohne Mail erlaubt (für Briefversand)')
})

test('CSV mit Komma, andere Spaltenreihenfolge', () => {
  const r = csvLesen('email,partei,name\na@bundestag.de,CDU,Anna A\n')
  assert.equal(r.zeilen[0].name, 'Anna A')
  assert.equal(r.zeilen[0].email, 'a@bundestag.de')
})

test('Fehlerhafte Zeilen werden gemeldet, nicht stillschweigend übernommen', () => {
  const r = csvLesen('Name;Partei;E-Mail\nA;;a@x.de\nB;SPD;kaputt\nC;SPD;c@x.de\nD;SPD;C@x.de\n')
  assert.deepEqual(r.fehler.map((f) => f.zeile), [2, 3, 5])
  assert.equal(r.zeilen.length, 1)
})

test('Ohne Spalte Name/Partei: klare Meldung', () => {
  assert.match(csvLesen('Vorname;Nachname\nA;B\n').fehler[0].grund, /Name.*Partei/)
})

test('Export entschärft Excel-Formeln', () => {
  const csv = csvSchreiben(['Name'], [['=HYPERLINK("x")']])
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`))
})
