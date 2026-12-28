#!/usr/bin/env node
/**
 * Integration test for the content lifecycle: scaffold a certification, add a
 * pack, rebuild the index, validate, then clean up. This is the workflow the
 * whole architecture rests on, so it is tested rather than just documented.
 */
import assert from 'assert';
import fs from 'fs';
import { execFileSync } from 'child_process';

const ID = 'zz-scaffold-test';
const DIR = `src/data/certs/${ID}`;
const run = (script, args = []) => execFileSync('node', [script, ...args], { encoding: 'utf8' });
let passed = 0;
const check = (name, fn) => { fn(); console.log(`  ok  ${name}`); passed++; };

const baseline = (fs.readFileSync('src/data/catalog.generated.js', 'utf8').match(/^import CERT_/gm) || []).length;
const snapshot = ['catalog', 'registry', 'manifest'].map(n => [`src/data/${n}.generated.js`, fs.readFileSync(`src/data/${n}.generated.js`, 'utf8')]);

function cleanup() {
  fs.rmSync(DIR, { recursive: true, force: true });
  for (const [file, content] of snapshot) fs.writeFileSync(file, content);
}
process.on('exit', cleanup);

try {
  check('the generator is idempotent', () => {
    run('scripts/build-content-index.mjs');
    for (const [file, content] of snapshot) {
      assert.strictEqual(fs.readFileSync(file, 'utf8'), content, `${file} changed on a no-op rebuild`);
    }
  });

  check('new:cert scaffolds a certification folder', () => {
    run('scripts/new-cert.mjs', ['--id', ID, '--provider', 'AWS', '--code', 'TEST-C01', '--title', 'Scaffold Test Certification', '--category', 'FinOps', '--tier', 'specialty']);
    assert.ok(fs.existsSync(`${DIR}/cert.js`));
    assert.ok(fs.statSync(`${DIR}/questions`).isDirectory());
    assert.ok(fs.statSync(`${DIR}/flashcards`).isDirectory());
    assert.strictEqual(fs.readdirSync(`${DIR}/questions`).length, 0, 'no empty pack file should be created — it would emit a useless bundle chunk');
    const cert = fs.readFileSync(`${DIR}/cert.js`, 'utf8');
    assert.ok(cert.includes('"status": "planned"'), 'new certs start as planned');
    assert.ok(cert.includes('"category": "FinOps"'), 'category must be recorded');
  });

  check('rebuilding the index picks it up with no registry edit', () => {
    const out = run('scripts/build-content-index.mjs');
    assert.ok(out.includes(`${baseline + 1} certifications`), out);
    const registry = fs.readFileSync('src/data/registry.generated.js', 'utf8');
    assert.ok(registry.includes(`'${ID}'`), 'the new certification was not registered');
    assert.ok(fs.readFileSync('src/data/catalog.generated.js', 'utf8').includes(`certs/${ID}/cert.js`));
  });

  check('a planned certification with TODO domains validates with warnings, not errors', () => {
    const out = run('scripts/validate-content.mjs');
    assert.ok(out.includes('0 error(s)'), out);
    assert.ok(out.includes('PLANNED') && out.includes(ID), 'planned warnings are collapsed into one line');
    assert.ok(!out.includes('TODO Domain 1'), 'collapsed by default so real warnings stay visible');

    const verbose = run('scripts/validate-content.mjs', ['--verbose']);
    assert.ok(verbose.includes('TODO Domain 1'), '--verbose must expand the collapsed warnings');
  });

  check('new:pack adds a pack inside the certification folder', () => {
    const out = run('scripts/new-pack.mjs', ['--cert', ID, '--kind', 'questions', '--count', '3']);
    assert.ok(fs.existsSync(`${DIR}/questions/pack-1.js`), out);
    const pack = fs.readFileSync(`${DIR}/questions/pack-1.js`, 'utf8');
    assert.ok(pack.includes(`certId: '${ID}'`));
    assert.ok(pack.includes("difficulty: 'medium'"));
    assert.ok(pack.trimEnd().endsWith('export default ZZ_SCAFFOLD_TEST_QUESTIONS_1;'), 'pack must default-export');
  });

  check('a domain name with quotes still gives a pack that loads', () => {
    const certFile = `${DIR}/cert.js`;
    const original = fs.readFileSync(certFile, 'utf8');
    const name = `Google Cloud's "gen AI" \\ offerings`;
    fs.writeFileSync(certFile, original.replace('"TODO Domain 1"', JSON.stringify(name)));
    try {
      run('scripts/new-pack.mjs', ['--cert', ID, '--kind', 'questions', '--count', '1']);
      const print = `import(${JSON.stringify(`./${DIR}/questions/pack-2.js`)}).then(m => console.log(m.default[0].domainName))`;
      assert.strictEqual(run('--input-type=module', ['-e', print]).trim(), name);
    } finally {
      fs.writeFileSync(certFile, original);
      fs.rmSync(`${DIR}/questions/pack-2.js`, { force: true });
    }
  });

  check('empty packs are kept out of the registry', () => {
    fs.writeFileSync(`${DIR}/flashcards/pack-1.js`, 'export default [];\n');
    run('scripts/build-content-index.mjs');
    const registry = fs.readFileSync('src/data/registry.generated.js', 'utf8');
    assert.ok(registry.includes(`${ID}/questions/pack-1.js`), 'the non-empty pack must be registered');
    assert.ok(!registry.includes(`${ID}/flashcards/pack-1.js`), 'the empty pack must be skipped');
  });

  check('a fresh scaffold still passes validation, with warnings', () => {
    run('scripts/build-content-index.mjs');
    const out = run('scripts/validate-content.mjs', ['--verbose']);
    assert.ok(out.includes('0 error(s)'), out);
    assert.ok(/status is "planned" but it has \d+ questions/.test(out), out);
    assert.ok(out.includes('unfilled template field'), 'TODO content should be warned about while planned');
  });

  check('a live certification cannot ship TODO content', () => {
    fs.writeFileSync(`${DIR}/cert.js`, fs.readFileSync(`${DIR}/cert.js`, 'utf8').replace('"status": "planned"', '"status": "live"'));
    run('scripts/build-content-index.mjs');
    let failed = false;
    try { run('scripts/validate-content.mjs'); } catch (e) {
      failed = true;
      assert.ok(e.stdout.includes('cannot ship TODO content'), e.stdout);
    }
    assert.ok(failed, 'validator should exit non-zero');
  });

  check('a TODO in an option, a hint or a tag is found', () => {
    const certFile = `${DIR}/cert.js`;
    const live = fs.readFileSync(certFile, 'utf8');
    const questions = `${DIR}/questions/pack-1.js`;
    const flashcards = `${DIR}/flashcards/pack-1.js`;
    fs.rmSync(flashcards);
    run('scripts/new-pack.mjs', ['--cert', ID, '--kind', 'flashcards', '--count', '2']);
    const validate = () => {
      try { return { ok: true, out: run('scripts/validate-content.mjs', ['--verbose']) }; }
      catch (e) { return { ok: false, out: e.stdout }; }
    };
    const edit = (file, fn) => fs.writeFileSync(file, fn(fs.readFileSync(file, 'utf8')));

    // Fill in both templates. The domain name has to stay equal to the one in cert.js.
    for (const file of [questions, flashcards]) {
      edit(file, text => text.replaceAll('https://TODO', 'https://example.com')
        .split('\n').map(line => (line.includes('domainName') ? line : line.replaceAll('TODO', 'Real'))).join('\n'));
    }
    run('scripts/build-content-index.mjs');
    const clean = validate();
    assert.ok(clean.ok, clean.out);

    // The first question and card get one TODO each, the last ones another.
    const replaceLast = (text, from, to) => {
      const at = text.lastIndexOf(from);
      assert.ok(at >= 0, `not in the template: ${from}`);
      return text.slice(0, at) + to + text.slice(at + from.length);
    };
    edit(questions, text => replaceLast(text.replace("'Real option C'", "'TODO option C'"), "tags: ['Real']", "tags: ['aws', 'TODO']"));
    edit(flashcards, text => replaceLast(text.replace("hint: 'Real", "hint: 'TODO"), "tags: ['Real']", "tags: ['TODO']"));
    const found = [
      `[${ID}-q-p1-1] option C: unfilled template field(s): text`,
      `[${ID}-q-p1-3]: unfilled template field(s): tags`,
      `[${ID}-fc-p1-1]: unfilled template field(s): hint`,
      `[${ID}-fc-p1-2]: unfilled template field(s): tags`
    ];
    const asLive = validate();
    assert.ok(!asLive.ok, 'a live certification must fail');
    for (const message of found) assert.ok(asLive.out.includes(message), `live: "${message}" not in\n${asLive.out}`);

    edit(certFile, text => text.replace('"status": "live"', '"status": "planned"'));
    const asPlanned = validate();
    assert.ok(asPlanned.ok, asPlanned.out);
    for (const message of found) assert.ok(asPlanned.out.includes(message), `planned: "${message}" not in\n${asPlanned.out}`);

    fs.writeFileSync(certFile, live);
    fs.rmSync(flashcards);
  });

  check('a live certification with no questions at all is an error', () => {
    fs.rmSync(`${DIR}/questions/pack-1.js`, { force: true });
    run('scripts/build-content-index.mjs');
    let failed = false;
    try { run('scripts/validate-content.mjs'); } catch (e) { failed = true; assert.ok(e.stdout.includes('no questions'), e.stdout); }
    assert.ok(failed, 'validator should exit non-zero');
  });

  check('removing the folder removes it from the index', () => {
    fs.rmSync(DIR, { recursive: true, force: true });
    const out = run('scripts/build-content-index.mjs');
    assert.ok(out.includes(`${baseline} certifications`), out);
    assert.ok(!fs.readFileSync('src/data/registry.generated.js', 'utf8').includes(ID));
  });

  console.log(`\n${passed} scaffold flows passed\n`);
} catch (err) {
  console.error(`\nFAILED after ${passed} checks:\n`, err.message);
  process.exitCode = 1;
}
