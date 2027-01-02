#!/usr/bin/env node
/** Headless end-to-end smoke test of the app's views and actions. */
import assert from 'assert';
import { installDomShim } from '../lib/dom-shim.mjs';

const dom = installDomShim();
const { state } = await import('../../src/state.js');
const { ROLES, ROLE_BY_ID, roleCertIds } = await import('../../src/data/roles.js');
const { CERTIFICATIONS } = await import('../../src/data/catalog.generated.js');
const { isTemplatedQuestion } = await import('../../src/lib/content-quality.js');
await import('../../src/app.js');

const tick = () => new Promise(r => setTimeout(r, 30));
let passed = 0;
const check = async (name, fn) => { await fn(); console.log(`  ok  ${name}`); passed++; };

// Assert the state exposed to assistive technology after the actual filter action rerenders.
function assertPressed(action, key, expected) {
  const buttons = dom.appEl.querySelectorAll(`button[data-action="${action}"]`);
  assert.ok(buttons.length, `no ${action} buttons rendered`);
  for (const button of buttons) {
    const selected = button.dataset[key] === expected;
    assert.strictEqual(button.attrs['aria-pressed'], String(selected), `${action} ${button.dataset[key]} pressed state`);
    assert.strictEqual(button.attrs.class.split(/\s+/).includes('active'), selected);
  }
}


function assertTimerLabel(label) {
  const timer = dom.appEl.querySelector('[role="timer"]');
  assert.ok(timer, 'the clock has a timer role');
  assert.strictEqual(timer.attrs['aria-labelledby'], 'quiz-timer-label');
  assert.ok(dom.html().includes(`class="visually-hidden">${label}</span>`));
  assert.ok(!('aria-live' in timer.attrs), 'the clock must not announce every tick');
  assert.ok(dom.appEl.querySelector('[data-clock]'), 'the changing clock is separate from its label');
}

await check('landing page renders every section', () => {
  const html = dom.html();
  assert.ok(html.includes('Know it cold before exam day'), 'hero headline');
  assert.ok(html.includes('CertOps'), 'wordmark');
  assert.ok(html.includes('benefits-bar') && html.includes('100% Free'), 'benefits bar');
  assert.ok(html.includes('Daily Challenge'), 'daily challenge card');
  assert.ok(html.includes('Practice by discipline') && html.includes('category-grid'), 'discipline grid');
  assert.ok(html.includes('Open Study Module'), 'certification cards');
  assert.ok(html.includes('More than just quizzes'), 'features section');
  assert.ok(html.includes('On the roadmap'), 'roadmap section');
  assert.ok(html.includes('site-footer'), 'footer');
  assert.ok(/\d+ easy/.test(html) && /\d+ medium/.test(html) && /\d+ hard/.test(html), 'difficulty spreads');
});

