# Cosmere Journal Styler

Give your Foundry VTT journals the look of the official [Cosmere RPG](https://github.com/the-metalworks/cosmere-rpg)
books (Starter Rules, Stormlight modules), chosen from the journal itself.

> [!WARNING]
> **AI notice:** this module is written by an AI (Claude), under human direction.

## About this module

A personal module, shared publicly in case it helps someone else. It is written with AI assistance and developed separately: it is not affiliated with The Metalworks or with any community module, and it does not aim to replace any of them. No contributions or requests are sent to those projects.

It offers:

- a **Style** entry in the journal sheet header (for anyone who can edit the journal) that applies the look of the
  Starter Rules, of an installed official module, or of one of the module's own two themes (Stormlight and Mistborn);
- a **Convert** entry in the same menu, also offered when you pick a `Cosmere Journal Styler` style: it rewrites the
  old book layout (boxes made of tables, empty paragraphs…) into the simple markup those styles expect;
- journals styled with the previous version of this module keep their style.

## Installation

In Foundry, **Add-on Modules** → **Install Module**, with this manifest URL:
`https://github.com/Duncan-Idaho/cosmere-journal-styler/releases/latest/download/module.json`.

Requires Foundry VTT 13 or later and the `cosmere-rpg` system 3.0.0 or later. Foundry 14 has only been tried with a
system port: the official `cosmere-rpg` system does not support it yet.

## Development

```
npm ci
npm run build      # the module, in dist/
npm run typecheck
npm run lint
npm test           # Vitest, also in CI
```

End-to-end tests (Playwright) run on the maintainer's machine only: they need a licensed Foundry VTT test instance provided
outside this repository, with the official modules. They are not run in CI.

```
npm run test:e2e                                        # GM and player gestures on the bench service
MANIFEST_URL=<module.json of a release> npm run test:release   # install a published release by its manifest URL
```

## License

MIT. This module does not include any content, image or font of the Cosmere RPG books: the images it uses are those
of the installed system or official modules.
