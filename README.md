# Cosmere Journal Styler

Give your Foundry VTT journals the look of the official [Cosmere RPG](https://github.com/the-metalworks/cosmere-rpg)
books (Starter Rules, Stormlight modules), chosen from the journal itself.

> [!WARNING]
> **AI notice:** this module is written by an AI (Claude), under human direction.

Work in progress. Planned for the first version:

- a **Style** button in the journal sheet header (GM only) that applies the look of the Starter Rules or of an
  installed official module;
- the yellow read-aloud boxes no longer need an empty first paragraph;
- journals styled with the previous version of this module keep their style.

## Installation

Not published yet. Once released, install it in Foundry from the manifest URL:
`https://github.com/Duncan-Idaho/cosmere-journal-styler/releases/latest/download/module.json`.

## Development

```
npm ci
npm run build      # the module, in dist/
npm run typecheck
npm run lint
npm test           # Vitest, also in CI
```

End-to-end tests (Playwright) run on the maintainer's machine only: they need a licensed Foundry VTT instance from the
`foundry-atelier` workshop and download the official Stormlight modules. They are not run in CI.

```
npm run test:e2e                                        # GM and player gestures on a fresh instance
MANIFEST_URL=<module.json of a release> npm run test:release   # install a published release by its manifest URL
```

## License

MIT. This module does not include any content, image or font of the Cosmere RPG books: the images it uses are those
of the installed system or official modules.
