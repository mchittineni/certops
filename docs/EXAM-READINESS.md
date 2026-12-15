# Exam readiness

A bank is exam-ready when a candidate who has prepared finds it representative, and a
candidate who has not cannot score above chance by reading its form. Three machine checks
stand between the current banks and that bar. All three are reporting commands, and all
three are printed into every CI run's job summary.

```bash
npm run audit:distractors   # can the answer be picked from the shape of the options?
npm run audit:filler        # do the items assert anything a candidate could know?
npm run audit:repeats       # is the same item or card served several times over?
npm run lint:pack -- --file <pack> --cert <id> --start <n> --end <m> --quota 7/12/6
```

## Where the banks stand

| Measure | Corpus | Banks clean |
| --- | --- | --- |
| Answer given away by option form | 29 of 37 live banks pass every threshold | 29 |
| Content-free templated items | 2,000 questions and 2,000 flashcards across 8 banks | 29 |
| Repeated content (shared option set or card back) | 58% of questions, 56% of cards | **8** |

Run the commands for live numbers. The third row is the one that reframes the other two:
**29 of the 37 live banks repeat themselves. Only `aws-sap` and the seven banks authored in
the 2026-09 wave (`azure-az305`, `azure-ai-apps-agents`, `aws-soa`, `aws-aif`, `cncf-kcna`,
`cncf-kcsa`, `gcp-cdl`) do not.**

## The three defects, and why they need separate names

**1. The answer is visible in the form of the options.** The key is the longest choice, or
the only plausible one, or the only one echoing a term from the stem. Measured by
`audit:distractors`; thresholds, history and the authoring rules are in
[DISTRACTOR-REMEDIATION.md](DISTRACTOR-REMEDIATION.md). Remedy: rewrite the distractors.

**2. The item asserts nothing.** A generator interpolated the topic into fixed prose —
*"Deploy native automation for four opengitops principles … utilizing declarative
specifications"* — and paired it with three anti-patterns. Rewriting the distractors cannot
rescue it, because there is nothing to be right or wrong about. Measured by `audit:filler`:
250 questions and 250 flashcards in each of `gcp-pmle`, `gcp-pcdoe`, `cncf-cgoa`,
`cncf-otca`, `cncf-cba`, `cncf-cnpa`, `cncf-cnpe`, `isc2-ccsp`. Remedy: author them again
from the blueprint. The flashcard half of this (2,000 cards, one sentence with the topic
dropped in) went unreported until the card signals were extended.

**3. The same item is served several times.** A second generator wrote one real item, then
reissued it four more times behind different framing sentences, labelling each copy in its
title — *"Startup Probes for Slow-Starting Legacy Workloads: Dr Failover"*, *"… : High Load
Scale"*, *"… : Security Compliance"*. Each copy is individually sound and passes every other
check. The defect only appears when you count: `hashicorp-vault` draws its 500 questions
from **21 distinct option sets**, `aws-mla` from 16 (as did the now-retired `azure-ai102`),
and 22 further
banks reuse every option set at least twice. A learner meets the same fact five times and a
spaced-repetition deck schedules five copies of it, which is precisely what spacing is meant
to prevent. Measured by `audit:repeats`. Remedy: keep one copy, author the rest.

Defects 2 and 3 are both generator artefacts. The linter and both audits read their
fingerprints from [`scripts/lib/generator-signals.mjs`](../scripts/lib/generator-signals.mjs)
rather than keeping private copies that drift. The templated ones are defined in
[`src/lib/content-quality.js`](../src/lib/content-quality.js), because the app uses them too.

**What the app does until the banks are rewritten**

- A certification with templated items shows a notice with the counts.
- Quizzes, exam simulations and the daily challenge never draw a templated question. The
  Question Bank still lists them, and the flashcard deck still includes templated cards.
- A session does not draw two variants of one item while distinct items remain. A bank with
  fewer distinct option sets than the session has questions still repeats some.

## Answer keys

`npm run audit:answers` lists questions whose explanation matches a distractor more closely
than the keyed answer. It is a heuristic, so a flagged question is not necessarily wrong.

