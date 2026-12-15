/**
 * What counts as a templated placeholder, and what counts as the same question
 * asked twice. Shared by the app and, through scripts/lib/generator-signals.mjs,
 * by the content audits, so the two cannot disagree. Pure functions, no DOM.
 */

/** Content-free questions: the topic interpolated into boilerplate. */
export const BOILERPLATE = [
  /is evaluating .+ practices specifically regarding/i,
  /Operational Strategy \(Part \d+\)/i,
  /^Deploy native automation for /im,
  /^Implementing declarative automation and native policy guardrails/im,
  /best addresses requirement #\d+/i,
  /Comprehensive .*explanation for .*topic #\d+/i,
  /Optimal recommended solution/i,
  /^Option [A-F]:/m,
  /requirement #\d+/i
];

/** Content-free flashcards: one sentence with the topic dropped into it. */
export const CARD_TEMPLATE = [
  /^In [A-Z0-9-]+ \(.+\), how does .+ function and what architectural trade-offs/i,
  /establishes automated declarative workflows within/i,
  /(?:Topic|Concept|card) #\d+/i,
  /^(?:Detailed explanation|Mastery definition) for /i
];

const matches = (signals, text) => signals.some(re => re.test(text));

export function isTemplatedQuestion(q) {
  const text = [q.title, q.scenario, q.question, q.explanation, ...(q.options || []).map(o => o.text)].join('\n');
  return matches(BOILERPLATE, text);
}

export function isTemplatedCard(c) {
  return matches(CARD_TEMPLATE, `${c.front}\n${c.back}`);
}

/**
 * The questions a session may draw from. Templated ones assert nothing, so a score
 * that includes them says nothing about readiness. A bank made only of templated
 * questions is returned whole: an empty session helps nobody.
 */
export function quizPool(questions) {
  const real = questions.filter(q => !isTemplatedQuestion(q));
  return real.length ? real : questions;
}

/** Two questions with the same option set are variants of one item, whatever their framing. */
export function variantKey(q) {
  if (!q.options?.length) return `id:${q.id}`;
  return q.options.map(o => String(o.text).toLowerCase().replace(/\s+/g, ' ').trim()).sort().join('\u0000');
}

/**
 * Split `questions` into the first of each item and its later variants, in order.
 * Keys already in `seen` count as used, and every key kept is added to it.
 */
export function splitVariants(questions, seen = new Set()) {
  const fresh = [];
  const repeats = [];
  for (const q of questions) {
    const key = variantKey(q);
    if (seen.has(key)) repeats.push(q);
    else { seen.add(key); fresh.push(q); }
  }
  return { fresh, repeats };
}

/** Same questions, reordered so that repeats come only after every distinct item. */
export function distinctFirst(questions, seen) {
  const { fresh, repeats } = splitVariants(questions, seen);
  return [...fresh, ...repeats];
}
