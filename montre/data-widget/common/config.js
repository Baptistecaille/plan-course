// Réglages de Baptiste. Modifie ici puis recompile.

// FC seuil (lactique) estimée par STAS. Les zones en découlent (méthode Friel, % de la FC seuil).
export const FC_SEUIL = 182

// Plafond du footing facile : au-dessus, la montre vibre.
export const PLAFOND_FOOTING = 160

// La FC doit rester au-dessus du plafond pendant ce temps avant la 1re alerte
// (évite de vibrer sur un pic isolé, une côte courte ou une erreur du capteur).
export const DELAI_AVANT_ALERTE_S = 10

// Tant que tu restes au-dessus, la montre revibre à cet intervalle.
export const RAPPEL_ALERTE_S = 30

// Il faut redescendre sous (plafond - marge) pour que l'alerte se termine.
export const MARGE_RETOUR_BPM = 4

// Zones de FC : bornes hautes en % de la FC seuil (Friel, course à pied).
// Avec une FC seuil de 182 : Z1 < 155, Z2 155-163, Z3 164-171, Z4 172-181, Z5 >= 182.
export const ZONES = [
  { nom: 'Z1', label: 'Récup', maxPct: 0.85, couleur: 0x8a8a8a },
  { nom: 'Z2', label: 'Endurance', maxPct: 0.90, couleur: 0x2f9bff },
  { nom: 'Z3', label: 'Tempo', maxPct: 0.945, couleur: 0x3ccf4e },
  { nom: 'Z4', label: 'Seuil -', maxPct: 1.0, couleur: 0xffb300 },
  { nom: 'Z5', label: 'Seuil +', maxPct: Infinity, couleur: 0xff3b30 }
]