`scripts/baselines/answer-keys.json` records the 1,086 questions flagged when the check was
added. **They have not been reviewed.** CI runs `npm run audit:answers:check` and fails only
on a question that is not in that file, or whose key or rival option has changed since. When
it fails, check the key against the explanation. Fix the question if it is wrong; if it is
right, run `npm run audit:answers:update` and commit the file.

## Blueprints

Every live certification now carries a blueprint that matches its published exam guide.
The last seven that did not were corrected on 23 September 2026, each with the blueprint
rewritten from its official source and every item reclassified in the same change: the five
CNCF banks (`cncf-cgoa`, `cncf-otca`, `cncf-cba`, `cncf-cnpa`, `cncf-cnpe`), whose sources
are the Linux Foundation exam pages, and `gcp-pcdoe` and `gcp-pmle`, whose sources are the
Google Cloud exam guides. Their filler half is unchanged, so they still fail the distractor
targets.
`cncf-opa` was withdrawn: the "Certified Open Policy Agent Associate" exam it modelled does
not exist.

The correction cannot land on its own. Every question stores its `domainName` as a string
the validator matches against the blueprint, so changing the domains fails `npm run validate`
on all 250 authored questions in each bank. **Blueprint and bank are rewritten in one
change.**

Each blueprint was checked against its official source in September 2026:

