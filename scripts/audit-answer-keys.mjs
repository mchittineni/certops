#!/usr/bin/env node
/**
 * Heuristic check that each question's answer key agrees with its explanation.
 *
 * A well-written explanation opens by justifying the correct option, so the keyed
 * option's distinctive words should overlap the explanation more than any distractor's.
 * When a distractor scores clearly higher, the key and the prose disagree — usually a
 * genuine answer-key error, occasionally just an explanation that leads with a caveat.
 *
 * Heuristic, not a proof: it produces a review list, not a verdict.
 *
 * --baseline <file> compares against the questions already flagged and exits 1 only
 * on new ones. --update rewrites that file. An entry is a fingerprint of the keyed
 * and rival option texts, so reordering options does not matter, while editing
 * either text, or changing the key, puts the question up for review again.
 *
 * Run: node scripts/audit-answer-keys.mjs [--margin 2] [--baseline <file> [--update]]
 */
import fs from 'fs';
import { createHash } from 'crypto';
import { loadAllContent, flatten } from './lib/content-io.mjs';

const argv = process.argv.slice(2);
const arg = name => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
const MARGIN = Number(arg('--margin')) || 2;
const baselineFile = arg('--baseline');
if (argv.includes('--baseline') && (!baselineFile || baselineFile.startsWith('--'))) {
  console.error('--baseline needs a file path.');
  process.exit(2);
}
const fingerprint = (keyed, rival) => createHash('sha256')
  .update(JSON.stringify([keyed.map(o => o.text).sort(), rival.text])).digest('hex').slice(0, 12);

const STOP = new Set(('the a an and or of to in on for with is are be by that this it as at from not no ' +
  'which what when where who how why can cannot does do not will would should must may might all any each ' +
  'one two three both only also than then there their they them its it s use used uses using set sets ' +
  'value values option options answer correct because so while but if into over under per via such same ' +
  'other others every none more most less least new old first second next last').split(/\s+/));

const tokens = s => new Set(String(s).toLowerCase().replace(/<[^>]+>/g, ' ')
  .split(/[^a-z0-9.:/_-]+/).filter(w => w.length > 2 && !STOP.has(w)));

const content = await loadAllContent();
const flagged = [];
let total = 0;

for (const [certId, entry] of Object.entries(content)) {
  for (const { item, pack } of flatten(entry.questionPacks)) {
    if (!Array.isArray(item.options) || !Array.isArray(item.correctAnswers)) continue;
    total++;
    const expl = tokens(item.explanation);
    const score = o => [...tokens(o.text)].filter(w => expl.has(w)).length;
    const correct = new Set(item.correctAnswers);
    const keyed = item.options.filter(o => correct.has(o.id));
    const distractors = item.options.filter(o => !correct.has(o.id));
    if (!keyed.length || !distractors.length) continue;

    const bestKeyed = Math.max(...keyed.map(score));
    const worst = distractors.map(o => ({ id: o.id, text: o.text, s: score(o) })).sort((a, b) => b.s - a.s)[0];
    if (worst.s - bestKeyed >= MARGIN) {
      flagged.push({ certId, id: item.id, pack, keyed: [...correct].join(','), keyedScore: bestKeyed, rival: worst.id, rivalScore: worst.s, print: fingerprint(keyed, worst) });
    }
  }
}

flagged.sort((a, b) => (b.rivalScore - b.keyedScore) - (a.rivalScore - a.keyedScore));
const show = f => console.log(`${f.id.padEnd(18)} key=${f.keyed} (${f.keyedScore})  rival=${f.rival} (${f.rivalScore})  ${f.pack}`);

if (baselineFile && argv.includes('--update')) {
  const entries = flagged.map(f => [f.id, f.print]).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }));
  fs.writeFileSync(baselineFile, `${JSON.stringify({ margin: MARGIN, flagged: Object.fromEntries(entries) }, null, 2)}\n`);
  console.log(`${entries.length} flagged question(s) written to ${baselineFile}.`);
  process.exit(0);
}

if (baselineFile) {
  const baseline = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
  if (baseline.margin !== MARGIN) {
    console.error(`${baselineFile} was recorded with --margin ${baseline.margin}, not ${MARGIN}.`);
    process.exit(2);
  }
  const fresh = flagged.filter(f => baseline.flagged[f.id] !== f.print);
  const current = new Set(flagged.map(f => f.id));
  const resolved = Object.keys(baseline.flagged).filter(id => !current.has(id)).length;
  fresh.forEach(show);
  console.log(`${flagged.length} flagged · ${fresh.length} new · ${resolved} in the baseline no longer flagged.`);
  if (fresh.length) {
    console.log('Check each key above against its explanation. If the key is right, run: npm run audit:answers:update');
    process.exit(1);
  }
  process.exit(0);
}

flagged.forEach(show);
console.log(`\n${flagged.length} of ${total} questions have a distractor that matches the explanation more closely than the keyed answer (margin >= ${MARGIN}).`);
