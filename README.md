# plan-course

Plan d'entraînement course à pied de Baptiste, lu par l'app montre **FC Footing** (Amazfit Cheetah, Zepp OS).

- `plan.json` : le plan. L'app Zepp du téléphone le télécharge depuis
  `https://raw.githubusercontent.com/Baptistecaille/plan-course/main/plan.json`
  et la montre applique la séance du jour (mode footing avec alerte au-dessus du plafond, ou mode libre).
- `montre/` : le code de l'app (extension d'entraînement Zepp OS). Installation et tests : [montre/README.md](montre/README.md).

## Format de `plan.json`

```json
{
  "fcSeuil": 182,
  "plafondFooting": 160,
  "seances": [
    { "date": "2026-12-20", "type": "footing", "titre": "Footing 45 min" },
    { "date": "2026-12-22", "type": "seuil", "titre": "Seuil 3x8 min" },
    { "date": "2026-12-24", "type": "longue", "titre": "Longue 1h", "plafond": 163 }
  ]
}
```

Types avec alerte : `footing`, `longue`, `recup`. Tous les autres (`seuil`, `fractionne`, `cotes`...) passent en mode libre. Titres de 16 caractères au maximum.
