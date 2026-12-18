# FC Footing : extension d'entraînement Zepp OS pour Amazfit Cheetah

Un écran de plus dans l'app **Entraînement** de ta montre, pendant la course :

- ta **FC** en gros, colorée selon ta zone ;
- ta **zone** (Z1 à Z5, calculée sur ta FC seuil de 182) dans une pastille, et un anneau autour de l'écran de la même couleur ;
- ton **allure** instantanée (fournie par la montre) ;
- en mode **FOOTING max 160** : si la FC reste au-dessus de 160 pendant 10 s, **3 vibrations fortes**, la pastille passe au rouge avec « RALENTIS », rappel (2 vibrations) toutes les 30 s tant que tu restes au-dessus, puis **une vibration légère** quand tu redescends à 156 ou moins ;
- **touche le haut de l'écran** pour passer en mode **LIBRE** (pas d'alerte, pour les séances de seuil, les fractionnés et les Défis de la boucle). Le choix est mémorisé.

## Ta montre

Le lien Amazon (ASIN B0C5DM75V1) correspond à l'**Amazfit Cheetah Round 47 mm** : écran rond 454 × 454, **Zepp OS 3.5, API_LEVEL 3.6** (liste officielle : https://docs.zepp.com/docs/reference/related-resources/device-list/). Elle fait partie des montres qui acceptent les **Workout Extensions** (Cheetah, Cheetah Pro, Cheetah Square, T-Rex Ultra, T-Rex 3, Falcon).

## Pourquoi une « extension d'entraînement » et pas une mini-app classique

Une mini-app classique tourne seule : elle ne lance pas l'enregistrement natif de la course, donc pas de séance dans Zepp, pas de synchro Strava, pas de GPS bi-bande géré par la montre. Une **Workout Extension** (Zepp OS 3.5+) est un écran ajouté **dans** l'app Entraînement native : la course est enregistrée normalement et tu ajoutes simplement cet écran à ta liste de pages.

**Limite à connaître** : la doc Zepp indique que quand l'extension n'est pas l'écran affiché, ses callbacks et minuteurs sont suspendus. **L'alerte vibration ne marche donc que quand cet écran est affiché.** Garde-le comme écran principal pendant tes footings. Si tu veux une alerte qui marche quel que soit l'écran, active aussi l'alerte native de la montre (voir plus bas).

## Séances guidées et bilan (v1.3)

