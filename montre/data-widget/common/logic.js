// Logique pure (sans API de la montre) : testable avec Node.

// bornes (optionnel) : FC de début de Z2, Z3, Z4, Z5, ex. [155, 164, 172, 182] (lues dans le plan).
// Sinon les zones sont calculées en % de la FC seuil.
export function zonePour(fc, fcSeuil, zones, bornes) {
  if (!fc || fc <= 0) return null
  const ok = Array.isArray(bornes) && bornes.length === zones.length - 1
  for (let i = 0; i < zones.length - 1; i++) {
    const haut = ok ? bornes[i] : Math.round(zones[i].maxPct * fcSeuil)
    if (fc < haut) return Object.assign({ index: i }, zones[i])
  }
  return Object.assign({ index: zones.length - 1 }, zones[zones.length - 1])
}

// Bornes affichables de chaque zone, ex. "155-162".
export function bornesZones(fcSeuil, zones) {
  let bas = 0
  return zones.map((z) => {
    const haut = z.maxPct === Infinity ? null : Math.round(z.maxPct * fcSeuil) - 1
    const txt = haut === null ? `>=${bas}` : bas === 0 ? `<${haut + 1}` : `${bas}-${haut}`
    bas = haut === null ? bas : haut + 1
    return txt
  })
}

// Machine à états de l'alerte. Appelée à chaque nouvelle mesure de FC.
// Retourne l'action à jouer : 'alerte', 'rappel', 'retour' ou null.
export function creerAlerte({ plafond, delaiS, rappelS, marge }) {
  const etat = { depuis: null, enAlerte: false, derniereVibration: 0, plafond }

  function maj(fc, maintenantMs, actif) {
    if (!actif || !fc || fc <= 0) {
      const etaitEnAlerte = etat.enAlerte
      etat.depuis = null
      etat.enAlerte = false
      return actif && etaitEnAlerte ? 'retour' : null
    }

    if (fc > etat.plafond) {
      if (etat.depuis === null) etat.depuis = maintenantMs
      if (!etat.enAlerte && maintenantMs - etat.depuis >= delaiS * 1000) {
        etat.enAlerte = true
        etat.derniereVibration = maintenantMs
        return 'alerte'
      }
      if (etat.enAlerte && maintenantMs - etat.derniereVibration >= rappelS * 1000) {
        etat.derniereVibration = maintenantMs
        return 'rappel'
      }
      return null
    }

    // Sous le plafond : on attend de repasser sous plafond - marge pour clore l'alerte.
    if (!etat.enAlerte) {
      etat.depuis = null
      return null
    }
    if (fc <= etat.plafond - marge) {
      etat.enAlerte = false
      etat.depuis = null
      return 'retour'
    }
    return null
  }

  function setPlafond(p) {
    if (p > 0 && p !== etat.plafond) {
      etat.plafond = p
      etat.depuis = null
      etat.enAlerte = false
    }
  }

  return { maj, etat, setPlafond }
}

// --- Plan d'entraînement synchronisé ---

// Date du jour au format AAAA-MM-JJ (mois de 1 à 12).
export function dateISO(annee, mois, jour) {
  const d2 = (n) => (n < 10 ? '0' + n : String(n))
  return `${annee}-${d2(mois)}-${d2(jour)}`
}

// Types de séance pour lesquels l'alerte de plafond est active.
const TYPES_FACILES = ['footing', 'longue', 'recup']

// Réglages à appliquer pour la séance du jour.
// plan : { fcSeuil?, plafondFooting?, seances: [{ date, type, titre, plafond?, cible? }] }
export function reglagesDuJour(plan, aujourdhui, defauts) {
  const base = {
    fcSeuil: (plan && plan.fcSeuil) || defauts.fcSeuil,
    plafond: (plan && plan.plafondFooting) || defauts.plafond,
    modeFooting: true,
    titre: null
  }
  if (!plan || !Array.isArray(plan.seances)) return base
  const s = plan.seances.find((x) => x && x.date === aujourdhui)
  if (!s) return base
  const facile = TYPES_FACILES.indexOf(s.type) >= 0
  return {
    fcSeuil: base.fcSeuil,
    plafond: facile && s.plafond ? s.plafond : base.plafond,
    modeFooting: facile,
    titre: s.titre || null
  }
}


// Liste des séances proposées au tap, dans l'ordre :
// séance datée du jour (si elle existe), séances de la semaine, puis Footing et Libre génériques.
export function optionsDuPlan(plan, aujourdhui, defauts) {
  const fcSeuil = (plan && plan.fcSeuil) || defauts.fcSeuil
  const plafondDefaut = (plan && plan.plafondFooting) || defauts.plafond
  const bornes = bornesValides(plan && plan.zones)
  const vers = (s) => {
    const facile = TYPES_FACILES.indexOf(s.type) >= 0
    return {
      titre: s.titre || (facile ? 'FOOTING' : 'SEANCE'),
      modeFooting: facile,
      plafond: facile && s.plafond ? s.plafond : plafondDefaut,
      fcSeuil,
      bornes,
      etapes: Array.isArray(s.etapes) ? aplatirEtapes(s.etapes) : null
    }
  }
  const options = []
  if (plan && Array.isArray(plan.seances)) {
    plan.seances.filter((x) => x && x.date === aujourdhui).forEach((x) => options.push(vers(x)))
  }
  if (plan && Array.isArray(plan.semaine)) {
    plan.semaine.filter((x) => x && x.type).forEach((x) => options.push(vers(x)))
  }
  options.push({ titre: `FOOTING max ${plafondDefaut}`, modeFooting: true, plafond: plafondDefaut, fcSeuil, bornes, etapes: null })
  options.push({ titre: 'LIBRE', modeFooting: false, plafond: plafondDefaut, fcSeuil, bornes, etapes: null })
  return options
}

