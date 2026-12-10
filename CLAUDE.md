# Cosmere Journal Styler

Module Foundry VTT `cosmere-journal-styler` : donne aux journaux le style des livres officiels du système Cosmere RPG,
choisi depuis le journal lui-même. Réécriture de zéro du module du même identifiant (ancien dépôt :
`Duncan-Idaho/cosmere-journal-styler-v1`, archivé). Cadrage : Duncan-Idaho/foundry-atelier#48. Le suivi du travail est
dans les issues GitHub.

@.claude/contract.md

## Atelier Foundry

Avant de travailler, lire le `CLAUDE.md` de l'atelier commun, puis ce qu'il indique (manifeste `references.json`,
notes `notes/*.md`). Le clone de l'atelier n'a aucun fichier extrait : on le lit dans `origin/main`, par Git, sans
rien y écrire (ni `checkout`, ni `pull`, ni `worktree`).

```
git -C C:\Users\edoua\gw\projects\foundry-atelier\repo fetch origin
git -C C:\Users\edoua\gw\projects\foundry-atelier\repo show origin/main:CLAUDE.md
```

Les autres fichiers se lisent de même (`show origin/main:references.json`, `show origin/main:notes/argon.md`).
Si `fetch` échoue, lire quand même `origin/main` et le signaler : il peut être en retard.

Une connaissance nouvelle sur Foundry, Argon ou le système Cosmere : la signaler par une issue dans
`Duncan-Idaho/foundry-atelier`.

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
- Foundry V13 est la version de travail ; rien qui casse en V14 (note `notes/foundry.md` de l'atelier).
- Système `cosmere-rpg` 2.1.0 minimum (installation de l'humain) ; vérifier dans les clones de l'atelier que ce qu'on
  utilise existe en 2.1.0 et en 3.1.2.

### Contenu sous licence

Ce dépôt est public et MIT. Rien des livres ni des modules officiels n'y entre : ni texte, ni image, ni police, ni CSS
des modules payants, ni capture. Le SCSS des Starter Rules (`the-metalworks/cosmere-rpg`, `src/style`) est sous MIT :
on peut le reprendre en gardant la mention de copyright de The Metalworks. Les images du système
(`systems/cosmere-rpg/assets/…`) se référencent, sans copie.

### Essai dans Foundry

Après `npm run build`, extraire les scripts de l'atelier (voir son `CLAUDE.md`), puis
`instance.ps1 lancer -Nom <nom> -Module <worktree>\dist`, et `arreter` ou `supprimer` à la fin. Jamais les données
Foundry de l'humain ni `link-foundry.ps1`. Les modules officiels payants s'installent dans l'instance depuis la source
en ligne (procédure `installModules` de `Duncan-Idaho/cosmere-encounter-hud`, `tests/e2e/premium.ts`).