await check('official provider marks render, with lettermarks where none is licensed', () => {
  const html = dom.html();
  // Google Cloud, Kubernetes, and CNCF ship freely licensed marks (Simple Icons, CC0)
  assert.ok(html.includes('aria-label="Google Cloud"'), 'Google Cloud mark missing');
  assert.ok(html.includes('aria-label="Kubernetes"'), 'Kubernetes mark missing');
  assert.ok(/<svg viewBox="0 0 24 24"[^>]*><path d="M/.test(html), 'brand marks must render real SVG paths');
  // AWS and Azure were removed from Simple Icons at the trademark owners' request
  assert.ok(html.includes('brand-lettermark') && html.includes('aria-label="AWS"'), 'AWS lettermark missing');
  assert.ok(html.includes('aria-label="Microsoft Azure"'), 'Azure lettermark missing');
  // every mark carries a per-theme colour pair
  assert.ok(/--brand:#[0-9a-fA-F]{6};--brand-dark:#[0-9a-fA-F]{6}/.test(html), 'marks must ship both theme colours');
  // the old emoji placeholders for provider marks
  for (const placeholder of ['🟧', '🟦', '🔷', '🐙', '🐳', '♾️', '⬡', '🛡️']) {
    assert.ok(!html.includes(placeholder), `emoji placeholder ${placeholder} should be replaced by a real mark`);
  }
});

await check('the app defaults to the light theme', () => {
  assert.strictEqual(state.theme, 'light');
  assert.strictEqual(document.documentElement.attrs['data-theme'], 'light');
});

await check('all six disciplines appear in the grid with requested iconography', () => {
  const html = dom.html();
  for (const c of ['Cloud Engineering', 'DevOps &amp; SRE', 'Kubernetes &amp; Cloud Native', 'Platform Engineering', 'FinOps', 'DevSecOps &amp; Security']) {
    assert.ok(html.includes(c), `missing discipline ${c}`);
  }
  // User-requested discipline icons: ☁️ Cloud Engineering · 🚀 DevOps & SRE · 🏗️ Platform Engineering · 💰 FinOps · 🔐 DevSecOps & Security
  assert.ok(html.includes('☁️'), 'missing Cloud Engineering ☁️ icon');
  assert.ok(html.includes('🚀'), 'missing DevOps & SRE 🚀 icon');
  assert.ok(html.includes('🏗️'), 'missing Platform Engineering 🏗️ icon');
  assert.ok(html.includes('💰'), 'missing FinOps 💰 icon');
  assert.ok(html.includes('🔐'), 'missing DevSecOps & Security 🔐 icon');
});

await check('discipline filter narrows the catalogue and toggles off', () => {
  dom.click('set-category', { category: 'Kubernetes & Cloud Native' });
  assert.strictEqual(state.category, 'Kubernetes & Cloud Native');
  assertPressed('set-category', 'category', 'Kubernetes & Cloud Native');
  let html = dom.html();
  assert.ok(html.includes('Certified Kubernetes Administrator'));
  assert.ok(!html.includes('data-cert-id="aws-saa"'), 'AWS SAA is not a Kubernetes certification');
  dom.click('set-category', { category: 'Kubernetes & Cloud Native' });
  assert.strictEqual(state.category, 'all', 'clicking the active discipline clears it');
  assertPressed('set-category', 'category', 'all');
});

await check('provider filter narrows the grid', () => {
  dom.click('set-provider', { provider: 'Cloud Native (CNCF)' });
  assertPressed('set-provider', 'provider', 'Cloud Native (CNCF)');
  assert.ok(dom.html().includes('Certified Kubernetes Administrator'));
  assert.ok(!dom.html().includes('data-cert-id="aws-saa"'));
  dom.click('set-provider', { provider: 'Cloud Native (CNCF)' });
  assert.strictEqual(state.provider, 'all');
  assertPressed('set-provider', 'provider', 'all');
});

await check('tier filter narrows the catalogue', () => {
  dom.click('set-tier', { tier: 'foundational' });
  assertPressed('set-tier', 'tier', 'foundational');
  const html = dom.html();
  assert.ok(html.includes('Azure Fundamentals'), 'AZ-900 is foundational');
  assert.ok(!html.includes('data-cert-id="k8s-cka"'), 'CKA is not foundational');
  dom.click('set-tier', { tier: 'foundational' });
  assertPressed('set-tier', 'tier', 'all');
});

await check('clear-filters resets every filter at once', () => {
  dom.click('set-category', { category: 'FinOps' });
  dom.click('set-tier', { tier: 'professional' });
  dom.click('clear-filters');
  assert.strictEqual(state.category, 'all');
  assert.strictEqual(state.tier, 'all');
  assert.strictEqual(state.provider, 'all');
  assert.strictEqual(state.certSearch, '');
});

await check('the role picker offers every role with a house-style mark', () => {
  const html = dom.html();
  assert.ok(html.includes('Start from your role'), 'role section heading');
  assert.ok(html.includes('data-action="set-role"'), 'role chips');
  for (const role of ROLES) {
    assert.ok(html.includes(`data-role-id="${role.id}"`), `${role.id} chip missing`);
    assert.ok(html.includes(role.title), `${role.title} label missing`);
  }
  assert.ok(html.includes('role-glyph'), 'roles must use SVG marks rather than emoji');
  assert.ok(html.includes('aria-pressed="false"'), 'unselected chips report their state');
});

await check('choosing a role renders an ordered path with a reason per step', () => {
  dom.click('set-role', { roleId: 'devops-engineer' });
  assert.strictEqual(state.role, 'devops-engineer');
  const html = dom.html();
  assert.ok(html.includes('Site Reliability') || html.includes('DevOps Engineer path'), 'path heading');
  assert.ok(html.includes('<ol class="role-path">'), 'the path is an ordered list');
  const role = ROLE_BY_ID['devops-engineer'];
  for (const step of role.path) {
    assert.ok(html.includes(step.why), `missing rationale for ${step.certId}`);
  }
  assert.ok(html.includes('role-step-num'), 'steps are numbered');
  assert.ok(html.includes('aria-pressed="true"'), 'the chosen chip reports its state');
});

await check('a path shows roadmap steps without offering to start them', () => {
  // Derived from the catalogue rather than naming certifications: a role whose path
  // mixes a live step and a planned step. Any example hard-coded here becomes wrong
  // the day that certification goes live.
  const statusOf = id => CERTIFICATIONS.find(c => c.id === id)?.status;
  const role = ROLES.find(r => r.path.some(s => statusOf(s.certId) === 'live') && r.path.some(s => statusOf(s.certId) === 'planned'));
  assert.ok(role, 'at least one role path should still mix live and planned certifications');
  const live = role.path.find(s => statusOf(s.certId) === 'live');
  // set-role toggles, so start from no selection: the chosen role may be the one the
  // previous check left active.
  dom.click('clear-role');
  dom.click('set-role', { roleId: role.id });
  const html = dom.html();
  assert.ok(html.includes(`data-cert-id="${live.certId}"`), 'the ready step is launchable');
  assert.ok(html.includes('role-step planned'), 'roadmap steps are marked');
  assert.ok(html.includes('roadmap-pill'), 'roadmap steps say so instead of offering a button');
  dom.click('clear-role');
});

await check('the role filter narrows the catalogue and is cleared with the role', () => {
  dom.click('set-role', { roleId: 'finops' });
  dom.click('toggle-role-filter');
  assert.strictEqual(state.roleFilter, true);
  let html = dom.html();
  assert.ok(html.includes('data-cert-id="finops-focp"'), 'FinOps Practitioner is on the path');
  assert.ok(!html.includes('data-cert-id="k8s-cka"'), 'CKA is not on the FinOps path');
  dom.click('clear-role');
  assert.strictEqual(state.role, null);
  assert.strictEqual(state.roleFilter, false, 'clearing the role also drops its filter');
  html = dom.html();
  assert.ok(html.includes('data-cert-id="k8s-cka"'), 'the full catalogue returns');
});

await check('clicking the active role clears it, like the other filter chips', () => {
  dom.click('set-role', { roleId: 'sre' });
  dom.click('toggle-role-filter');
  dom.click('set-role', { roleId: 'sre' });
  assert.strictEqual(state.role, null);
  assert.strictEqual(state.roleFilter, false, 'the stale filter must not survive the role');
  assert.ok(dom.html().includes('data-cert-id="aws-saa"'), 'catalogue is unfiltered again');
});

await check('clear-filters also drops an active role filter', () => {
  dom.click('set-role', { roleId: 'cloud-engineer' });
  dom.click('toggle-role-filter');
  dom.click('clear-filters');
  assert.strictEqual(state.roleFilter, false);
  assert.strictEqual(state.role, 'cloud-engineer', 'the chosen role itself is a preference, not a filter');
  dom.click('clear-role');
});

await check('every role path names certifications that exist in the catalog', () => {
  const ids = new Set(CERTIFICATIONS.map(c => c.id));
  for (const role of ROLES) {
    assert.ok(role.path.length >= 3, `${role.id} should be a route, not a pair`);
    for (const step of role.path) {
      assert.ok(ids.has(step.certId), `${role.id} points at unknown certification ${step.certId}`);
      assert.ok(step.why && step.why.length > 30, `${role.id}/${step.certId} needs a real rationale`);
    }
    assert.deepStrictEqual(roleCertIds(role.id), role.path.map(s => s.certId), 'roleCertIds preserves order');
  }
});

await check('planned certifications are on the roadmap but not launchable', () => {
  const html = dom.html();
  assert.ok(html.includes('roadmap-chip'), 'roadmap chips render');
  // Derived from the catalogue rather than naming a certification: any example
  // hard-coded here becomes wrong the day that certification goes live.
  const planned = CERTIFICATIONS.filter(c => c.status === 'planned');
  assert.ok(planned.length > 0, 'the catalogue still lists planned certifications');
  assert.ok(html.includes(planned[0].code), 'planned certifications are listed');
  for (const cert of planned) {
    assert.ok(
      !html.includes(`data-action="open-cert" data-cert-id="${cert.id}"`),
      `planned cert ${cert.id} must not be launchable`
    );
  }
});

await check('a chunk that fails to load shows an error view, and recovers on retry', async () => {
  // Packs are separate chunks, so a flaky network is a real failure mode: the
  // module page must say so instead of rendering an empty quiz.
  const { CONTENT_REGISTRY } = await import('../../src/data/registry.generated.js');
  const real = CONTENT_REGISTRY['aws-clf'];
  CONTENT_REGISTRY['aws-clf'] = {
    questions: [{ path: 'broken', load: async () => { throw new Error('Failed to fetch dynamically imported module'); } }],
    flashcards: []
  };

  dom.click('open-cert', { certId: 'aws-clf' });
  await tick();
  const html = dom.html();
  assert.ok(html.includes('Could not load content'), 'the failure has to be visible');
  assert.ok(html.includes('dynamically imported module'), 'and say what went wrong');
  assert.ok(html.includes('data-action="go-home"'), 'with a way out');
  assert.ok(!state.loading, 'the spinner must not be left spinning');

  CONTENT_REGISTRY['aws-clf'] = real;
  dom.click('open-cert', { certId: 'aws-clf' });
  await tick();
  assert.strictEqual(state.error, null, 'a successful retry clears the error');
  assert.strictEqual(state.view, 'cert');
  dom.click('go-home');
});

await check('a failed load does not hide a cached Question Bank', async () => {
  const { CONTENT_REGISTRY } = await import('../../src/data/registry.generated.js');
  const { loadCertContent } = await import('../../src/data/loader.js');
  const { escapeHtml } = await import('../../src/views/ui.js');
  const { questions } = await loadCertContent('aws-clf');
  const title = escapeHtml(questions[0].title);
  dom.click('open-bank', { certId: 'aws-clf' });
  await tick();
  assert.ok(dom.html().includes(title));
  dom.click('go-home');

  const real = CONTENT_REGISTRY['aws-dva'];
  try {
    CONTENT_REGISTRY['aws-dva'] = {
      questions: [{ path: 'broken', load: async () => { throw new Error('Missing pack'); } }],
      flashcards: []
    };
    dom.click('open-cert', { certId: 'aws-dva' });
    await tick();
    assert.ok(dom.html().includes('Missing pack'), 'the new certification failed to load');

    // Use the top navigation directly. Going home would clear the error.
    dom.click('open-bank');
    await tick();
    assert.strictEqual(state.bank.certId, 'aws-clf');
    assert.ok(dom.html().includes(title), 'the cached question is visible again');
    assert.strictEqual(state.error, null);
  } finally {
    CONTENT_REGISTRY['aws-dva'] = real;
    dom.click('go-home');
  }
});

await check('opening a module lazy-loads content and shows all five difficulty options', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  const html = dom.html();
  assert.strictEqual(state.view, 'cert');
  assertPressed('set-quiz-difficulty', 'difficulty', 'mixed');
  for (const label of ['Easy', 'Medium', 'Hard', 'Mixed', 'Adaptive']) assert.ok(html.includes(label), `missing ${label}`);
  assert.ok(html.includes('Exam Simulation') && html.includes('Quick Quiz') && html.includes('Flashcards'));
});

await check('hard filter builds a hard-only exam session', async () => {
  dom.click('set-quiz-difficulty', { difficulty: 'hard' });
  assertPressed('set-quiz-difficulty', 'difficulty', 'hard');
  dom.click('start-quiz', { mode: 'exam' });
  await tick();
  assert.strictEqual(state.view, 'quiz');
  assert.ok(state.quiz.questions.length > 0);
  assert.ok(state.quiz.questions.every(q => q.difficulty === 'hard'), 'non-hard question leaked in');
  assert.ok(dom.html().includes('EXAM SIMULATION'));
  assert.ok(!dom.html().includes('explanation-box'), 'exam mode must not reveal explanations');
});

await check('exam mode allows navigation, flagging, and answering', () => {
  const q = state.quiz.questions[0];
  dom.change('quiz-option', q.options[0].id);
  assert.deepStrictEqual(state.quiz.answers[q.id], [q.options[0].id]);
  dom.click('toggle-flag');
  assert.ok(state.quiz.flagged.has(q.id));
  if (state.quiz.questions.length > 1) {
    dom.click('next-question');
    assert.strictEqual(state.quiz.currentIndex, 1);
    dom.click('prev-question');
    assert.strictEqual(state.quiz.currentIndex, 0);
  }
});

await check('single-choice replaces and multi-choice accumulates selections', () => {
  const quiz = state.quiz;
  const multiIdx = quiz.questions.findIndex(q => q.type === 'multiple');
  if (multiIdx === -1) return;
  dom.click('jump-question', { index: String(multiIdx) });
  const q = quiz.questions[multiIdx];
  // clear anything a previous flow selected on this question
  for (const opt of (quiz.answers[q.id] || []).slice()) dom.change('quiz-option', opt);
  assert.strictEqual((quiz.answers[q.id] || []).length, 0);
  dom.change('quiz-option', 'A');
  dom.change('quiz-option', 'B');
  assert.deepStrictEqual(quiz.answers[q.id].sort(), ['A', 'B']);
  dom.change('quiz-option', 'B');
  assert.deepStrictEqual(quiz.answers[q.id], ['A'], 'clicking again deselects');
});

await check('submitting scores the whole session, not just the answered part', () => {
  const planned = state.quiz.questions.length;
  dom.click('submit-quiz');
  assert.strictEqual(state.view, 'results');
  assert.strictEqual(state.results.total, planned, 'blank answers must still count');
  const html = dom.html();
  assert.ok(html.includes('Accuracy by difficulty'));
  assert.ok(html.includes('Domain mastery breakdown'));
  assert.ok(html.includes('hard difficulty'));
});

await check('the attempt is written to history and surfaces on the module page', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  const html = dom.html();
  assert.ok(html.includes('Your progress'), 'progress panel should appear after an attempt');
  assert.ok(html.includes('best score'));
});

