import { test } from 'node:test'
import assert from 'node:assert/strict'
import { zonePour, bornesZones, creerAlerte } from '../data-widget/common/logic.js'
import { ZONES, FC_SEUIL } from '../data-widget/common/config.js'

test('bornes des zones pour une FC seuil de 182', () => {
  assert.deepEqual(bornesZones(FC_SEUIL, ZONES), ['<155', '155-163', '164-171', '172-181', '>=182'])
})

test('zone selon la FC', () => {
  assert.equal(zonePour(0, FC_SEUIL, ZONES), null)
  assert.equal(zonePour(150, FC_SEUIL, ZONES).nom, 'Z1')
  assert.equal(zonePour(158, FC_SEUIL, ZONES).nom, 'Z2')
  assert.equal(zonePour(168, FC_SEUIL, ZONES).nom, 'Z3')
  assert.equal(zonePour(181, FC_SEUIL, ZONES).nom, 'Z4')
  assert.equal(zonePour(182, FC_SEUIL, ZONES).nom, 'Z5')
  assert.equal(zonePour(205, FC_SEUIL, ZONES).nom, 'Z5')
})

const cfg = { plafond: 160, delaiS: 10, rappelS: 30, marge: 4 }

test("pas d'alerte sur un pic de moins de 10 s", () => {
  const a = creerAlerte(cfg)
  assert.equal(a.maj(165, 0, true), null)
  assert.equal(a.maj(166, 5000, true), null)
  assert.equal(a.maj(158, 8000, true), null)
  assert.equal(a.maj(165, 12000, true), null)
})

test('alerte après 10 s au-dessus, rappel toutes les 30 s, retour sous 156', () => {
  const a = creerAlerte(cfg)
  assert.equal(a.maj(162, 0, true), null)
  assert.equal(a.maj(163, 10000, true), 'alerte')
  assert.equal(a.maj(164, 20000, true), null)
  assert.equal(a.maj(164, 40000, true), 'rappel')
  assert.equal(a.maj(158, 45000, true), null) // sous 160 mais pas encore sous 156
  assert.equal(a.maj(156, 47000, true), 'retour')
  assert.equal(a.maj(155, 48000, true), null)
})

test('mode libre : jamais de vibration', () => {
  const a = creerAlerte(cfg)
  for (let t = 0; t < 120000; t += 1000) assert.equal(a.maj(185, t, false), null)
})

import { reglagesDuJour, dateISO } from '../data-widget/common/logic.js'

const defauts = { fcSeuil: 182, plafond: 160 }
const plan = {
  fcSeuil: 182,
  plafondFooting: 160,
  seances: [
    { date: '2026-12-20', type: 'footing', titre: 'Footing 45 min' },
    { date: '2026-12-22', type: 'seuil', titre: 'Seuil 3x8 min' },
    { date: '2026-12-24', type: 'longue', titre: 'Longue 1h10', plafond: 163 }
  ]
}

test('date du jour', () => {
  assert.equal(dateISO(2026, 1, 5), '2026-01-05')
})

test('séance facile : mode footing avec le plafond du plan', () => {
  assert.deepEqual(reglagesDuJour(plan, '2026-12-20', defauts), { fcSeuil: 182, plafond: 160, modeFooting: true, titre: 'Footing 45 min' })
  assert.equal(reglagesDuJour(plan, '2026-12-24', defauts).plafond, 163)
})

test('séance de qualité : mode libre', () => {
  const r = reglagesDuJour(plan, '2026-12-22', defauts)
  assert.equal(r.modeFooting, false)
  assert.equal(r.titre, 'Seuil 3x8 min')
})

test('pas de séance ou pas de plan : réglages par défaut', () => {
  assert.deepEqual(reglagesDuJour(plan, '2026-12-21', defauts), { fcSeuil: 182, plafond: 160, modeFooting: true, titre: null })
  assert.deepEqual(reglagesDuJour(null, '2026-12-21', defauts), { fcSeuil: 182, plafond: 160, modeFooting: true, titre: null })
})

test('alerte : changement de plafond', () => {
  const a = creerAlerte({ plafond: 160, delaiS: 10, rappelS: 30, marge: 4 })
  a.setPlafond(165)
  assert.equal(a.maj(163, 0, true), null)
  assert.equal(a.maj(163, 20000, true), null)
  assert.equal(a.maj(166, 21000, true), null)
  assert.equal(a.maj(166, 31000, true), 'alerte')
})

import { optionsDuPlan } from '../data-widget/common/logic.js'

