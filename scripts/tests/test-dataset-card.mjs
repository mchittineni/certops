#!/usr/bin/env node
/**
 * Tests the Hugging Face dataset card: what it tells a reader about the data
 * must match the files that are published next to it.
 */
import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'certops-card-'));
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));

let passed = 0;
const check = (name, fn) => { fn(); console.log(`  ok  ${name}`); passed++; };

function exportCard(name, datasetId) {
  const out = path.join(root, name);
  const env = { ...process.env };
  delete env.HF_DATASET_ID;
  if (datasetId) env.HF_DATASET_ID = datasetId;
  execFileSync('node', ['scripts/export-hf-dataset.mjs', '--out', out], { env, encoding: 'utf8' });
  return { out, card: fs.readFileSync(path.join(out, 'README.md'), 'utf8') };
}

try {
  const published = exportCard('published', 'example-user/certops');
  const local = exportCard('local');

  check('the load example names the published dataset', () => {
    assert.ok(published.card.includes('load_dataset("example-user/certops", "questions", split="train")'));
  });

  check('without a dataset name the load example uses the exported file', () => {
    const file = local.card.match(/load_dataset\("json", data_files="([^"]+)"/)?.[1];
    assert.ok(file, 'no local load example');
    assert.ok(fs.existsSync(path.join(local.out, file)), `${file} was not exported`);
  });

  check('no placeholder is left in the card', () => {
    for (const { card } of [published, local]) assert.ok(!card.includes('REPLACE_WITH'));
  });

  check('the card uses the multi-answer type name found in the data', () => {
    const name = published.card.match(/`type` is\s+`(\w+)` where more than one applies/)?.[1];
    const types = new Set(fs.readFileSync(path.join(published.out, 'questions.jsonl'), 'utf8')
      .trim().split('\n').map(line => JSON.parse(line).type));
    assert.ok(types.has(name), `card says "${name}", data has ${[...types].join(', ')}`);
  });

  console.log(`\n${passed} dataset card checks passed\n`);
} catch (err) {
  console.error(`\nFAILED after ${passed} checks:\n`, err.message);
  process.exitCode = 1;
}