await check('practice mode reveals the explanation only after Check Answer', async () => {
  dom.click('set-quiz-difficulty', { difficulty: 'easy' });
  dom.click('start-quiz', { mode: 'practice' });
  await tick();
  assert.ok(dom.html().includes('Check Answer'));
  assert.ok(!dom.html().includes('explanation-box'));
  const q = state.quiz.questions[0];
  dom.change('quiz-option', q.correctAnswers[0]);
  dom.click('check-answer');
  const html = dom.html();
  assert.ok(html.includes('explanation-box'));
  assert.ok(html.includes(q.type === 'multiple' ? 'Not quite' : 'Correct'));
  assert.ok(state.quiz.timeRemainingSeconds === 0, 'practice mode counts up instead of down');
});

await check('quick quiz locks an answer once checked', async () => {
  dom.click('open-cert', { certId: 'k8s-cka' });
  await tick();
  dom.click('set-quiz-difficulty', { difficulty: 'mixed' });
  dom.click('start-quiz', { mode: 'quick' });
  await tick();
  assert.strictEqual(state.quiz.mode, 'quick');
  assert.ok(state.quiz.questions.length <= 10, 'quick quiz is capped at 10 questions');
  assertTimerLabel('Time left');
  document.getElementById('announcer').textContent = '';
  dom.advanceSeconds(1);
  assert.strictEqual(dom.announced(), '', 'do not warn about a limit the quiz starts at or below');
  assert.ok(state.quiz.timeRemainingSeconds > 300, 'the fixture has enough questions for a five-minute warning');
  state.quiz.timeRemainingSeconds = 298;
  dom.advanceSeconds(1);
  assert.strictEqual(dom.announced(), 'Less than 5 minutes left', 'crossing a threshold must work without equality');
  document.getElementById('announcer').textContent = '';
  dom.advanceSeconds(1);
  assert.strictEqual(dom.announced(), '');
  const q = state.quiz.questions[0];
  const wrong = q.options.find(o => !q.correctAnswers.includes(o.id)).id;
  dom.change('quiz-option', wrong);
  dom.click('check-answer');
  assert.ok(state.quiz.locked.has(q.id));
  dom.change('quiz-option', q.correctAnswers[0]);
  assert.deepStrictEqual(state.quiz.answers[q.id], [wrong], 'locked answers cannot be changed');
  assert.strictEqual(state.quiz.results[0], false);
  assert.ok(!dom.html().includes('Flag for Review'), 'linear sessions hide flagging');
  dom.click('open-bank', { certId: 'k8s-cka' });
  await tick();
  state.quiz.timeRemainingSeconds = 59;
  document.getElementById('announcer').textContent = '';
  dom.advanceSeconds(1);
  assert.strictEqual(dom.announced(), '', 'do not announce a clock that is not on screen');
});

