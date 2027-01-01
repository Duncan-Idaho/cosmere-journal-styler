# Cosmere Journal Styler

Module Foundry VTT `cosmere-journal-styler` : donne aux journaux le style des livres officiels du système Cosmere RPG,
choisi depuis le journal lui-même. Réécriture de zéro du module du même identifiant (ancien dépôt :
`Duncan-Idaho/cosmere-journal-styler-v1`, archivé). Le suivi du travail est dans les issues
GitHub.

@.claude/contract.md

## Versions visées

| Dépendance | Version | Source |
| --- | --- | --- |
| Foundry VTT | 13.351 (travail) ; 14.371 essayée | code non public : pas de lien |
| Système `cosmere-rpg` | 3.2.2 (minimum déclaré 3.0.0) | `the-metalworks/cosmere-rpg`, tag `release-3.2.2` |

Lire le code d'une dépendance à son tag (clone en lecture seule hors du dépôt), jamais sa branche principale. Ces
versions sont tenues à jour par des issues de ce dépôt.

## Connaissances nouvelles

Ce qui servirait au-delà de ce module (Foundry, système, modules tiers) se fait savoir aussitôt par l'outil `remonter`
du gouverneur (skill `remontee`) : un sujet par appel, compréhensible seul.

## Instance de test (`tests/e2e/lanceur/`)

Pour ce qui garde sa propre instance : `demo` (monde laissé ouvert à l'humain), `test:release` (installation depuis l'écran de configuration) et les essais à la main. Les bancs
principal, V14 et pixel n'en ont pas besoin (voir « Bancs »). Le lanceur de ce dépôt lance une instance Foundry jetable : il installe
les versions de `tests/e2e/lanceur/manifeste.json`, démarre Foundry sur un port libre de `127.0.0.1` et n'écrit jamais
dans les données Foundry de la machine.

```
pwsh -File tests/e2e/lanceur/instance.ps1 lancer -Nom <nom> -Module <worktree>\dist
pwsh -File tests/e2e/lanceur/instance.ps1 arreter -Nom <nom>     # par pid ; supprimer pour effacer
```

Prérequis du poste (Windows, PowerShell 7), fournis hors de ce dépôt et réglés une fois pour l'utilisateur Windows :

- `FOUNDRY_TEST_ROOT` : racine des instances (défaut `%LOCALAPPDATA%\foundry-test`), avec la copie de Foundry
  (`foundry/v<génération>/resources/app`) et la licence signée. À la première activation seulement,
  `FOUNDRY_LICENSE_KEY` dans un fichier env ignoré par Git, donné par `-Secrets` (bancs : `FOUNDRY_SECRETS_FILE`) ; une
  session ne lit jamais ce fichier.
- `FOUNDRY_TEST_PROTECTED` : dossiers de la machine où rien ne doit être écrit, séparés par « ; ».

Les fichiers du lanceur sont une copie : on ne les modifie pas ici (une nouvelle copie arrive par une issue de ce
dépôt) ; un défaut se signale par l'outil `remonter`.

## Développement

```
npm ci
npm run build      # le module, dans dist/
npm run typecheck
npm run lint       # npm run format pour corriger
npm test
```

