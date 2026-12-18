import {
  createWidget,
  widget,
  prop,
  align,
  text_style,
  event,
  sport_data,
  edit_widget_group_type
} from '@zos/ui'
import { px } from '@zos/utils'
import { HeartRate, Vibrator, Time, VIBRATOR_SCENE_STRONG_REMINDER, VIBRATOR_SCENE_SHORT_LIGHT } from '@zos/sensor'
import { BasePage } from '@zeppos/zml/base-page'
import { localStorage } from '@zos/storage'
import { getSportData } from '@zos/app-access'

import {
  FC_SEUIL,
  PLAFOND_FOOTING,
  DELAI_AVANT_ALERTE_S,
  RAPPEL_ALERTE_S,
  MARGE_RETOUR_BPM,
  ZONES
} from './config'
import {
  zonePour,
  creerAlerte,
  optionsDuPlan,
  dateISO,
  creerGuide,
  texteEtape,
  parseDuree,
  creerBilan,
  texteBilan
} from './logic'

const CLE_MODE = 'modeFooting'
const CLE_PLAN = 'plan'
const CLE_BILAN = 'bilan'
const ROUGE = 0xff3b30
const GRIS = 0x555555

let heartRate = null
let vibrator = null

// Motifs : [type, durée ms] répétés. alerte = 3 fortes, rappel = 2 fortes,
// effort (début d'un intervalle) = 3 fortes, recup = 2 légères, fin = 4 fortes, retour = 1 légère.
const MOTIFS = {
  alerte: ['STRONG_SHORT', 3],
  rappel: ['STRONG_SHORT', 2],
  effort: ['STRONG_SHORT', 3],
  recup: ['GENTLE_SHORT', 2],
  fin: ['STRONG_SHORT', 4],
  retour: ['GENTLE_SHORT', 1]
}

function vibrer(action) {
  try {
    if (!vibrator) vibrator = new Vibrator()
    const t = vibrator.getType ? vibrator.getType() : null
    const [type, n] = MOTIFS[action] || MOTIFS.retour
    if (t) {
      const motif = []
      for (let i = 0; i < n; i++) {
        motif.push({ type: t[type], duration: type === 'STRONG_SHORT' ? 350 : 200 })
        motif.push({ type: t.PAUSE, duration: 200 })
      }
      vibrator.start(motif)
    } else {
      vibrator.setMode(type === 'GENTLE_SHORT' ? VIBRATOR_SCENE_SHORT_LIGHT : VIBRATOR_SCENE_STRONG_REMINDER)
      vibrator.start()
    }
  } catch (e) {
    console.log('vibration impossible : ' + e)
  }
}

// État du module : le widget n'utilise que les hooks de cycle de vie standard.
const etat = {
  modeFooting: true,
  fc: 0,
  alerte: creerAlerte({
    plafond: PLAFOND_FOOTING,
    delaiS: DELAI_AVANT_ALERTE_S,
    rappelS: RAPPEL_ALERTE_S,
    marge: MARGE_RETOUR_BPM
  }),
  w: {},
  onFc: null,
  // Réglages venus du plan (ou de config.js si pas de plan).
  fcSeuil: FC_SEUIL,
  plafond: PLAFOND_FOOTING,
  titre: 'FOOTING max ' + PLAFOND_FOOTING,
  jour: null,
  options: [],
  index: 0,
  bornes: null,
  // Séance guidée : suivi des étapes à partir du temps et de la distance de l'entraînement.
  guide: null,
  texteGuide: null,
  tick: null,
  // Bilan de la sortie (temps au-dessus du plafond, alertes, FC max).
  bilan: creerBilan(),
  afficheBilan: false,
  derniereSauvegarde: 0
}

function aujourdhui() {
  const t = new Time()
  return dateISO(t.getFullYear(), t.getMonth(), t.getDate())
}

function lirePlanEnCache() {
  try {
    const brut = localStorage.getItem(CLE_PLAN, '')
    return brut ? JSON.parse(brut) : null
  } catch (e) {
    return null
  }
}

// Construit la liste des séances proposées et applique celle choisie.
// Par défaut : la séance datée du jour si le plan en a une, sinon la 1re de la semaine.
// Le choix fait au tap est retenu pour la journée.
function appliquerPlan(plan) {
  const jour = aujourdhui()
  etat.options = optionsDuPlan(plan, jour, { fcSeuil: FC_SEUIL, plafond: PLAFOND_FOOTING })
  etat.jour = jour
  const choix = lireChoix(jour)
  choisir(choix !== null && choix < etat.options.length ? choix : 0, false)
}

// Index choisi à la main pour une date donnée, ou null.
function lireChoix(jour) {
  try {
    const v = localStorage.getItem(CLE_MODE, '')
    if (!v) return null
    const [date, index] = String(v).split('|')
    const n = parseInt(index, 10)
    return date === jour && n >= 0 ? n : null
  } catch (e) {
    return null
  }
}