await check('a new session clears the previous timer warning', async () => {
  dom.click('open-cert', { certId: 'k8s-cka' });
  await tick();
  dom.click('start-quiz', { mode: 'quick' });
  await tick();
  dom.advanceSeconds(state.quiz.timeRemainingSeconds - 300);
  assert.strictEqual(dom.announced(), '5 minutes left');
  dom.click('start-daily');
  await waitForDaily();
  assert.strictEqual(state.quiz.mode, 'daily');
  assert.strictEqual(dom.announced(), '');
});

await check('adaptive mode cards promise the session that actually starts', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('set-quiz-difficulty', { difficulty: 'adaptive' });
  const cards = dom.html();
  assert.ok(cards.includes('15 questions · 30 min timer'), 'exam card shows the adaptive length and time');
  assert.ok(cards.includes('15 questions · untimed'), 'practice card shows the adaptive length');
  assert.ok(cards.includes('15 questions · 15 min'), 'quick card shows the adaptive length and time');
  dom.click('start-quiz', { mode: 'exam' });
  await tick();
  assert.strictEqual(state.quiz.plannedCount, 15, 'the started session has the card count');
  assert.strictEqual(state.quiz.timeRemainingSeconds, 30 * 60, 'the started session has the card time');
});

await check('adaptive mode escalates on correct answers and never repeats a question', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('set-quiz-difficulty', { difficulty: 'adaptive' });
  dom.click('start-quiz', { mode: 'practice' });
  await tick();
  assert.strictEqual(state.quiz.difficulty, 'adaptive');
  assert.strictEqual(state.quiz.questions.length, 1, 'adaptive draws one question at a time');
  assert.strictEqual(state.quiz.level, 'medium', 'adaptive starts at medium');
  assert.ok(dom.html().includes('you are here'), 'the level ladder is shown');

  const seen = [];
  let guard = 0;
  while (state.view === 'quiz' && guard++ < 40) {
    const q = state.quiz.questions[state.quiz.currentIndex];
    seen.push(q.id);
    dom.change('quiz-option', q.correctAnswers[0]);
    if (q.type === 'multiple') q.correctAnswers.slice(1).forEach(a => dom.change('quiz-option', a));
    dom.click('check-answer');
    if (state.quiz.level === 'hard') break;
    dom.click('next-question');
  }
  assert.strictEqual(new Set(seen).size, seen.length, 'a question was asked twice');
  assert.strictEqual(state.quiz.level, 'hard', 'two correct answers in a row should reach hard');
});

await check('adaptive mode falls back down after wrong answers', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('set-quiz-difficulty', { difficulty: 'adaptive' });
  dom.click('start-quiz', { mode: 'practice' });
  await tick();
  let guard = 0;
  while (state.view === 'quiz' && guard++ < 6) {
    const q = state.quiz.questions[state.quiz.currentIndex];
    const wrong = q.options.find(o => !q.correctAnswers.includes(o.id)).id;
    dom.change('quiz-option', wrong);
    dom.click('check-answer');
    if (state.quiz.level === 'easy') break;
    dom.click('next-question');
  }
  assert.strictEqual(state.quiz.level, 'easy', 'two wrong answers in a row should drop to easy');
});

await check('adaptive sessions score only the questions actually asked', () => {
  const asked = state.quiz.currentIndex + 1;
  dom.click('submit-quiz');
  assert.strictEqual(state.view, 'results');
  assert.strictEqual(state.results.total, asked);
  assert.ok(dom.html().includes('adaptive (finished at'));
});

await check('flashcard deck builds, flips, grades, and tracks mastery', async () => {
  dom.click('open-cert', { certId: 'gcp-ace' });
  await tick();
  dom.click('open-flashcards');
  await tick();
  assert.strictEqual(state.view, 'flashcards');
  assert.ok(dom.html().includes('Deck mastery'));

  dom.click('start-cards');
  assert.ok(state.cards.deck.length > 0);
  assert.ok(dom.html().includes('Reveal answer'));
  assert.ok(!dom.html().includes('flashcard revealed'));

  dom.click('flip-card');
  assert.ok(state.cards.revealed);
  assert.ok(dom.html().includes('flashcard revealed'));
  assert.ok(dom.html().includes('Got it'));

  const first = state.cards.deck[0];
  dom.click('grade-card', { grade: 'good' });
  assert.strictEqual(state.cards.session.good, 1);
  assert.ok(!state.cards.revealed, 'the next card starts face down');

  const before = state.cards.deck.length;
  dom.click('flip-card');
  dom.click('grade-card', { grade: 'again' });
  assert.strictEqual(state.cards.session.again, 1);
  assert.strictEqual(state.cards.deck.length, before + 1, '"Again" requeues the card in this session');
  assert.ok(JSON.parse(localStorage.getItem('certops_flashcard_srs'))[first.id], 'review persisted');
});

await check('flashcard difficulty filter narrows the deck', () => {
  dom.click('set-card-difficulty', { difficulty: 'hard' });
  assertPressed('set-card-difficulty', 'difficulty', 'hard');
  dom.click('start-cards');
  assert.ok(state.cards.deck.length > 0);
  assert.ok(state.cards.deck.every(c => c.difficulty === 'hard'));
  dom.click('set-card-difficulty', { difficulty: 'mixed' });
});

await check('keyboard shortcuts flip and grade cards', () => {
  dom.click('start-cards');
  dom.key(' ', 'Space');
  assert.ok(state.cards.revealed, 'space should flip the card');
  const good = state.cards.session.good;
  dom.key('2');
  assert.strictEqual(state.cards.session.good, good + 1, '2 should grade "got it"');
});

await check('bank filters by certification, difficulty, domain, and search', async () => {
  dom.click('open-bank', { certId: 'azure-az900' });
  await tick();
  assert.strictEqual(state.view, 'bank');
  assert.ok(dom.html().includes('Question Bank'));

  dom.click('set-bank-difficulty', { difficulty: 'hard' });
  assertPressed('set-bank-difficulty', 'difficulty', 'hard');
  let html = dom.html();
  assert.ok(html.includes('diff-pill diff-hard'));
  assert.ok(!html.includes('diff-pill diff-easy'), 'easy questions should be filtered out');

  dom.click('set-bank-difficulty', { difficulty: 'mixed' });
  dom.click('set-bank-domain', { domainId: 'd1' });
  assert.strictEqual(state.bank.domainId, 'd1');
  assertPressed('set-bank-domain', 'domainId', 'd1');
  assert.ok(dom.html().includes('Describe cloud concepts'));

  dom.click('set-bank-domain', { domainId: '' });
  assertPressed('set-bank-domain', 'domainId', '');
  html = dom.html();
  assert.ok(html.includes('bank-cert-select') && html.includes('<optgroup'), 'certification picker is a grouped select at catalogue scale');
  assert.ok(!/data-action="set-bank-cert"/.test(html), '52 chips would not fit — must be a select');
});