- Vite, une entrée (`src/main.ts`) ; `dist/` est le dossier du module.
- Tests Vitest dans `tests/**/*.test.ts` ; `tests/build.test.ts` construit le module et le charge avec une doublure.
- Textes de l'interface dans `lang/en.json` et `lang/fr.json`, mêmes clés.
- Classes CSS propres au module : préfixe `cjs-`.
- Foundry V13 est la version de travail ; le manifeste accepte la V14 et la déclare vérifiée (sans `maximum` ;
  essayée avec un système Cosmere porté en V14, l'officiel n'y tournant pas encore, #42). Rien qui casse en V14 : pas d'AppV1 nouvelle, pas de jQuery
  dans les hooks de rendu, éléments DOM natifs.
- Système `cosmere-rpg` 3.0.0 minimum : le 2.1.0 installé chez l'humain n'est **pas** une cible (il migre son monde
  en v3, décision du 2026-12-10) ; vérifier dans le code du système au tag `release-3.2.2`
  que ce qu'on utilise existe.

### Bancs : le banc principal (`npm run test:e2e`, sur le poste seulement)

Kit de banc copié tel quel dans `tests/e2e/kit/` (version dans `VERSION`, guide complet dans `BANCS.md`) ; on ne le modifie
pas ici : un écart se signale par l'outil `remonter`, et une nouvelle copie arrive par une issue de ce dépôt.

`npm run test:e2e` construit le module et joue `tests/e2e/*.spec.ts` par le **service de bancs** du poste : il tient la file
d'attente, lance une instance Foundry prête (modules officiels compris), la suit et la nettoie. Ce banc ne lance jamais
Foundry et ne télécharge rien. Sans service ou sans jeton : « banc en jeu non disponible », et rien d'autre (pas de
repli). Environnement (jamais dans le dépôt) : `FOUNDRY_BANCS_JETON`, seul requis ; adresse `127.0.0.1:47300`, sauf
`FOUNDRY_BANCS_URL` ou `FOUNDRY_BANCS_PORT`.

- Licence de Foundry et modules payants : les e2e ne tournent **pas en CI**. Les rejouer sur `main` à jour avant chaque
  publication, et en local avant de fusionner une PR qui change ce qui se voit en jeu.
- Un essai e2e est justifié seulement pour le **geste réel** et ce que seul un vrai client Foundry montre (rendu, sockets
  entre MJ et joueur). La logique pure va dans **Vitest**.
- `global-setup.ts` (par `bench-setup.ts`, commun avec le banc pixel) : `miseEnPlace` du kit, `dist/` et le module d'essai liés, `ACTIVE_MODULES` (`content.ts`) actifs :
  les modules officiels du registre, Stormlight et Mistborn, sauf Advanced Adversaries (essai de la liste). La mise en
  place échoue si un autre module est actif ou si le module n'est pas celui qu'on a construit. Elle affiche la version de
  chaque module officiel (celles de l'instance du service) ; un module que Foundry refuse d'activer est annoncé
  « INACTIF », et l'essai de son contenu échoue.
- `fixtures.ts` : une connexion MJ et une joueur **par worker** (1600 × 900) ; `gm` et `player` sont leurs pages. Après
  chaque essai, aucune erreur de console ne doit venir du module, dans aucune session ouverte. Un essai propre à ce banc
  prend `test` (`gm`, `player`, et `mj`, `joueur`, `reglages` du kit) ; le banc V14 reprend les mêmes.
- `essais/` : module d'essai (`cjs-essais`), attente du repos (`repos.mjs`, copie du kit vérifiée par
  `tests/kit.test.ts`) et remise à zéro : après chaque essai, tout document absent du relevé de départ est supprimé,
  imports d'aventure compris. Un essai travaille sur ses propres copies ; un essai qui modifierait un document gardé
  doit d'abord le faire restaurer là.
- Les pages ne sont pas rechargées entre deux essais : ce qu'un essai remplace dans la page, il le remet dans un
  `finally`. Un réglage se change par `reglages.poser('module.cle', valeur)`. Un essai « sans le MJ » envoie sa page sur
  `about:blank` puis la ramène (`legacy.spec.ts`) ; il ne ferme jamais une session.
- `startup.spec.ts` : le module démarre **sans** le module d'essai (page du MJ seule rechargée). La remise à zéro ne rend
  ni les scènes modifiées ni la vue : aucun essai n'y touche (sessions sans canevas, vérifié sur le banc complet, #66) ;
  un essai qui le ferait doit d'abord les faire restaurer.
- **Jamais d'attente fixe** (`waitForTimeout`, `setTimeout`) : une assertion qui réessaie ou, pour vérifier que « rien ne se
  passe », `attendreRepos(page)` du kit après avoir vu l'effet du geste.