function choisir(index, memoriser) {
  const o = etat.options[index]
  etat.index = index
  etat.titre = o.titre
  etat.modeFooting = o.modeFooting
  etat.plafond = o.plafond
  etat.fcSeuil = o.fcSeuil
  etat.bornes = o.bornes
  etat.guide = o.etapes && o.etapes.length ? creerGuide(o.etapes) : null
  etat.texteGuide = null
  etat.guideNeuf = true
  etat.alerte.setPlafond(o.plafond)
  // Changer de séance remet l'alerte à zéro (sans vibration de retour).
  etat.alerte.maj(0, Date.now(), false)
  if (memoriser) {
    try {
      localStorage.setItem(CLE_MODE, etat.jour + '|' + index)
    } catch (e) {}
  }
  if (etat.w.mode) {
    afficherMode()
    afficher()
  }
}

function construireEcran() {
  const w = etat.w

  // Anneau extérieur, coloré selon la zone.
  w.anneau = createWidget(widget.ARC, {
    x: px(6),
    y: px(6),
    w: px(468),
    h: px(468),
    start_angle: 0,
    end_angle: 360,
    line_width: px(14),
    color: GRIS
  })

  // Mode (touche pour basculer) : FOOTING max 160 ou LIBRE.
  w.mode = createWidget(widget.TEXT, {
    x: px(110),
    y: px(50),
    w: px(260),
    h: px(46),
    text_size: px(26),
    color: 0xffffff,
    align_h: align.CENTER_H,
    align_v: align.CENTER_V,
    text_style: text_style.NONE,
    text: ''
  })
  w.mode.addEventListener(event.CLICK_UP, basculerMode)

  // FC instantanée (capteur optique), colorée selon la zone.
  w.fc = createWidget(widget.TEXT, {
    x: px(60),
    y: px(92),
    w: px(360),
    h: px(150),
    text_size: px(130),
    color: 0xffffff,
    align_h: align.CENTER_H,
    align_v: align.CENTER_V,
    text_style: text_style.NONE,
    text: '--'
  })

  // Pastille de zone (ou d'alerte).
  w.pastille = createWidget(widget.FILL_RECT, PASTILLE(GRIS))
  w.zone = createWidget(widget.TEXT, {
    x: px(100),
    y: px(248),
    w: px(280),
    h: px(60),
    text_size: px(32),
    color: 0x000000,
    align_h: align.CENTER_H,
    align_v: align.CENTER_V,
    text_style: text_style.NONE,
    text: 'Zone --'
  })
  // Tap sur la pastille : affiche le bilan à la place de la zone (et inversement).
  w.zone.addEventListener(event.CLICK_UP, basculerBilan)

  // Allure instantanée, fournie par l'app Entraînement de la montre.
  createWidget(widget.SPORT_DATA, {
    edit_id: 1,
    x: px(90),
    y: px(322),
    w: px(300),
    h: px(120),
    category: edit_widget_group_type.SPORTS,
    default_type: sport_data.PACE,
    line_color: 0x000000,
    text_size: px(76),
    text_color: 0xffffff,
    text_x: 0,
    text_y: 0,
    text_w: px(300),
    text_h: px(84),
    sub_text_visible: true,
    sub_text_size: px(24),
    sub_text_color: 0x999999,
    sub_text_x: 0,
    sub_text_y: px(84),
    sub_text_w: px(300),
    sub_text_h: px(30)
  })
}

function PASTILLE(couleur) {
  return { x: px(100), y: px(248), w: px(280), h: px(60), radius: px(30), color: couleur }
}

function demarrerCapteur() {
  try {
    if (!heartRate) heartRate = new HeartRate()
    if (!etat.onFc) {
      etat.onFc = () => nouvelleMesure(heartRate.getCurrent())
      heartRate.onCurrentChange(etat.onFc)
    }
    const derniere = heartRate.getLast()
    if (derniere > 0) nouvelleMesure(derniere)
  } catch (e) {
    console.log('capteur FC indisponible : ' + e)
  }
}

function arreterCapteur() {
  try {
    if (heartRate && etat.onFc) heartRate.offCurrentChange(etat.onFc)
  } catch (e) {}
  etat.onFc = null
}

function nouvelleMesure(fc) {
  etat.fc = fc
  const maintenant = Date.now()
  const action = etat.alerte.maj(fc, maintenant, etat.modeFooting)
  etat.bilan.mesure(fc, maintenant, etat.modeFooting && fc > etat.plafond)
  if (action === 'alerte') etat.bilan.alerte()
  if (action) vibrer(action)
  sauverBilan(maintenant)
  afficher()
}