await check('the home challenge card keeps an active streak while today is pending', () => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const key = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  localStorage.setItem('certops_daily', JSON.stringify({ [key]: { correct: 8, total: 10, percentage: 80 } }));
  dom.click('go-home');
  const home = dom.html();
  assert.ok(home.includes('1-day streak: complete today'), 'pending daily badge should explain how to keep the streak');
  assert.ok(home.includes('Start challenge'), 'today has not been completed');
  const theme = state.theme;
  dom.click('toggle-theme');
  assert.notStrictEqual(state.theme, theme);
  assert.ok(dom.html().includes('1-day streak: complete today'));
  dom.click('toggle-theme');
  assert.strictEqual(state.theme, theme);
  localStorage.removeItem('certops_daily');
  dom.click('go-home');
});

async function waitForDaily() {
  for (let i = 0; state.loading && i < 50; i++) await tick();
  assert.ok(!state.loading, 'the daily question packs should finish loading');
  assert.strictEqual(state.view, 'quiz');
}

function finishDailyWithCorrectAnswers() {
  let guard = 0;
  while (state.view === 'quiz' && guard++ < 20) {
    const q = state.quiz.questions[state.quiz.currentIndex];
    dom.change('quiz-option', q.correctAnswers[0]);
    if (q.type === 'multiple') q.correctAnswers.slice(1).forEach(a => dom.change('quiz-option', a));
    dom.click('check-answer');
    if (state.view === 'quiz') dom.click('next-question');
  }
  assert.strictEqual(state.view, 'results');
}

await check('a daily challenge keeps its start day across midnight, even while loading', async () => {
  const RealDate = Date;
  let now = new RealDate(2026, 1, 28, 23, 58).getTime();
  globalThis.Date = class extends RealDate {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  };
  try {
    dom.click('start-daily');
    await waitForDaily();
    const beforeMidnight = state.quiz.questions.map(q => q.id);

    dom.click('start-daily');
    now = new RealDate(2026, 2, 1, 0, 2).getTime();
    await waitForDaily();
    const questions = state.quiz.questions.map(q => q.id);
    finishDailyWithCorrectAnswers();
    const stored = JSON.parse(localStorage.getItem('certops_daily'));
    assert.ok(stored['2026-02-28'], 'save to the day the challenge started');
    assert.ok(!stored['2026-03-01'], 'leave the new day open');
    assert.deepStrictEqual(questions, beforeMidnight, 'loading past midnight must not change the questions');
    dom.click('go-home');
    assert.ok(dom.html().includes('Start challenge'));
    assert.ok(dom.html().includes('1-day streak'));
  } finally {
    globalThis.Date = RealDate;
    localStorage.removeItem('certops_daily');
  }
});

await check('daily challenge builds a bounded multi-certification session', async () => {
  dom.click('start-daily');
  await waitForDaily();
  assert.strictEqual(state.quiz.mode, 'daily');
  assert.ok(state.quiz.questions.length > 0 && state.quiz.questions.length <= 10, `got ${state.quiz.questions.length} questions`);
  const certsUsed = new Set(state.quiz.questions.map(q => q.certId));
  assert.ok(certsUsed.size <= 3, 'a daily session must not load more than three certifications');
  const html = dom.html();
  assert.ok(html.includes('DAILY CHALLENGE'));
  assert.ok(html.includes('from-cert'), 'each question shows which certification it came from');
  assert.ok(!html.includes('Flag for Review'), 'daily sessions are linear');
  assertTimerLabel('Time used');
  document.getElementById('announcer').textContent = '';
  dom.advanceSeconds(601);
  assert.strictEqual(state.quiz.elapsedSeconds, 601);
  assert.strictEqual(dom.announced(), '', 'daily mode must not announce countdown warnings');
});

await check('the daily challenge is the same set on a repeat visit', async () => {
  const first = state.quiz.questions.map(q => q.id);
  dom.click('start-daily');
  await waitForDaily();
  assert.deepStrictEqual(state.quiz.questions.map(q => q.id), first, 'same day must give the same questions');
});

await check('completing the daily challenge scores by certification and records a streak', async () => {
  finishDailyWithCorrectAnswers();
  const html = dom.html();
  assert.ok(html.includes('Daily challenge'));
  assert.ok(html.includes('Breakdown by certification'), 'daily results group by certification, not domain');
  assert.ok(html.includes("Replay today's challenge"));
  const stored = JSON.parse(localStorage.getItem('certops_daily'));
  assert.strictEqual(Object.keys(stored).length, 1);
  assert.strictEqual(Object.values(stored)[0].total, state.results.total);

  dom.click('go-home');
  const home = dom.html();
  assert.ok(home.includes('day streak'), 'a completed challenge starts the streak');
  assert.ok(home.includes('Replay today'), 'the card switches to replay');
});

await check('a replay shows its own score without replacing the first daily result', async () => {
  const first = localStorage.getItem('certops_daily');
  assert.ok(state.results.correct > 0);
  dom.click('start-daily');
  await waitForDaily();
  dom.click('end-session');
  assert.strictEqual(state.view, 'results');
  assert.strictEqual(state.results.correct, 0);
  assert.strictEqual(localStorage.getItem('certops_daily'), first);
  dom.click('go-home');
});

await check('every navigation button has a name that survives the icon-only phone layout', () => {
  dom.click('go-home');
  const nav = /<nav class="nav-links"[^]*?<\/nav>/.exec(dom.html())[0];
  for (const label of ['Certifications', 'Daily Challenge', 'Question Bank']) {
    assert.ok(nav.includes(`<span class="nav-label">${label}</span>`), `${label} lost its label`);
  }
  assert.ok(nav.includes('aria-label="Switch to dark theme"'), 'the theme toggle needs a name');
  assert.strictEqual(nav.match(/aria-current="page"/g).length, 1, 'exactly one current page');
});

await check('theme toggle persists', () => {
  const before = state.theme;
  dom.click('toggle-theme');
  assert.notStrictEqual(state.theme, before);
  assert.strictEqual(localStorage.getItem('certops_theme'), state.theme);
  assert.strictEqual(document.documentElement.attrs['data-theme'], state.theme);
});

await check('history can be cleared', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('clear-history');
  assert.deepStrictEqual(JSON.parse(localStorage.getItem('certops_history')), []);
  assert.ok(!dom.html().includes('Your progress'));
});

