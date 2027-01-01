#!/usr/bin/env node
/** First-visit theme follows the device colour scheme until the visitor picks one. */
import assert from 'assert';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import path from 'path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function loadState({ saved, darkDevice }) {
  const script = `
    const store = ${JSON.stringify(saved ? { certops_theme: saved } : {})};
    globalThis.localStorage = {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }
    };
    ${darkDevice === undefined ? '' : `globalThis.matchMedia = q => ({ matches: q === '(prefers-color-scheme: dark)' && ${darkDevice} });`}
    const { state } = await import(${JSON.stringify(path.join(root, 'src/state.js'))});
    console.log(state.theme);
  `;
  return execFileSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' }).trim();
}

let passed = 0;
const check = (name, fn) => { fn(); console.log(`  ok  ${name}`); passed++; };

check('a new visitor with a dark device gets the dark theme', () => {
  assert.strictEqual(loadState({ darkDevice: true }), 'dark');
});
check('a new visitor with a light device gets the light theme', () => {
  assert.strictEqual(loadState({ darkDevice: false }), 'light');
});
check('the theme is light when matchMedia is missing', () => {
  assert.strictEqual(loadState({}), 'light');
});
check('a saved light choice wins over a dark device', () => {
  assert.strictEqual(loadState({ saved: 'light', darkDevice: true }), 'light');
});
check('a saved dark choice wins over a light device', () => {
  assert.strictEqual(loadState({ saved: 'dark', darkDevice: false }), 'dark');
});

console.log(`\n${passed} theme default checks passed\n`);