- Gestes réels : barre latérale → journal → menu ⋮ → « Style » → dialogue (`journal.ts`). Le contenu officiel est
  retrouvé par critères (paquet, type, premier identifiant) : aucun nom ni texte sous licence dans le dépôt, ni capture
  (les images de l'essai `sl-ra` restent dans `test-results/`, ignoré).
- Pendant le travail : `npm run build`, puis `npx playwright test --grep "<motif>"`. Avant la PR : le banc complet, en
  arrière-plan (environ 2 min, plus l'attente d'une place).
- Suivi, avec l'en-tête `Authorization: Bearer <jeton>` : `GET /suivi/encours`, `/suivi/<nom>`, `/suivi/termines`, `/etat`.
  Échec : `npx playwright show-trace test-results/<essai>/trace.zip`.
- Fonctions pures du banc (styles attendus, gardes) : `tests/e2e/content.ts`, vérifiées sous Vitest.

### Feuilletage et essai d'une release (sur le poste seulement, instance du lanceur)

```
$env:MANIFEST_URL = 'https://github.com/Duncan-Idaho/cosmere-journal-styler/releases/latest/download/module.json'; npm run test:release
```

- `npm run demo` : instance de feuilletage `cjs-feuilletage` laissée en marche pour l'humain (module lié, **tous** les
  modules officiels Cosmere que la licence donne, Stormlight et Mistborn, actifs, aventures importées, journal
  catalogue créé) ; adresse affichée à la fin ; arrêt par `tests/e2e/lanceur/instance.ps1 arreter -Nom cjs-feuilletage` (par pid).
  `DEMO_INSTANCE=<nom>` en choisit un autre.
- `test:release` : instance `…-release` sans module lié, installation par l'URL du manifeste dans `/setup`, version
  vérifiée, puis un style posé dans le monde.

### Banc V14 (`npm run test:v14`, sur le poste seulement)

- Par le **service de bancs**, comme le banc principal, avec `generation: '14'` : système Cosmere porté en V14
  (3.2.0.1, le système officiel n'y tournant pas) et modules officiels.
- Rejoue tout le banc principal, plus `v14/detached.spec.ts` (journal et éditeur détachés). À rejouer avec le banc V13
  avant de fusionner une PR qui change ce qui se voit en jeu.
- Différences V13 / V14 rencontrées : page de connexion (`userId`), menu d'en-tête en menu contextuel (entrées sans
  `data-action`), classe d'un nœud de l'éditeur dans `attrs.classes` au lieu de `attrs._preserve.class` ; la barre de
  l'éditeur cache Tableau et Listes faute de place (repris par Format) ; la petite fenêtre « Image » reste ouverte
  par-dessus la page tant qu'on ne l'enlève pas ; l'import des scènes d'une aventure ne s'achève pas sans canvas (les
  essais n'importent que ses journaux).