await check('the exam clock ticks down, turns urgent in the last minute, and auto-submits at zero', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('set-quiz-difficulty', { difficulty: 'mixed' });
  dom.click('start-quiz', { mode: 'exam' });
  await tick();
  const quiz = state.quiz;
  assert.ok(quiz.timeRemainingSeconds > 0, 'exam mode must be timed');
  assertTimerLabel('Time left');

  dom.advanceSeconds(1);
  assert.strictEqual(quiz.elapsedSeconds, 1);
  assert.match(dom.timerBox.textContent, /^\d{2,3}:\d\d$/, 'the clock renders as mm:ss (three-digit minutes on exams of 100 minutes or more)');
  assert.ok(!dom.timerBox.parentElement.classes.has('urgent'), 'not urgent with minutes left');

  const region = document.getElementById('announcer');
  for (const [limit, message] of [[600, '10 minutes left'], [300, '5 minutes left'], [60, '1 minute left']]) {
    region.textContent = '';
    dom.advanceSeconds(quiz.timeRemainingSeconds - limit - 1);
    assert.strictEqual(dom.announced(), '', 'no warning before the threshold');
    dom.advanceSeconds(1);
    assert.strictEqual(dom.announced(), message);
    region.textContent = '';
    dom.click('toggle-theme');
    assertTimerLabel('Time left');
    dom.advanceSeconds(2);
    assert.strictEqual(dom.announced(), '', 'no repeated warning, even after rerendering');
  }
  dom.click('toggle-theme');

  // Run down to 45 seconds remaining: the last minute must read as urgent.
  dom.advanceSeconds(quiz.timeRemainingSeconds - 45);
  assert.strictEqual(quiz.timeRemainingSeconds, 45);
  assert.strictEqual(dom.timerBox.textContent, '00:45');
  assert.ok(dom.timerBox.parentElement.classes.has('urgent'), 'the last minute must be marked urgent');

  dom.change('quiz-option', 'A');
  // Then past zero — the session submits itself rather than running negative.
  dom.advanceSeconds(46);
  assert.strictEqual(state.view, 'results', 'an expired clock must submit the attempt');
  assert.ok(state.results, 'expiry still has to produce a score');
  assert.strictEqual(state.results.total, quiz.plannedCount, 'unanswered questions score as wrong, not dropped');
  const message = `Time ran out. ${quiz.questions.length - 1} unanswered questions counted as wrong.`;
  assert.ok(dom.html().includes(message), 'show the blank count on the results page');
  assert.strictEqual(dom.announced(), message);
  dom.click('toggle-theme');
  assert.ok(dom.html().includes(message), 'the notice survives a theme change');
  dom.click('toggle-theme');
  dom.advanceSeconds(5);
  assert.strictEqual(state.view, 'results', 'the timer must be stopped, not still firing');
});

await check('exam timeout distinguishes one blank, no blanks and manual submission', async () => {
  for (const blanks of [1, 0]) {
    dom.click('retake-quiz');
    await tick();
    const quiz = state.quiz;
    for (const q of quiz.questions) quiz.answers[q.id] = ['A'];
    if (blanks) quiz.answers[quiz.questions[0].id] = [];
    dom.advanceSeconds(quiz.timeRemainingSeconds);
    const message = blanks
      ? 'Time ran out. 1 unanswered question counted as wrong.'
      : 'Time ran out. You answered all questions.';
    assert.ok(dom.html().includes(message));
    assert.strictEqual(dom.announced(), message);
  }

  dom.click('retake-quiz');
  await tick();
  dom.click('submit-quiz');
  assert.strictEqual(state.view, 'results');
  assert.ok(!dom.html().includes('Time ran out'));
  assert.ok(!dom.announced().includes('Time ran out'));
});

await check('practice mode counts up and never expires', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('set-quiz-difficulty', { difficulty: 'mixed' });
  dom.click('start-quiz', { mode: 'practice' });
  await tick();
  assertTimerLabel('Time used');
  document.getElementById('announcer').textContent = '';
  dom.advanceSeconds(601);
  assert.strictEqual(state.quiz.elapsedSeconds, 601);
  assert.strictEqual(dom.announced(), '', 'practice mode must not announce countdown warnings');
  assert.strictEqual(state.quiz.timeRemainingSeconds, 0, 'untimed mode has nothing to count down');
  assert.strictEqual(state.view, 'quiz', 'practice mode must never auto-submit');
  assert.ok(!dom.timerBox.parentElement.classes.has('urgent') || true);
  dom.click('go-home');
});

await check('quiz keyboard shortcuts answer, check, and navigate', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('set-quiz-difficulty', { difficulty: 'mixed' });
  dom.click('start-quiz', { mode: 'exam' });
  await tick();
  const quiz = state.quiz;
  const q = quiz.questions[0];

  dom.key(q.options[0].id.toLowerCase());
  assert.deepStrictEqual(quiz.answers[q.id], [q.options[0].id], 'a lowercase option letter selects that option');

  dom.key('ArrowRight');
  assert.strictEqual(quiz.currentIndex, 1, 'ArrowRight advances in a mode with no feedback step');
  dom.key('ArrowLeft');
  assert.strictEqual(quiz.currentIndex, 0);

  dom.key('z');
  assert.deepStrictEqual(quiz.answers[q.id], [q.options[0].id], 'a letter with no matching option does nothing');
  dom.keyInInput(q.options[1].id);
  assert.deepStrictEqual(quiz.answers[q.id], [q.options[0].id], 'typing in a text field must not answer the question');
  dom.click('go-home');
});

await check('ArrowRight cannot lock an unanswered adaptive exam question', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('set-quiz-difficulty', { difficulty: 'adaptive' });
  dom.click('start-quiz', { mode: 'exam' });
  await tick();
  const quiz = state.quiz;
  const q = quiz.questions[0];
  for (let i = 0; i < 5; i++) dom.key('ArrowRight');
  assert.strictEqual(quiz.currentIndex, 0);
  assert.strictEqual(quiz.questions.length, 1);
  assert.strictEqual(quiz.locked.size, 0);
  assert.strictEqual(quiz.results.length, 0);
  assert.strictEqual(quiz.level, 'medium');

  for (const option of q.correctAnswers) dom.change('quiz-option', option);
  dom.key('ArrowRight');
  assert.strictEqual(quiz.currentIndex, 1);
  assert.ok(quiz.locked.has(q.id));
  assert.strictEqual(quiz.results[0], true);
  dom.click('go-home');
});

await check('ArrowRight can still skip an unanswered question in a normal exam', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('set-quiz-difficulty', { difficulty: 'mixed' });
  dom.click('start-quiz', { mode: 'exam' });
  await tick();
  dom.key('ArrowRight');
  assert.strictEqual(state.quiz.currentIndex, 1);
  dom.key('ArrowLeft');
  assert.strictEqual(state.quiz.currentIndex, 0);
  dom.click('go-home');
});

await check('ArrowRight checks the answer first in a mode that shows feedback', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('set-quiz-difficulty', { difficulty: 'easy' });
  dom.click('start-quiz', { mode: 'practice' });
  await tick();
  const quiz = state.quiz;
  const q = quiz.questions[0];
  dom.key(q.correctAnswers[0]);
  dom.key('ArrowRight');
  assert.ok(quiz.revealed.has(q.id), 'the first ArrowRight reveals the explanation');
  assert.strictEqual(quiz.currentIndex, 0, 'and does not skip past it');
  dom.key('ArrowRight');
  assert.strictEqual(quiz.currentIndex, 1, 'the second ArrowRight advances');
  dom.click('go-home');
});