| Certification | Source | Verdict |
| --- | --- | --- |
| `azure-az305` | learn.microsoft.com study guide, skills measured as of 17 April 2026 | corrected in place; it is `planned` with no content, so nothing broke |
| `cncf-cgoa` | Linux Foundation exam page, 23 September 2026 | five published, four declared; blueprint and bank rewritten together |
| `cncf-cnpa` | Linux Foundation exam page, 23 September 2026 | six published, four declared; rewritten, time corrected to 120 minutes |
| `cncf-otca`, `cncf-cba`, `cncf-cnpe` | Linux Foundation exam pages, 23 September 2026 | declared domains had different subjects and weights; rewritten |
| `gcp-pcdoe` | cloud.google.com exam guide, 23 September 2026 | five sections published, five declared, none matching; blueprint and bank rewritten together |
| `gcp-pmle` | cloud.google.com exam guide (Gemini Enterprise Agent Platform version), 23 September 2026 | six published, four declared; blueprint and bank rewritten together |
| `gcp-ace` | cloud.google.com exam guide | four published, five declared; planning and deploying merged, items remapped by domain |
| `gcp-pca` | cloud.google.com exam guide | three sections renamed, weights corrected |
| `gcp-cdl`, `gcp-pcdbe`, `gcp-pcne`, `gcp-pcse`, `gcp-pde` | cloud.google.com exam guides | `planned`: CDL moved to its six-section version (live since 12 August 2026); the others' invented or TODO domains replaced |
| `gcp-pcd`, `gcp-adp`, `gcp-gail`, `gcp-psoe`, `gcp-paa` | cloud.google.com exam guides | added as `planned` with verified blueprints; the Agentic Architect exam is in beta |
| `azure-az900`, `azure-az104`, `azure-az400` | learn.microsoft.com study guides, skills as of July 2026, April 2026, July 2026 | weights corrected from Microsoft's ranges; domains renamed to the published wording |
| `azure-az204`, `azure-ai102`, `azure-az500` | learn.microsoft.com study guides | exams retired on 31 July, 30 June and 31 August 2026; set to `retired` and hidden, banks kept |
| `azure-ai-apps-agents`, `azure-ai200`, `azure-sc500` | learn.microsoft.com AI-103 / AI-200 / SC-500 study guides | the successors, `planned`: AI-103 had the wrong code (AI-200) and invented domains, SC-500 had invented domains, AI-200 added |
| `azure-ai901`, `azure-dp900`, `azure-az700`, `azure-az140`, `azure-az120`, `azure-dp300`, `azure-dp420`, `azure-dp750`, `azure-dp800`, `azure-ai300`, `azure-ai500` | learn.microsoft.com study guides | added as `planned` with verified blueprints; DP-420 follows its 6 October 2026 rename to Azure Cosmos DB AI Developer Associate |
| `isc2-ccsp` | not re-checked | unknown |
| `hashicorp-tfa` | developer.hashicorp.com, Terraform Associate (004) content list, 23 September 2026 | eight published, six declared (TA-003); blueprint and bank rewritten together |
| `hashicorp-tfp` | developer.hashicorp.com, Terraform Authoring and Operations Advanced | exam renamed from Professional; six official objectives replaced a reconstructed split |
| `hashicorp-vault` | developer.hashicorp.com, Vault Associate (003) | nine published, three declared; rewritten |
| `hashicorp-vault-ops` | developer.hashicorp.com, Vault Operations Advanced | added as `planned` with the verified blueprint |
| `github-actions` | learn.microsoft.com GH-200 study guide, skills as of January 2026 | five published, four declared; rewritten |
| `github-ghas` | learn.microsoft.com GH-500 study guide, skills as of July 2026 | six published, four declared; rewritten |
| `github-foundations`, `github-admin`, `github-copilot`, `github-agentic-ai` | learn.microsoft.com GH-900 / GH-100 / GH-300 / GH-600 study guides | added as `planned` with verified blueprints |
| `aws-clf`, `aws-dop` | docs.aws.amazon.com exam guides, 23 September 2026 | match; CLF time corrected to 90 minutes, one DOP domain name shortened |
| `aws-sap` | docs.aws.amazon.com SAP-C03 exam guide, December 2026 | moved from SAP-C02 (last sitting 16 November 2026) to SAP-C03; four domains became five and all 1,000 items were reclassified. Exam time not re-confirmed |
| `aws-dva` | docs.aws.amazon.com DVA-C03 exam guide, December 2026 | moved from DVA-C02 (last sitting 30 November 2026) to DVA-C03; Deployment became Testing and Deployment, and Lambda performance tuning moved to Troubleshooting and Optimization. Exam time not re-confirmed |
| `aws-saa` | docs.aws.amazon.com SAA-C03 exam guide | one domain carried its SAA-C02 name, and the time read 65 minutes instead of 130; corrected |
| `aws-mla` | docs.aws.amazon.com MLA-C02 exam guide | moved to MLA-C02 (MLA-C01's last English sitting is 28 September 2026); four domains renamed one-to-one |
| `aws-scs` | docs.aws.amazon.com SCS-C03 exam guide | moved from SCS-C02 to SCS-C03; blueprint and bank rewritten together |
| `aws-soa`, `aws-ans`, `aws-aip`, `aws-aib` | docs.aws.amazon.com exam guides | `planned`: SOA-C03 (now CloudOps Engineer) and ANS-C01 (retires 31 December 2026) corrected; AIP-C01 and AIB-C01 added |
| `k8s-cka`, `k8s-ckad` | Linux Foundation exam pages (Kubernetes v1.35) | match; CKA time corrected from 60 to 120 minutes and one domain name completed |
| `k8s-cks` | Linux Foundation exam page (Kubernetes v1.35) | six published, six declared but only two matching; bank reclassified |
| `cncf-kcna`, `cncf-kcsa`, `cncf-capa`, `cncf-cca`, `cncf-ica`, `cncf-kca`, `cncf-pca` | Linux Foundation exam pages | `planned` with TODO placeholders marked verified; real blueprints written |
| `cncf-ckne` | Linux Foundation exam page (new exam, beta) | `planned`; declared domains replaced with the published five |
| `cncf-opa` | CNCF certification list, cncf/curriculum, LF catalog; source URL returns 404 | no such exam; withdrawn to `planned` with content kept |

**New C03 topics are covered thinly.** `questions/pack-21.js` in `aws-sap` and `aws-dva` adds ten
questions each on topics the C03 guides introduce: Amazon Bedrock, guardrails, agents,
post-quantum TLS, S3 Tables, VPC Lattice, EKS Pod Identity and container delivery. No
flashcards cover them yet, and neither bank has questions on Amazon ECS Service Connect or
AI-assisted development tools. In `aws-sap`, Operational
Excellence and Automation carries 20% of the exam but about 13% of the questions.

Google's exam guides need a text-extraction proxy; the PDFs do not return readable text
from a direct fetch.

## Authoring gate

`npm run lint:pack` scores a single pack before `build:content` has registered it, which is
what an author needs and what neither `validate` (whole corpus, schema only) nor
`audit:distractors` (whole bank, form only) can give.

It **fails** on: the generator fingerprints above; an id, domain or difficulty split that
departs from the pack's assignment; an option set or a scenario repeated inside the pack;
an explanation naming an option letter; a strawman distractor; a pack whose key is the
single longest — or single shortest — option in fewer than 8% or more than 45% of its
items; a pack whose key averages more than 15 characters longer than its distractors; and
the indefensible per-item extremes (options spread more than 3.3x, or a key more than 80
characters longer than every distractor).

It **warns** on: stem-to-key vocabulary leaks item by item, options spread more than 2.3x,
a key more than 20 characters longer than every distractor, thin scenarios and explanations,
and an option text repeated three times inside one pack.

### Those thresholds were measured, not chosen

The first version of this linter failed 22 of the 25 items in one `aws-sap` pack and
rejected `aws-sap` packs 5, 12, 19 and 20 outright — the best bank in the repository, the
one bank free of repetition and passing every bank-level target. The thresholds were guesses
and the guesses were wrong, in the way this repository has seen three times before (see
[DISTRACTOR-REMEDIATION.md](DISTRACTOR-REMEDIATION.md), "Fix the ruler before the content").

Measuring `aws-sap`'s 500 items and 20 packs gave the real distributions:

| Per item | median | p90 | max |
| --- | --- | --- | --- |
| longest-to-shortest option ratio | 1.58 | 2.31 | 3.24 |
| key minus longest distractor | -28 chars | +7 | +60 |

| Per pack (20 packs) | min | median | max |
| --- | --- | --- | --- |
| key is the single longest option | 8% | 21% | 28% |
| key is the single shortest option | 24% | 25% | 30% |
| stem-to-key vocabulary leak | 20% | 48% | 72% |

Three conclusions, all now encoded in the script with the numbers beside them. Per-item
length must warn, not fail: what makes a bank exploitable is the key being *reliably* the
longest, not any single item being lopsided. The pack-level band must be wider than the
bank's 12-40%, because 25 items carry far more sampling noise than 500; 8-45% contains every
`aws-sap` pack and still rejects the generator packs sitting at 100% and 0%. And pack-level
leak cannot be gated at all: the bank-level measure calls a term distinctive when at most 2%
of stems use it, which in a 25-item pack is a floor of 3 stems, or 12%, so nearly every
service name qualifies and the figure inflates to a median of 48% in content that scores 33%
as a bank. It is reported per item, where it is actionable and true.

Running the new linter across the existing corpus surfaced one genuine pre-existing defect:
`aws-sap-461` has an 87-character scenario, below the 100-character floor for an item that
is meant to give a candidate a situation and its constraints.

Both ratchets are wired into the CI `content` job so repaired work cannot regress:

```bash
npm run audit:distractors -- --min-passing 25   # fails if fewer than 25 banks pass
npm run audit:repeats -- --min-clean 1          # fails if fewer than 1 bank is repeat-free
```

Raise each number as banks land. `--strict` on either is the end state.

## What "done" looks like

For each of the nine certifications that need a bank: 500 questions and 500 flashcards, every
pack passing `lint:pack` with no errors, the bank passing `audit:distractors`, zero rows in
`audit:filler` and `audit:repeats`, the verified blueprint applied with
`blueprintVerified: true`, and `azure-az305` flipped from `planned` to `live`. That is
roughly 9,000 authored items, which is the same order of work as the existing corpus.

`azure-az305` has the first 125 of them: question packs 1, 3 and 7 (75 items) and flashcard
packs 1 and 5 (50 cards), each passing `lint:pack` with no errors. It stays `planned` until
its bank is complete, so a partial bank never reaches the catalogue. Those five packs are
the worked example of the standard. Read one before authoring another.