- **Séance guidée** : si la séance choisie a des `etapes` dans le plan (Seuil 3x8', 8x400m), le haut de l'écran affiche l'étape en cours et ce qu'il reste, par exemple « Seuil 2/3 5:12 » ou « 400m 3/8 210m ». La montre vibre à chaque changement : **3 fortes** au début d'un intervalle, **2 légères** au début d'une récup, **4 fortes** à la fin. Le suivi se cale sur le chrono et la distance de l'entraînement (donc les pauses sont respectées).
- **Bilan** : touche la **pastille de zone** pour afficher le bilan de la sortie à la place : temps passé au-dessus du plafond et nombre d'alertes, par exemple « >160 3:12 x2 ». Touche encore pour revenir à la zone. Le dernier bilan est gardé en mémoire sur la montre.
- **Zones du plan** : si le plan a `zones`, elles remplacent le calcul en % de la FC seuil.

Limite : comme pour l'alerte, le décompte du bilan et les vibrations des étapes ne tournent que quand l'écran FC Footing est affiché. Si tu changes d'écran, l'étape se recale dès que tu reviens, mais les vibrations manquées ne sont pas rejouées.

## Zones utilisées (FC seuil 182, % de la FC seuil, méthode Friel)

| Zone | FC | Couleur |
|---|---|---|
| Z1 Récup | < 155 | gris |
| Z2 Endurance | 155-163 | bleu |
| Z3 Tempo | 164-171 | vert |
| Z4 Seuil - | 172-181 | orange |
| Z5 Seuil + | ≥ 182 | rouge |

Le plafond footing (160) est dans le haut de Z1 / bas de Z2, ce qui colle avec ton footing réel (FC 153-157). Tout se règle dans `data-widget/common/config.js` (FC seuil, plafond, délai avant alerte, intervalle de rappel, couleurs).

## Plan synchronisé (v1.1)

À chaque ouverture de l'écran pendant une course, l'app demande le plan à ton téléphone. L'app Zepp télécharge alors un petit fichier JSON en ligne (adresse dans `app-side/config.js`, variable `PLAN_URL`). La montre applique ensuite la séance du jour :

- **footing, longue, récup** : mode FOOTING, avec le plafond prévu (160 par défaut, ou le `plafond` de la séance) ;
- **seuil, fractionné, côtes, etc.** : mode LIBRE, sans alerte ;
- le **titre de la séance** s'affiche en haut de l'écran, par exemple « Seuil 3x8 min » ;
- **avant de partir, touche le haut de l'écran pour faire défiler les séances** : séance datée du jour, séances de la semaine (`semaine` dans le plan), puis FOOTING max 160 et LIBRE ;
- **pas de séance prévue ce jour-là** : FOOTING max 160 par défaut.

Le plan est gardé en mémoire sur la montre : sans téléphone à proximité, elle utilise la dernière version reçue. La séance choisie au tap est retenue jusqu'à la fin de la journée.

Le format du fichier est dans `plan.exemple.json` :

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

Garde les titres courts, 16 caractères au maximum, pour qu'ils tiennent sur l'écran rond.

`npm install` est nécessaire, parce que cette version utilise la bibliothèque officielle `@zeppos/zml` pour la communication montre ↔ téléphone.

## Fichiers

```
app.json                       configuration (extension « workout », API 3.6, permissions FC + stockage)
app.js                         point d'entrée
app-side/index.js              service du téléphone : télécharge le plan
app-side/config.js             PLAN_URL, l'adresse du plan
plan.exemple.json              exemple de plan
data-widget/common/index.js    l'écran : affichage, capteur FC, vibrations, changement de mode
data-widget/common/logic.js    calcul de zone + logique d'alerte (sans API montre, testable)
data-widget/common/config.js   tes réglages
assets/common.r/icon.png       icône
tests/logic.test.mjs           tests de la logique (node --test)
```

## Installer et tester

### 1. Prérequis (une fois)

1. Installe **Node.js** (version LTS) : https://nodejs.org
2. Installe l'outil de dev Zepp : `npm i -g @zeppos/zeus-cli`
3. Installe le **simulateur Zepp OS** (page « Simulator » de la doc : https://docs.zepp.com/docs/guides/tools/simulator/).
4. Crée un compte développeur sur https://console.zepp.com (le même compte que ton app Zepp), puis dans un terminal : `zeus login`.

### 2. Vérifier la logique (optionnel, 2 secondes)

```bash
cd zepp-fc-footing
npm test
```
Les 5 tests doivent passer (zones, pas d'alerte sur un pic court, alerte après 10 s, rappel, retour, mode libre muet).

### 3. Dans le simulateur

1. Lance le simulateur, télécharge le modèle **Cheetah (Round)** via le bouton « Device Simulator » en haut, puis démarre-le.
2. Dans le dossier du projet : `npm install` puis `zeus dev`, choisis **Cheetah (Round)** si on te le demande.
3. L'écran apparaît dans le simulateur. Comme le dit la doc Zepp, une extension n'apparaît pas dans la liste des apps du simulateur : elle s'affiche directement en aperçu.
4. Dans l'onglet **Sensors** du simulateur, fais varier la **fréquence cardiaque** : passe à 165 pendant plus de 10 s, tu dois voir la pastille « RALENTIS » et l'anneau rouge (la vibration est simulée), puis redescends sous 156. L'allure reste vide ou fictive dans le simulateur : c'est normal.
5. Clique en haut de l'écran pour passer en **LIBRE** et vérifie qu'il n'y a plus d'alerte.

### 4. Sur la montre (mode développeur)

1. Dans l'app **Zepp** sur ton téléphone : **Profil → Paramètres → À propos**, touche **7 fois le logo Zepp**. Un menu **Mode développeur** apparaît dans Profil → Paramètres.
2. Sur l'ordinateur, dans le dossier du projet : `zeus preview`, choisis **Cheetah (Round)**. Un QR code s'affiche.
3. Dans l'app Zepp : **Mode développeur → Scanner**, scanne le QR code. L'extension est envoyée à la montre.
4. Sur la montre : ouvre **Entraînement → Course à pied**, va dans les **réglages de la course** (avant de lancer) puis la partie **pages de données / extensions** et ajoute **FC Footing**. L'intitulé exact du menu peut varier selon la version du firmware.
5. Accepte l'accès à la fréquence cardiaque si la montre le demande.
6. Teste d'abord à la maison en lançant une course « intérieur » : la FC doit s'afficher et changer de couleur. Puis fais un vrai footing en gardant cet écran affiché.

## Ce que j'ai pu vérifier, et ce qui reste à valider sur ta montre

- Vérifié : la logique (tests Node), la syntaxe et les imports (compilation esbuild + vérification des types Zepp OS), la structure du projet calquée sur l'exemple officiel Zepp « running-pace-master » (`workout-extensions/3.5`).
- Pas pu vérifier ici : `zeus build` a besoin des serveurs Zepp pour récupérer la liste des montres, bloqués depuis mon environnement. La **première compilation chez toi** sera donc le vrai test : si `zeus dev` affiche une erreur, copie-la-moi.
- À valider sur la montre : que le capteur FC (`HeartRate.onCurrentChange`) envoie bien des mesures pendant la séance dans une extension (la doc ne l'interdit pas, mais je n'ai pas d'exemple officiel qui le fait). Si la FC reste à « -- », dis-le-moi : je passerai par une autre méthode.
- `appId` : 1092618 est un identifiant de dev arbitraire. Si `zeus preview` le refuse, crée une app dans https://console.zepp.com et remplace `appId` dans `app.json` par celui qu'elle te donne.

## En secours : l'alerte native de la montre

Sans aucune app, la Cheetah sait déjà vibrer au-dessus d'une FC donnée : dans **Entraînement → Course à pied → réglages → Alertes → Fréquence cardiaque**, active l'alerte « FC élevée » à 160. Elle marche quel que soit l'écran affiché, mais il faut penser à la couper pour les séances rapides. L'extension ajoute l'affichage de ta zone, le délai de 10 s contre les faux positifs, la vibration de retour et le changement de mode en un geste.