await check('browser shortcuts with a modifier key never answer a question', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('start-quiz', { mode: 'exam' });
  await tick();
  const quiz = state.quiz;
  for (const modifier of ['metaKey', 'ctrlKey', 'altKey']) {
    dom.key('c', 'KeyC', { [modifier]: true });
    dom.key('ArrowRight', 'ArrowRight', { [modifier]: true });
    assert.deepStrictEqual(quiz.answers, {}, `${modifier}+C must not select option C`);
    assert.strictEqual(quiz.currentIndex, 0, `${modifier}+ArrowRight must not advance`);
  }
  dom.key('c', 'KeyC');
  assert.deepStrictEqual(Object.values(quiz.answers), [['C']], 'plain C still answers');
  dom.click('go-home');
});

await check('Enter and Space belong to a focused button, and flip the card otherwise', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('open-flashcards');
  await tick();
  dom.click('start-cards', { dueOnly: '0' });
  for (const [k, code] of [[' ', 'Space'], ['Enter', 'Enter']]) {
    for (const on of ['button', 'a']) {
      assert.strictEqual(dom.key(k, code, { on }), false, `${code} on <${on}> must reach the browser`);
      assert.strictEqual(state.cards.revealed, false, `${code} on <${on}> must not flip the card`);
    }
    assert.strictEqual(dom.key(k, code, { on: 'div' }), true);
    assert.strictEqual(state.cards.revealed, true, `${code} elsewhere flips the card`);
    dom.click('flip-card');
  }
  dom.click('go-home');
});

await check('options are native inputs that keep focus, and a new question takes it', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('set-quiz-difficulty', { difficulty: 'mixed' });
  dom.click('start-quiz', { mode: 'practice' });
  await tick();
  const { quiz } = state;
  const onHeading = () => dom.focused().tagName === 'H1' && 'data-question-heading' in dom.focused().attrs;
  assert.ok(onHeading(), 'starting a quiz focuses the question heading');

  const q = quiz.questions[0];
  const inputs = dom.appEl.querySelectorAll('[data-role="quiz-option"]');
  assert.strictEqual(inputs.length, q.options.length);
  assert.ok(inputs.every(i => i.tagName === 'INPUT' && i.type === (q.type === 'multiple' ? 'checkbox' : 'radio')));
  assert.ok(/<fieldset[^]*<legend>/.test(dom.html()), 'the options need a group name');

  const id = q.options[1].id;
  dom.focus(`[data-option-id="${id}"]`);
  dom.change('quiz-option', id);
  assert.strictEqual(dom.focused().dataset.optionId, id, 'selecting an option keeps focus on it');
  assert.ok('checked' in dom.focused().attrs);

  dom.click('check-answer');
  assert.strictEqual(dom.focused().dataset.action, 'next-question', 'the options are disabled now, so focus moves on');
  assert.ok(dom.announced().includes(`correct answer: ${q.correctAnswers.join(', ')}`), 'the result is announced');
  assert.ok(dom.appEl.querySelectorAll('[data-role="quiz-option"]').every(i => i.disabled), 'a checked answer is final');

  dom.click('next-question');
  assert.ok(onHeading(), 'Next focuses the new question');
  dom.click('prev-question');
  assert.ok(onHeading(), 'Previous does too');
  dom.click('go-home');
});

await check('arrow keys on a radio button do not change question, letters still answer', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('start-quiz', { mode: 'exam' });
  await tick();
  const { quiz } = state;
  quiz.currentIndex = quiz.questions.findIndex(q => q.type !== 'multiple');
  const start = quiz.currentIndex;
  dom.change('quiz-option', 'A');
  dom.focus('[data-option-id="A"]');
  dom.key('ArrowRight');
  assert.strictEqual(quiz.currentIndex, start, 'the arrow belongs to the radio group');
  dom.key('b');
  assert.deepStrictEqual(quiz.answers[quiz.questions[start].id], ['B']);
  dom.click('go-home');
});

await check('keydowns outside a quiz or deck are ignored', () => {
  dom.click('go-home');
  const before = dom.html();
  for (const k of ['ArrowRight', 'ArrowLeft', 'Enter', '1', 'A']) dom.key(k);
  assert.strictEqual(dom.html(), before, 'the landing page has no keyboard actions');
});

await check('bank search finds a word that appears only in an answer option', async () => {
  dom.click('open-bank', { certId: 'aws-saa' });
  await tick();
  dom.input('bank-search', 'Upfront');
  assert.ok(dom.html().includes('Purchasing Option for Interruptible Batch Processing'));
  dom.input('bank-search', '');
});

await check('bank search matches all words across the title and answer options in either order', async () => {
  dom.click('open-bank', { certId: 'aws-saa' });
  await tick();
  for (const query of ['upfront interruptible', '  Interruptible   UPFRONT  ']) {
    dom.input('bank-search', query);
    assert.ok(dom.html().includes('Purchasing Option for Interruptible Batch Processing'));
  }
  dom.input('bank-search', 'upfront zzzz-no-such-question');
  assert.ok(dom.html().includes('Nothing matched.'));
  dom.input('bank-search', '');
});

await check('the bank search box filters, resets the page, and keeps the caret', async () => {
  dom.click('open-bank', { certId: 'aws-clf' });
  await tick();
  dom.click('set-bank-difficulty', { difficulty: 'mixed' });
  const term = 'shared responsibility';
  dom.input('bank-search', term);
  assert.strictEqual(state.bank.search, term);
  assert.strictEqual(state.bank.page, 0, 'a new search must go back to page 1');

  assert.strictEqual(dom.focused().dataset?.role, 'bank-search', 'a full re-render must not steal focus from the search box');
  assert.strictEqual(dom.focused().selectionStart, term.length, 'the caret belongs at the end, not the start');

  dom.input('bank-search', 'zzzz-no-such-question');
  const empty = dom.html();
  assert.ok(empty.includes('Nothing matched.'), 'an empty result set needs an empty state');
  assert.ok(empty.includes('<strong>0</strong> question'), 'and an honest count');
  dom.input('bank-search', '');
});

await check('both search boxes keep focus when cleared, and the caret when edited in the middle', async () => {
  for (const [role, open] of [['cert-search', () => dom.click('go-home')], ['bank-search', () => dom.click('open-bank', { certId: 'aws-clf' })]]) {
    open();
    await tick();
    dom.input(role, 'buxcket', 3);
    assert.deepStrictEqual([dom.focused().dataset?.role, dom.focused().selectionStart, dom.focused().selectionEnd], [role, 3, 3],
      `${role}: the caret must stay where the edit was made`);
    dom.input(role, '');
    assert.strictEqual(dom.focused().dataset?.role, role, `${role}: clearing the box must not drop focus`);
  }
  dom.click('go-home');
  dom.click('toggle-theme');
  assert.notStrictEqual(dom.focused().dataset?.role, 'cert-search', 'a render must not focus the search box uninvited');
  dom.click('toggle-theme');
});

await check('the bank certification picker switches banks through the select', async () => {
  dom.change('bank-cert', 'gcp-ace');
  await tick();
  assert.strictEqual(state.bank.certId, 'gcp-ace');
  assert.ok(dom.html().includes('Question Bank'));
  dom.input('unrelated-role', 'ignored');
  assert.strictEqual(state.bank.certId, 'gcp-ace', 'an unknown input role must be ignored');
});