// Le dernier bilan reste en mémoire sur la montre (consultable à la prochaine sortie).
function sauverBilan(maintenant) {
  if (maintenant - etat.derniereSauvegarde < 15000) return
  etat.derniereSauvegarde = maintenant
  try {
    const b = etat.bilan.b
    localStorage.setItem(
      CLE_BILAN,
      JSON.stringify({ jour: etat.jour, seance: etat.titre, auDessusS: Math.round(b.auDessusS), alertes: b.alertes, fcMax: b.fcMax })
    )
  } catch (e) {}
}

function basculerBilan() {
  etat.afficheBilan = !etat.afficheBilan
  afficher()
}

// Toutes les secondes : lit le temps et la distance de l'entraînement et avance dans les étapes.
function tickGuide() {
  if (!etat.guide) return
  try {
    getSportData({ type: 'duration' }, (r1) => {
      if (!r1 || r1.code !== 0) return
      const t = parseDuree(JSON.parse(r1.data)[0].duration)
      getSportData({ type: 'distance' }, (r2) => {
        let dM = 0
        if (r2 && r2.code === 0) dM = Math.round((parseFloat(JSON.parse(r2.data)[0].distance) || 0) * 1000)
        if (!etat.guide) return
        const r = etat.guide.maj(t, dM)
        if (!r) return
        // Pas de vibration au tout premier calcul (choix de séance ou plan rechargé en cours de route).
        if (r.transition && !etat.guideNeuf) vibrer(r.transition)
        etat.guideNeuf = false
        // Avant le départ (chrono à 0), on garde le titre de la séance.
        etat.texteGuide = t > 0 ? texteEtape(r) : null
        afficherMode()
      })
    })
  } catch (e) {
    console.log('données de séance indisponibles : ' + e)
  }
}

function demarrerTick() {
  if (etat.tick === null) etat.tick = setInterval(tickGuide, 1000)
}

function arreterTick() {
  if (etat.tick !== null) clearInterval(etat.tick)
  etat.tick = null
}

// Tap en haut de l'écran ou sur la pastille : séance suivante.
function basculerMode() {
  choisir((etat.index + 1) % etat.options.length, true)
  vibrer('retour')
}

function afficherMode() {
  etat.w.mode.setProperty(prop.MORE, {
    text: etat.texteGuide || etat.titre,
    color: etat.modeFooting ? 0x2f9bff : 0x999999
  })
}

function afficher() {
  const w = etat.w
  if (!w.fc) return
  const fc = etat.fc
  const z = zonePour(fc, etat.fcSeuil, ZONES, etat.bornes)
  const enAlerte = etat.modeFooting && etat.alerte.etat.enAlerte
  const couleur = enAlerte ? ROUGE : z ? z.couleur : GRIS
  const bilan = etat.afficheBilan && !enAlerte

  w.fc.setProperty(prop.MORE, { text: fc > 0 ? String(fc) : '--', color: z ? z.couleur : 0xffffff })
  w.anneau.setProperty(prop.MORE, { color: couleur })
  w.pastille.setProperty(prop.MORE, PASTILLE(bilan ? 0x333333 : couleur))
  w.zone.setProperty(prop.MORE, {
    text: enAlerte ? 'RALENTIS' : bilan ? texteBilan(etat.bilan.b, etat.plafond) : z ? `${z.nom} ${z.label}` : 'Zone --',
    color: enAlerte || bilan ? 0xffffff : 0x000000
  })
}

DataWidget(
  BasePage({
    onInit() {
      appliquerPlan(lirePlanEnCache())
    },

    build() {
      construireEcran()
      afficherMode()
      demarrerCapteur()
      demarrerTick()
      this.synchroniserPlan()
    },

    onResume() {
      // Les callbacks sont suspendus quand l'extension n'est pas à l'écran : on relance et on rafraîchit.
      if (etat.jour !== aujourdhui()) appliquerPlan(lirePlanEnCache())
      demarrerCapteur()
      demarrerTick()
      tickGuide()
    },

    onPause() {},

    onDestroy() {
      arreterCapteur()
      arreterTick()
      etat.derniereSauvegarde = 0
      sauverBilan(Date.now())
      try {
        if (vibrator) vibrator.stop()
      } catch (e) {}
      etat.w = {}
    },

    // Demande le plan au téléphone (qui le télécharge). Sans téléphone : on garde le cache.
    synchroniserPlan() {
      this.request({ method: 'plan.get' })
        .then((res) => {
          const plan = res && res.plan
          if (!plan || !Array.isArray(plan.seances)) return
          try {
            localStorage.setItem(CLE_PLAN, JSON.stringify(plan))
          } catch (e) {}
          appliquerPlan(plan)
        })
        .catch((e) => console.log('plan non synchronisé : ' + e))
    }
  })
)
