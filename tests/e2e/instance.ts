// Instance Foundry de l'atelier (scripts/instance.ps1, lu dans origin/main) : lancement, port, arrêt par pid.
// Les données restent dans %LOCALAPPDATA%\foundry-atelier, jamais dans le profil Foundry de l'humain.
// Sur le modèle de Duncan-Idaho/cosmere-encounter-hud (tests/e2e/instance.ts).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { assertInstanceName, WORLD } from './content';

const ATELIER =
  process.env.FOUNDRY_ATELIER ?? 'C:\\Users\\edoua\\gw\\projects\\foundry-atelier\\repo';
const TAR = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');

/** Un nom par dossier de travail : deux worktrees peuvent jouer leurs essais en même temps. */
export const INSTANCE_NAME =
  process.env.E2E_INSTANCE ??
  `cjs-e2e-${createHash('sha256').update(process.cwd().toLowerCase()).digest('hex').slice(0, 8)}`;

/** Dossier de l'instance : données Foundry, journal, fiche du serveur. */
export const instanceFolder = (name = INSTANCE_NAME) =>
  path.join(process.env.LOCALAPPDATA!, 'foundry-atelier', 'instances', name);

export interface Instance {
  name: string;
  url: string;
  /** Arrête le serveur par son pid ; l'instance reste sur le disque pour le débogage. */
  stop(): void;
}

/** Extrait scripts/ et references.json de l'atelier (origin/main) dans un dossier temporaire neuf. */
function extractAtelier(): string {
  try {
    execFileSync('git', ['-C', ATELIER, 'fetch', 'origin'], { stdio: 'pipe', timeout: 60_000 });
  } catch {
    console.warn("Atelier : fetch impossible, origin/main tel qu'il est (peut-être en retard).");
  }
  const target = mkdtempSync(path.join(tmpdir(), 'foundry-atelier-'));
  const archive = path.join(target, 'atelier.tar');
  execFileSync('git', [
    '-C',
    ATELIER,
    'archive',
    '--format=tar',
    '-o',
    archive,
    'origin/main',
    'references.json',
    'scripts',
  ]);
  execFileSync(TAR, ['-xf', archive, '-C', target]);
  return target;
}

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

function runInstanceScript(atelier: string, args: string): void {
  const script = path.join(atelier, 'scripts', 'instance.ps1');
  // -Command et non -File : -File ne sait pas passer un tableau à -Module.
  execFileSync(
    'pwsh',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `[Console]::OutputEncoding = [Text.UTF8Encoding]::new(); $ErrorActionPreference = 'Stop'; & ${quote(script)} ${args}`,
    ],
    { stdio: 'inherit', timeout: 600_000 },
  );
}

/** Repart d'une instance neuve, lie les modules et démarre Foundry sur un port libre de 127.0.0.1. */
export function startInstance(
  modules: string[],
  name = INSTANCE_NAME,
  { generation, prepare }: { generation?: number; prepare?: (folder: string) => void } = {},
): Instance {
  assertInstanceName(name);
  const atelier = extractAtelier();
  const nameArg = `-Nom ${quote(name)}`;
  const stop = () => {
    try {
      runInstanceScript(atelier, `arreter ${nameArg}`);
    } finally {
      rmSync(atelier, { recursive: true, force: true });
    }
  };

  try {
    // Supprimer d'abord : le monde d'essai est recréé à chaque lancement.
    runInstanceScript(atelier, `supprimer ${nameArg}`);
    // La licence signée de l'atelier suffit ; le fichier de secrets ne sert qu'à la première activation.
    const secrets = process.env.FOUNDRY_SECRETS_FILE
      ? ` -Secrets ${quote(path.resolve(process.env.FOUNDRY_SECRETS_FILE))}`
      : '';
    prepare?.(instanceFolder(name));
    const list = modules.map((dir) => quote(path.resolve(dir))).join(',');
    // Sans module à lier : l'essai de release installe le sien par son manifeste.
    const link = list ? ` -Module ${list}` : '';
    runInstanceScript(
      atelier,
      `lancer ${nameArg}${generation ? ` -Generation ${generation}` : ''} -Monde ${quote(WORLD)}${link}${secrets}`,
    );

    const record = path.join(instanceFolder(name), 'instance.json');
    const { port } = JSON.parse(readFileSync(record, 'utf8')) as { port: number };
    return { name, url: `http://127.0.0.1:${port}`, stop };
  } catch (error) {
    stop();
    throw error;
  }
}