function bornesValides(z) {
  if (!Array.isArray(z) || z.length !== 4) return null
  for (let i = 0; i < 4; i++) {
    if (typeof z[i] !== 'number' || z[i] <= 0 || (i > 0 && z[i] <= z[i - 1])) return null
  }
  return z
}

// --- Séances guidées ---

// Déplie les répétitions : [{ repeter: 3, etapes: [...] }] -> liste plate d'étapes.
// Chaque étape d'effort reçoit son numéro (rep) et le total (reps).
export function aplatirEtapes(etapes) {
  const plat = []
  etapes.forEach((e) => {
    if (e && e.repeter > 0 && Array.isArray(e.etapes)) {
      for (let r = 1; r <= e.repeter; r++) {
        e.etapes.forEach((x) => {
          // La dernière récup d'une série est inutile : on la saute.
          if (r === e.repeter && !x.effort && x === e.etapes[e.etapes.length - 1]) return
          plat.push(Object.assign({}, x, x.effort ? { rep: r, reps: e.repeter } : {}))
        })
      }
    } else if (e && (e.duree > 0 || e.distance > 0)) {
      plat.push(Object.assign({}, e))
    }
  })
  return plat
}

// "1:15:15" ou "15:15" -> secondes.
export function parseDuree(txt) {
  if (typeof txt === 'number') return txt
  if (!txt) return 0
  const p = String(txt).split(':').map((x) => parseInt(x, 10) || 0)
  return p.reduce((acc, x) => acc * 60 + x, 0)
}

// Suit la progression dans les étapes à partir du temps et de la distance de la séance.
// maj(tempsS, distanceM) -> { index, etape, restant, unite, transition }
// transition : 'effort', 'recup' ou 'fin' quand on vient de changer d'étape, sinon null.
export function creerGuide(etapes) {
  const etat = { index: 0, debutT: 0, debutD: 0, fini: false }

  function maj(t, d) {
    let transition = null
    if (etapes.length === 0) return null
    // Nouvelle séance (temps revenu en arrière) : on repart du début.
    if (t < etat.debutT) {
      etat.index = 0
      etat.debutT = 0
      etat.debutD = 0
      etat.fini = false
    }
    while (!etat.fini) {
      const e = etapes[etat.index]
      const atteint = e.distance > 0 ? d - etat.debutD >= e.distance : t - etat.debutT >= e.duree
      if (!atteint) break
      etat.debutT = e.distance > 0 ? t : etat.debutT + e.duree
      etat.debutD = d
      etat.index++
      if (etat.index >= etapes.length) {
        etat.fini = true
        transition = 'fin'
      } else {
        transition = etapes[etat.index].effort ? 'effort' : 'recup'
      }
    }
    if (etat.fini) return { index: etapes.length, etape: null, restant: 0, unite: 's', transition }
    const e = etapes[etat.index]
    const restant = e.distance > 0 ? Math.max(0, Math.round(e.distance - (d - etat.debutD))) : Math.max(0, e.duree - (t - etat.debutT))
    return { index: etat.index, etape: e, restant, unite: e.distance > 0 ? 'm' : 's', transition }
  }

  return { maj, etat }
}

export function texteEtape(r) {
  if (!r) return ''
  if (!r.etape) return 'TERMINE'
  const e = r.etape
  const nom = e.rep ? `${e.nom} ${e.rep}/${e.reps}` : e.nom
  if (r.unite === 'm') return `${nom} ${r.restant}m`
  const m = Math.floor(r.restant / 60)
  const s = r.restant % 60
  return `${nom} ${m}:${s < 10 ? '0' + s : s}`
}

// --- Bilan de sortie ---

export function creerBilan() {
  const b = { auDessusS: 0, alertes: 0, fcMax: 0, dernier: null }
  // Ajoute une mesure ; les trous de plus de 5 s (écran non affiché) ne sont pas comptés.
  function mesure(fc, maintenantMs, auDessus) {
    if (fc > b.fcMax) b.fcMax = fc
    if (b.dernier !== null && auDessus) {
      const dt = (maintenantMs - b.dernier) / 1000
      if (dt > 0 && dt <= 5) b.auDessusS += dt
    }
    b.dernier = maintenantMs
  }
  function alerte() {
    b.alertes++
  }
  return { mesure, alerte, b }
}

export function texteBilan(b, plafond) {
  const t = Math.round(b.auDessusS)
  const m = Math.floor(t / 60)
  const s = t % 60
  return `>${plafond} ${m}:${s < 10 ? '0' + s : s} x${b.alertes}`
}
