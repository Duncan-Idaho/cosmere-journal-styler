import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STYLES } from '../src/styles';

const read = (lang: string) =>
  JSON.parse(readFileSync(new URL(`../lang/${lang}.json`, import.meta.url), 'utf8')) as Record<
    string,
    string
  >;

describe('traductions', () => {
  const en = read('en');
  const fr = read('fr');

  it('en et fr ont les mêmes clés', () => {
    expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
  });

  it('chaque clé citée dans le code existe', () => {
    const source = readdirSync(new URL('../src', import.meta.url))
      .map((file) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'))
      .join('\n');
    const keys = new Set(
      [...source.matchAll(/'(cosmere-journal-styler\.[\w.]+)'/g)].map((match) => match[1]!),
    );
    for (const style of STYLES) keys.add(style.label);
    expect(keys.size).toBeGreaterThan(0);
    for (const key of keys) {
      expect(en, key).toHaveProperty([key]);
      expect(fr, key).toHaveProperty([key]);
    }
  });
});