- Rendu (#42) : Foundry 14 retire la marge du premier et du dernier paragraphe d'une case de tableau ou d'un élément de
  liste. Les encarts des livres, dessinés en tableau, y sont plus serrés (32 px le plus souvent) ; les encarts du module
  gardent leur rendu de la V13. Tableaux, pastilles et encart à lire restent identiques aux livres.
- Banc pixel en V14 : `PIXEL_GENERATION=14 npm run test:pixel`, pour information (rouge sur les encarts, voir
  ci-dessus) ; le critère reste la V13.

### Banc pixel perfect (`npm run test:pixel`, sur le poste seulement)

- Projet Playwright à part (`playwright.pixel.config.ts`, `tests/e2e/pixel/`) : il est **rouge tant que les styles
  `cjs-*` ne rendent pas le contenu officiel comme les styles officiels** (#21, #22), et ne doit pas bloquer
  `test:e2e`. À rejouer avant de fusionner une PR qui touche au CSS des styles du module.
- Par le **service de bancs**, comme le banc principal (même mise en place, `bench-setup.ts`), avec les 12 modules
  officiels actifs (8 Stormlight, 4 Mistborn). Sans service : « banc en jeu non disponible ». Une session MJ pour tout le
  banc, fenêtre 1600 × 2400, fiche 1000 × 2340. Mise au point : `npx playwright test --config playwright.pixel.config.ts
  --grep "<source>"`, sur quelques sources.
- Rendu (#56, mesures dans l'issue) : la carte graphique compose les pages (flou, transparences) ; textes et images
  restent dessinés par le processeur : sur la carte, ils varient de 1/255 d'une capture à l'autre, sans gain.
  Choix de l'humain (2026-12-22) : les arbitrages sont mesurés ainsi ; un pilote ou une carte qui change peut les bouger de
  quelques pixels. `PIXEL_CPU=1` rend tout sur le processeur, pour savoir si un écart vient de la carte (dix arbitrages
  y ont une mesure un peu différente). La comparaison des images reste sur le processeur : en WebGPU, mêmes nombres,
  mais plus lente (6,0 ms par paire contre 4,4, les PNG étant de toute façon à décoder).
- Aucune attente fixe : captures par CDP jusqu'à deux images de suite identiques, animations de la fiche menées à leur
  fin (annulées si elles sont sans fin : des images des Handbook et de Scenarios), transitions de Foundry à 1 ms pendant la conversion, images qui se suivent sans attendre l'écran
  (`--disable-frame-rate-limit`). Banc complet : environ 4 min (30 avant #56). Chaque rapport donne la durée cumulée de chaque étape (`timings.ts`).
- Stabilité (#71) : les images de la page sont chargées **avant** le défilement vers le bloc (chargées après, elles le
  déplaçaient : même bloc à des hauteurs différentes d'un côté à l'autre, mesures instables). Chaque étape (`timed`,
  `timings.ts`) échoue après 60 s en se nommant, et une source après 5 min : un blocage unique de 30 min (Stonewalkers,
  cause non trouvée) n'a pas été revu ; s'il revient, le message dit quelle étape.
- Sources (`content.ts`) : Starter Rules du système (Stormlight et Mistborn), puis chaque module. Pour chaque bloc de
  `src/blocks.ts` de la famille, le premier journal qui le porte (compendiums triés, documents par identifiant) ; deux
  copies importées telles quelles (source de compendium gardée : le module officiel y reconnaît ses journaux). L'une
  reste sous le style officiel ; l'autre est convertie par le geste réel (Style → `cjs-<famille>` → Oui). Les
  `PIXEL_LIMIT` (3) premières occurrences de chaque bloc sont capturées des deux côtés (bloc en haut de la page, images
  décodées, polices chargées, contenu repeint à cette position, boîte re-mesurée après capture, deux captures de
  suite identiques) et comparées au pixel (`compare.ts`). Chromium est lancé pour un rendu déterministe (texte sans
  lissage sous-pixel, sRGB) : sans ces précautions, le témoin voyait des écarts d'un pixel sur des lignes de texte.
- Une image SVG peut être rastérisée de deux façons d'une ouverture de la fiche à l'autre : un écart **de même taille**
  est repris deux fois (fiches rouvertes de chaque côté) ; identique si un rendu officiel égale un rendu comparé. Un
  écart de style reste dans toutes les reprises (le sabotage le vérifie) ; un écart de taille n'est pas repris, ni un
  arrondi (il passe déjà), sauf dans le cas témoin.
- Correspondance des blocs avant et après conversion : `regions.ts` (encart de personnage daté : son tableau, retrouvé
  comme la conversion le lit ; le portrait seul n'est pas un encart), vérifiée sous Vitest
  (`tests/pixel.test.ts`). Nombre d'occurrences différent : écart de `structure`.
- Rapport par source et par bloc (identique / écart en pixels et écart maximal d'un canal sur 255, tailles et
  positions exactes / structure) joint à chaque essai ; images des écarts (officiel, comparé) dans
  `test-results/pixel/`, ignoré. Rien d'autre que des identifiants et des nombres.
- Seuil (décision de l'humain, #31) : une capture passe si elle est identique, ou de même taille et différente d'au
  plus 8/255 par canal (`withinThreshold`, `compare.ts`). Au-delà, c'est un écart, rouge, sauf s'il figure dans la
  **liste d'arbitrages** (`tests/e2e/pixel/arbitrages.ts` : source, bloc, page, occurrence, raison, pixels > 8/255,
  écart maximal, tailles) **à la même mesure**. Un écart nouveau, ou dont la mesure change, est rouge ; un arbitrage
  qui ne trouve plus son écart (corrigé depuis) est signalé et rend l'essai rouge : le retirer de la liste. On ne
  relâche jamais le seuil pour un cas : chaque arbitrage est montré à l'humain, captures à l'appui, et décidé par lui.
- Page des captures : après `npm run test:pixel`, `npm run pixel:page` écrit `test-results/pixel-arbitrages.html`
  (privée, hors dépôt) : en tête chaque écart non arbitré (et structure), puis les arbitrages introuvables, puis
  chaque écart arbitré ; pour chacun l'officiel, notre style et la différence (rouge > 8/255, orange ≤ 8/255), puis
  la zone de l'écart grossie ×6 ; et une fiche par capture dans `test-results/pixel-fiches/`. Elle lit les
  `resultats.json` laissés par le banc dans `test-results/pixel/`. Chaque demande de validation à l'humain est
  précédée de la fiche de ce cas (décision de l'humain, #31).
- Liste d'arbitrages au 2026-12-13 : 16 pour `cjs-stormlight` (icône Foundry des Starter Rules et de Stonewalkers,
  filets et coins coupés des encarts de personnage, `limited` de Stonewalkers ; décalages de moins d'un pixel et marge
  entre deux blocs, #15 ; une liste sans classe décalée de moins d'un pixel, #37), 16 pour `cjs-mistborn` (#22, #15,
  #37). Un arbitrage de tailles différentes accepte un écart de taille (capture d'une rangée de plus ou de moins).
- Blocs natifs (#37) : tableaux et listes sont comparés sur **tous** les `table` à cases et `ul` des livres, avec ou
  sans classe (la conversion garde chacun à sa place, `content.ts`) ; un tableau vide des livres n'est pas redessiné.
- Cas témoin, vert : chaque source sous son style officiel contre elle-même (identique), et un sabotage d'un côté
  (`filter: brightness(0.99)`) vu sur chaque capture ; le témoin reste strict (un arrondi y est un échec).

### Forme sémantique des blocs

- `src/blocks.ts` : la forme de chaque bloc des styles du module (`cjs-stormlight`, `cjs-mistborn`) : un élément qui
  porte la **classe commune** du bloc et un contenu libre fait de blocs ; ni paragraphe vide, ni tableau pour faire une
  boîte, ni `limited`. Choix détaillés dans l'issue #18.
- **Sémantique native** (#37, demande de l'humain) : titre de chapitre, tableau, liste et épigraphe sont les éléments
  natifs de l'éditeur, sans classe (`h1`, `table`, `ul`, `blockquote` avec l'auteur en `p.source`) ; chaque bloc a son
  `selector` (classes, ou élément natif). Les thèmes dessinent tout `h1` du contenu (pas le titre de la page), tout
  `table` qui a des cases (l'en-tête est tout `th`), tout `ul`, toute citation, et `h5` / `h6`. Un journal écrit avec
  les seuls outils de Foundry prend le rendu du thème.
- Les deux styles sont des **thèmes** (#34, décisions de l'humain) : les classes communes (`COMMON`), nommées d'après
  le sens, sans préfixe de famille (`cjs-note`, `cjs-rules`, `cjs-read-aloud`, `cjs-character`, `cjs-foundry`,
  `cjs-sidebar` ; blocs d'une seule famille : `cjs-spotlight`, `cjs-antagonist`, `cjs-time-skip-forward`/`-backward`,
  `cjs-adversary-module`, `cjs-era-1`/`-2`, `cjs-pill-label`/
  `-value` et leurs variantes `-alt`). Chaque thème dessine **toutes** les classes communes (`tests/css.test.ts`) ; la
  classe du style sur la fiche décide de l'apparence. `img.centered` garde la classe de l'éditeur de Foundry.
- Un bloc garde son identifiant officiel (`id` : `sl-blue`, `mb-tsc.forward`, celui des rapports et arbitrages du banc
  pixel), sa famille (celle des livres d'où il vient) et ses classes officielles (`official`).
- Pastilles de First Step (#27) : `span` en ligne par paires, libellé puis valeur ; blocs `tag`.
- `src/catalog.ts` : le journal catalogue (une page par famille de livres, chaque bloc en trois exemples, texte du
  module), créé par `game.modules.get('cosmere-journal-styler').api.createCatalog()` ; `tests/e2e/themes.spec.ts`
  vérifie que chaque bloc de chaque page a le style du thème choisi, sous chacun des deux.
- `tests/semantic.ts` : les règles de la forme, sous Vitest ; `tests/e2e/semantic-form.spec.ts` : le passage par le
  schéma ProseMirror de Foundry, sans perte.

### Édition d'une page (#15)

- Foundry (V13 et V14) ouvre l'éditeur d'une page de texte dans une fenêtre à part (`JournalEntryPageProseMirrorSheet`),
  sans la classe du journal. `src/editor.ts` y pose `cjs-editor` et la classe du style (hook
  `renderJournalEntryPageProseMirrorSheet`, et `updateJournalEntry` pour les fenêtres ouvertes), **sous un style du
  module seulement**.
- Les feuilles `cjs-*` écrivent chaque règle de page
  `:is(.sheet.journal-entry.<style> .journal-entry-page, .sheet.cjs-editor.<style> .editor-content)` : même
  spécificité que la page lue (rien ne change à la lecture) ; `tests/css.test.ts` le vérifie.
- Sections repliables : `details` / `summary` natifs, dessinés par les deux thèmes, sans classe ; gabarit dans
  Format → Bloc. Dans l'éditeur, leur contenu reste visible (`journal-styler.css`).
- Blocs du module dans les **menus natifs** (#37, plus de menu « Encarts » ; `getProseMirrorMenuDropDowns`,
  `src/inserts.ts`, `addInserts`), sous un style du module seulement : Format → Bloc (après les blocs de Foundry :
  Section repliable, Auteur de la citation qui pose `p.source` sur les paragraphes de la sélection ; puis les encadrés
  sans image ; puis les encarts à portrait), Format → En ligne (pastilles), Tableau → Ligne d'en-tête / Cellule
  d'en-tête (`ProseMirror.tables.toggleHeaderRow` / `toggleHeaderCell` ; en V14 la même liste est aussi
  Format → Tableau). Un gabarit par classe commune (hors image centrée), titre et texte à remplacer traduits ; une
  pastille s'insère dans le paragraphe, un bloc entre les blocs ; le premier texte à remplacer est sélectionné. Le
  document édité est retrouvé par le `data-document-uuid` de `<prose-mirror>`. Essai : `tests/e2e/editor.spec.ts`
  (gestes réels ; en V14 la barre étroite cache Tableau et Listes, repris par Format).
- Recette (#15) : la fenêtre d'édition garde le cadre de la fiche ; titre de la page dessiné comme le titre de page lu,
  réglages (niveau, affichage du titre) et barre de l'éditeur en panneau sombre à deux tons (`.sheet.cjs-editor.<style>`).
  Un paragraphe vide garde une ligne à la lecture (`p:empty { min-height: 1lh }`) : ProseMirror lui en donne une
  dans l'éditeur, et la règle `p:empty` de Foundry ne vise que les fenêtres `.app` (pas les ApplicationV2).
  Sous Mistborn, un encart à portrait commence sous le portrait débordant du précédent (`clear: right`).
- Double clic sur une image de l'éditeur d'une page de journal (tout style) : greffon `imageDoubleClickPlugin`, qui
  sélectionne l'image et ouvre la fenêtre « Image » du menu (`_insertImagePrompt`, retenu par
  `getProseMirrorMenuDropDowns`). Portrait par défaut des gabarits : `icons/svg/mystery-man-black.svg`.
- Fenêtres détachées (V14, #41) : un éditeur y émet `plugins` sur le `document` de sa fenêtre ; l'écouteur y est
  reposé par le hook `openDetachedWindow` (jamais émis en V13). Sur ce chemin, pas d'`instanceof` sur un nœud du DOM.
  Essayé en V14 par `npm run test:v14`.

### Conversion de la forme datée

- `src/convert.ts` : `convertHtml`, fonction pure forme datée des livres → forme sémantique, idempotente ; ce qui n'est
  pas reconnu reste tel quel (au caractère près s'il n'y a rien à convertir). Chaque bloc reconnu prend ses classes
  communes (`toCommonClasses`) ; listes et pastilles aussi. Pas de rattrapage des journaux convertis par v0.2.0-beta.1
  vers `sl-*`/`mb-*` (décision de l'humain, #34).
- Contenu embarqué (`@Embed`, `[data-content-embed]`) : Foundry le tire à chaque rendu d'un autre document, souvent
  un compendium officiel, sous sa forme datée ; sous un style `cjs-*`, `convertEmbeds` (`src/render.ts`) le convertit
  sur place à l'affichage (`convertElement`), sans rien enregistrer. Sans cela, le banc pixel voit des pages décalées
  d'une fraction de pixel (World Guide, Starter Rules Mistborn).
- `src/conversion.ts` : pages d'un journal concernées, fenêtre Oui / Non, une mise à jour par page ; entrée
  « Convertir » du menu ⋮, et proposition au choix d'un style `cjs-*`.
- Élément de liste sans paragraphe (HTML écrit hors de l'éditeur, `<li>texte</li>`) : son contenu en ligne va dans un
  `p`, comme l'éditeur le ferait ; une page qui en a est donc proposée à la conversion. Les thèmes décalent aussi le
  texte d'un tel élément à droite du losange (`li:not(:has(> p))`, 18 px : le retrait d'un `li > p`) ; aucun `li` des
  livres n'en a (`tests/e2e/lists.spec.ts`).
- Encart jaune : une ligne vide (`<br><br>`) sépare deux paragraphes, un `<br>` seul reste dans le sien. Conteneur
  de personnage sans tableau : portrait hexagonal seul → `div.cjs-character > img` ; sans portrait → retiré. Ce qui
  entoure le tableau dans un conteneur de personnage reste autour du bloc, à sa place (#22).
- Paragraphes vides (`<p></p>`) : sans hauteur dans les livres, d'une ligne sous les styles du module (comme dans
  l'éditeur, #15, option A de l'humain) : la conversion d'un journal les retire de toutes ses pages, et le contenu
  embarqué les perd à l'affichage ; seul dans une case ou un élément de liste, il reste, sans hauteur (règle
  `:not(td, th, li) > p:empty`). Un journal sans forme datée n'est ni proposé à la conversion ni réécrit.
- Espacement des blocs (#15, idée de l'humain) : 8 px au-dessus et au-dessous de chaque bloc (la marge des
  paragraphes vides des livres, qui fusionne avec celle d'un paragraphe voisin) ; aucune en tête ni en fin de page, ni
  du côté d'un tableau. L'encart à lire est un bloc en ligne (ses marges s'ajoutent) : pas de marge, sauf du côté
  d'une image. Mesuré sur les 744 blocs des journaux officiels (écart à son voisin visible, conversion d'avant contre
  celle-ci) : 734 identiques ; 10 prennent 8 px (blocs collés entre eux ou à une image dans les livres).

### Style « Cosmere Journal Styler — Stormlight » (`cjs-stormlight`)

- `styles/cjs-stormlight.css`, déclaré dans `module.json` : forme sémantique seule, toutes les règles sous
  `.sheet.journal-entry.cjs-stormlight` (`tests/css.test.ts`). Dérivé du SCSS MIT des Starter Rules (mention de
  copyright en tête) ; encart jaune et encart de personnage écrits au rendu mesuré des aventures (aucun CSS copié).
- Cible : le rendu commun des modules officiels Stormlight (les blocs y sont identiques d'un module à l'autre, sauf
  l'icône de l'encadré Foundry : 3,5 px du haut dans Handbook, First Step, Bridge Nine, Speak the Words, retenu ;
  5 px dans les Starter Rules, World Guide, Stonewalkers).
- Soleil de l'encart jaune : `stormlightGlyph` (`src/styles.ts`) donne l'image du premier module officiel Stormlight
  actif ; `applyGlyph` (`src/render.ts`) la pose sur la fiche (classe `cjs-sl-glyph`, propriété `--cjs-sl-glyph`).
- Pièges du rendu au pixel (Chromium) : le corps flouté (`backdrop-filter`) doit être peint après le titre (son
  fond voit le titre, comme la case des livres) ; un dégradé est tramé (fond de rangée par ombre intérieure pleine) ;
  `clip-path` sur un ancêtre coupe le flou de ses descendants.
- Portrait seul (`div.cjs-character > img`, Scenarios : posé avant l'encart) : `z-index: 1`, sinon le corps flouté de
  l'encart suivant le recouvre (#29) ; `tests/e2e/portrait.spec.ts` vérifie que rien n'est peint sur le portrait.
- Blocs des livres Mistborn sous ce thème (#34), aux couleurs de Stormlight, sans image Mistborn : mise en avant d'un PJ
  (`cjs-spotlight`, moment de legacy des livres : encart de personnage à portrait rond, bleu), antagoniste
  (`cjs-antagonist`, Gilded Few des livres : bordeaux), lien entre les ères (encadré bleu vif), module d'adversaire
  (fond clair, titres centrés soulignés), épigraphe (italique, filet doré), pastilles d'ère (bleu, ocre). Sous
  `cjs-mistborn`, les pastilles de First Step prennent les couleurs Mistborn (gris, doré).

### Style « Cosmere Journal Styler — Mistborn » (`cjs-mistborn`)

- `styles/cjs-mistborn.css`, déclaré dans `module.json`, mêmes règles que `cjs-stormlight` (`tests/css.test.ts`).
  Dérivé du SCSS MIT `mb-journal.scss` du système ; ce qu'il ne décrit pas (lien entre les ères, encarts des
  aventures) est écrit au rendu mesuré des modules (aucun CSS copié). Les quatre modules Mistborn ont le même
  `journal.css` : une seule cible, `mbjhb`.
- Soleil de l'encart rosé (`cjs-read-aloud`) : image Mistborn du système, référencée. Chevrons du lien entre les ères
  (`cjs-time-skip-*`, sous les deux thèmes) : images du module Mistborn Legacy actif (`timeSkipArt`, `src/styles.ts` ; `applyImage`,
  `src/render.ts` : classes `cjs-mb-tsc-forward` / `-backward`), sinon bandeau uni.
- Bandeau de chapitre de la fiche : `mb-chapter-header` sous `cjs-mistborn`, `mbjsr` et `mbjhb`
  (`chapterHeaderClass`).
- Module d'adversaire (`cjs-adversary-module`) : le titre de section est la case du milieu d'une rangée à trois cases dans
  les livres (largeur de la répartition automatique du tableau) ; le `h4` est un petit tableau (cases de côté en
  pseudo-éléments, retrait de 32 px pour le rembourrage de la case du milieu), voir le commentaire de la feuille.

### Contenu sous licence

Ce dépôt est public et MIT. Rien des livres ni des modules officiels n'y entre : ni texte, ni image, ni police, ni CSS
des modules payants, ni capture. Le SCSS des Starter Rules (`the-metalworks/cosmere-rpg`, `src/style`) est sous MIT :
on peut le reprendre en gardant la mention de copyright de The Metalworks. Les images du système
(`systems/cosmere-rpg/assets/…`) se référencent, sans copie.

### Essai dans Foundry

Après `npm run build`, `tests/e2e/lanceur/instance.ps1 lancer -Nom <nom> -Module <worktree>\dist` (voir « Instance de
test »), puis `arreter` ou `supprimer` à la fin. Jamais les données Foundry de la machine ni `link-foundry.ps1`. Les modules officiels payants s'installent dans l'instance depuis la source
en ligne (procédure `installModules` de `Duncan-Idaho/cosmere-encounter-hud`, `tests/e2e/premium.ts`).