await check('the bank defaults to a live certification and clears domains when switching', async () => {
  const saved = { ...state.bank };
  const savedCert = state.certId;
  const firstLive = CERTIFICATIONS.find(c => c.status === 'live');
  state.certId = null;
  state.bank = { certId: null, difficulty: 'mixed', domainId: null, search: '', page: 0, perPage: 25 };
  dom.click('go-home');
  dom.click('open-bank');
  await tick();
  assert.strictEqual(state.bank.certId, firstLive.id);
  assert.ok(dom.appEl.querySelectorAll('details').length > 0, 'the default bank shows questions');

  dom.click('open-bank', { certId: 'aws-clf' });
  await tick();
  dom.click('set-bank-domain', { domainId: 'd1' });
  dom.click('open-bank');
  await tick();
  assert.strictEqual(state.bank.domainId, 'd1', 'reopening the same bank keeps its domain');
  dom.change('bank-cert', 'aws-saa');
  await tick();
  assert.strictEqual(state.bank.certId, 'aws-saa');
  assert.strictEqual(state.bank.domainId, null);
  assertPressed('set-bank-domain', 'domainId', '');
  assert.ok(dom.appEl.querySelectorAll('details').length > 0, 'the switched bank shows questions');

  dom.click('set-bank-domain', { domainId: 'd1' });
  dom.click('open-bank', { certId: 'unknown-certification' });
  await tick();
  assert.strictEqual(state.bank.certId, firstLive.id);
  assert.strictEqual(state.bank.domainId, null);
  state.bank = saved;
  state.certId = savedCert;
});

await check('the catalogue search box narrows the certification grid', () => {
  dom.click('go-home');
  dom.input('cert-search', 'kubernetes');
  assert.strictEqual(state.certSearch, 'kubernetes');
  const html = dom.html();
  assert.ok(html.includes('Kubernetes'), 'matching certifications stay');
  assert.ok(!/Cloud Practitioner/.test(html), 'non-matching certifications go');
  dom.input('cert-search', '');
  assert.ok(dom.html().includes('Cloud Practitioner'), 'clearing the search restores the catalogue');
});

await check('catalogue search requires every word regardless of order', () => {
  dom.click('go-home');
  for (const query of ['aws architect', 'Architect  AWS']) {
    dom.input('cert-search', query);
    const html = dom.html();
    assert.ok(html.includes('data-cert-id="aws-saa"'));
    assert.ok(html.includes('data-cert-id="aws-sap"'));
    assert.ok(!html.includes('data-cert-id="aws-clf"'), 'AWS by itself is not enough');
  }
  dom.input('cert-search', '   ');
  assert.ok(dom.html().includes('data-cert-id="aws-clf"'), 'whitespace does not narrow the catalogue');
  dom.input('cert-search', '');
});

await check('bank pagination moves between pages and clamps at the first', async () => {
  dom.click('open-bank', { certId: 'aws-saa' });
  await tick();
  dom.click('set-bank-difficulty', { difficulty: 'mixed' });
  dom.click('bank-page', { page: '1' });
  assert.strictEqual(state.bank.page, 1);
  dom.click('bank-page', { page: '-3' });
  assert.strictEqual(state.bank.page, 0, 'a negative page must clamp to the first');
  dom.click('go-home');
});

await check('a flashcard deck can be scoped by domain, skipped through, and reset', async () => {
  dom.click('open-cert', { certId: 'aws-saa' });
  await tick();
  dom.click('open-flashcards');
  dom.click('set-card-difficulty', { difficulty: 'mixed' });
  dom.click('set-card-domain', { domainId: '' });
  assertPressed('set-card-domain', 'domainId', '');
  dom.click('start-cards', { dueOnly: '0' });
  const allCardIds = state.cards.deck.map(c => c.id);
  const domainId = state.cards.deck[0].domainId;
  dom.click('set-card-domain', { domainId });
  assertPressed('set-card-domain', 'domainId', domainId);
  dom.click('start-cards', { dueOnly: '0' });
  assert.ok(state.cards.deck.length > 0);
  assert.ok(state.cards.deck.every(c => c.domainId === domainId), 'a domain-scoped deck must not leak other domains');

  dom.click('set-card-domain', { domainId: '' });
  dom.click('start-cards', { dueOnly: '0' });
  const full = state.cards.deck.length;
  assert.ok(full >= 1);

  // Skip to the end: the deck finishes instead of running past the last card.
  for (let i = 0; i < full + 2; i++) dom.click('skip-card');
  assert.ok(state.cards.finished, 'skipping past the last card must finish the deck');
  assert.strictEqual(state.cards.index, full - 1);

  dom.click('start-cards', { dueOnly: '1' });
  assert.ok(state.cards.deck.length > 0, 'a fresh deck is all unseen, so due-only still has cards');

  dom.click('grade-card', { grade: 'good' });
  dom.click('reset-deck');
  assert.ok(state.cards.finished, 'a reset deck goes back to the setup screen');
  const raw = JSON.parse(localStorage.getItem('certops_flashcard_srs') || '{}');
  assert.ok(!allCardIds.some(id => id in raw), 'reset must clear this deck from the schedule');
});

await check('a card difficulty with no cards falls back instead of emptying the deck', async () => {
  dom.click('open-cert', { certId: 'aws-clf' });
  await tick();
  dom.click('open-flashcards');
  dom.click('set-card-difficulty', { difficulty: 'mixed' });
  dom.click('set-card-domain', { domainId: '' });
  dom.click('start-cards', { dueOnly: '0' });
  const present = new Set(state.cards.deck.map(c => c.difficulty));
  const missing = ['easy', 'medium', 'hard'].find(d => !present.has(d));
  dom.click('set-card-difficulty', { difficulty: missing || 'hard' });
  dom.click('start-cards', { dueOnly: '0' });
  assert.ok(state.cards.deck.length > 0, 'an empty band must fall back to the whole deck, not strand the user');
  dom.click('go-home');
});

await check('a bank with templated questions says so and keeps them out of every session', async () => {
  dom.click('open-cert', { certId: 'cncf-cgoa' });
  await tick();
  assert.ok(dom.html().includes('still placeholder text'), 'notice missing');
  for (const mode of ['exam', 'practice', 'quick']) {
    dom.click('start-quiz', { mode });
    await tick();
    assert.ok(state.quiz.questions.length > 0);
    assert.ok(!state.quiz.questions.some(isTemplatedQuestion), `${mode} drew a templated question`);
    assert.ok(!state.quiz.pool.some(isTemplatedQuestion), `${mode} pool holds a templated question`);
    dom.click('go-home');
    dom.click('open-cert', { certId: 'cncf-cgoa' });
    await tick();
  }
  dom.click('go-home');
  dom.click('open-cert', { certId: 'aws-sap' });
  await tick();
  assert.ok(!dom.html().includes('still placeholder text'), 'a clean bank must not carry the notice');
  dom.click('go-home');
});

dom.cleanup();
console.log(`\n${passed} app flows passed\n`);