test('options au tap : séance du jour, semaine, puis footing et libre', () => {
  const p = {
    fcSeuil: 182,
    plafondFooting: 160,
    seances: [{ date: '2026-12-20', type: 'seuil', titre: 'Seuil 3x8 min' }],
    semaine: [
      { type: 'footing', titre: "Footing 45'" },
      { type: 'longue', titre: 'Longue 1h', plafond: 165 },
      { type: 'fractionne', titre: '8x400m' }
    ]
  }
  const o = optionsDuPlan(p, '2026-12-20', defauts)
  assert.deepEqual(o.map((x) => x.titre), ['Seuil 3x8 min', "Footing 45'", 'Longue 1h', '8x400m', 'FOOTING max 160', 'LIBRE'])
  assert.equal(o[0].modeFooting, false)
  assert.equal(o[2].plafond, 165)
  assert.deepEqual(optionsDuPlan(p, '2026-12-21', defauts).length, 5)
  assert.deepEqual(optionsDuPlan(null, '2026-12-21', defauts).map((x) => x.titre), ['FOOTING max 160', 'LIBRE'])
})

import { aplatirEtapes, creerGuide, texteEtape, parseDuree, creerBilan, texteBilan } from '../data-widget/common/logic.js'

test('zones lues dans le plan', () => {
  const b = [150, 160, 170, 180]
  assert.equal(zonePour(149, 182, ZONES, b).nom, 'Z1')
  assert.equal(zonePour(150, 182, ZONES, b).nom, 'Z2')
  assert.equal(zonePour(179, 182, ZONES, b).nom, 'Z4')
  assert.equal(zonePour(180, 182, ZONES, b).nom, 'Z5')
  const o = optionsDuPlan({ zones: b }, '2026-12-21', defauts)
  assert.deepEqual(o[0].bornes, b)
  assert.equal(optionsDuPlan({ zones: [1, 2] }, '2026-12-21', defauts)[0].bornes, null)
})

const seuil = [
  { nom: 'Echauff.', duree: 900 },
  { repeter: 3, etapes: [{ nom: 'Seuil', duree: 480, effort: true }, { nom: 'Recup', duree: 120 }] },
  { nom: 'Retour', duree: 600 }
]

test('déplier les répétitions sans la dernière récup', () => {
  const p = aplatirEtapes(seuil)
  assert.deepEqual(p.map((e) => e.nom), ['Echauff.', 'Seuil', 'Recup', 'Seuil', 'Recup', 'Seuil', 'Retour'])
  assert.equal(p[5].rep, 3)
})

test('guide au temps : transitions et texte', () => {
  const g = creerGuide(aplatirEtapes(seuil))
  assert.equal(texteEtape(g.maj(0, 0)), 'Echauff. 15:00')
  assert.equal(g.maj(899, 0).transition, null)
  const r = g.maj(900, 0)
  assert.equal(r.transition, 'effort')
  assert.equal(texteEtape(r), 'Seuil 1/3 8:00')
  assert.equal(g.maj(1380, 0).transition, 'recup')
  // rattrapage après une longue absence de l'écran
  const r2 = g.maj(900 + 3 * 480 + 2 * 120 + 10, 0)
  assert.equal(r2.etape.nom, 'Retour')
  assert.equal(r2.transition, 'recup')
  assert.equal(g.maj(9999, 0).transition, 'fin')
  assert.equal(texteEtape(g.maj(10000, 0)), 'TERMINE')
})

test('guide à la distance (400 m)', () => {
  const g = creerGuide(aplatirEtapes([{ nom: 'Echauff.', duree: 600 }, { repeter: 2, etapes: [{ nom: '400m', distance: 400, effort: true }, { nom: 'Recup', duree: 90 }] }]))
  g.maj(600, 2000)
  assert.equal(texteEtape(g.maj(650, 2150)), '400m 1/2 250m')
  const r = g.maj(700, 2400)
  assert.equal(r.transition, 'recup')
  assert.equal(texteEtape(g.maj(760, 2450)), 'Recup 0:30')
  assert.equal(g.maj(790, 2500).transition, 'effort')
  assert.equal(g.maj(900, 2900).transition, 'fin')
})

test('durée texte -> secondes', () => {
  assert.equal(parseDuree('1:15:15'), 4515)
  assert.equal(parseDuree('08:05'), 485)
  assert.equal(parseDuree(''), 0)
})

test('bilan : temps au-dessus et alertes', () => {
  const b = creerBilan()
  b.mesure(150, 0, false)
  b.mesure(165, 1000, true)
  b.mesure(166, 2000, true)
  b.mesure(166, 60000, true) // trou de 58 s : non compté
  b.alerte()
  assert.equal(b.b.auDessusS, 2)
  assert.equal(b.b.fcMax, 166)
  assert.equal(texteBilan(b.b, 160), '>160 0:02 x1')
})
