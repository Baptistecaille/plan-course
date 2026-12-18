// Logique pure (sans API de la montre) : testable avec Node.

export function zonePour(fc, fcSeuil, zones) {
  if (!fc || fc <= 0) return null
  for (let i = 0; i < zones.length; i++) {
    if (fc < Math.round(zones[i].maxPct * fcSeuil)) return Object.assign({ index: i }, zones[i])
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
  const vers = (s) => {
    const facile = TYPES_FACILES.indexOf(s.type) >= 0
    return {
      titre: s.titre || (facile ? 'FOOTING' : 'SEANCE'),
      modeFooting: facile,
      plafond: facile && s.plafond ? s.plafond : plafondDefaut,
      fcSeuil
    }
  }
  const options = []
  if (plan && Array.isArray(plan.seances)) {
    plan.seances.filter((x) => x && x.date === aujourdhui).forEach((x) => options.push(vers(x)))
  }
  if (plan && Array.isArray(plan.semaine)) {
    plan.semaine.filter((x) => x && x.type).forEach((x) => options.push(vers(x)))
  }
  options.push({ titre: `FOOTING max ${plafondDefaut}`, modeFooting: true, plafond: plafondDefaut, fcSeuil })
  options.push({ titre: 'LIBRE', modeFooting: false, plafond: plafondDefaut, fcSeuil })
  return options
}
