# AI Resume Tailor

**Private, evidence-first resume tailoring. Make relevant experience easier to find without inventing qualifications.**

[![Quality checks](https://github.com/Ali-irtza/AI-Resume-Tailor/actions/workflows/ci.yml/badge.svg)](https://github.com/Ali-irtza/AI-Resume-Tailor/actions/workflows/ci.yml)

[Open the live demo](https://ali-irtza-resume-tailor.vercel.app/) · [Notebook audit](docs/NOTEBOOK_AUDIT.md) · [Progress report](docs/PROGRESS_REPORT.md)

Built by **Ali Irtza** with React, Vite, PDF.js, Mammoth, pdf-lib and docx. The complete default workflow runs in the browser. No account, database, backend, GPU or API key is required.

![Desktop workspace with a fictional candidate](docs/desktop.png)

## What it does

1. **Read** a text-based PDF, DOCX or UTF-8 TXT resume, or paste text. Review section detection and source blocks before using them.
2. **Analyze** a pasted job description. Inspect keyword matches linked to source evidence and requirements not evidenced in the resume. Correct the detected keyword lists when needed.
3. **Tailor** by prioritizing whole project groups and reordering existing skills. Employer/title/date relationships remain intact. Explicitly excluded blocks stay out.
4. **Preview** the actual generated PDF, inspect the exact draft text and changes, then download PDF or editable DOCX. A conservative cover letter and local draft-tracker CSV are also available.
5. **Clear** the session to drop application references to the data. Reloading starts fresh. Nothing is automatically saved to Drive or sent to an employer.

Use the **synthetic example** buttons to explore AI/ML, Python backend and AI evaluation roles. All public candidate/job examples are fictional. Download an [example TXT](public/examples/fictional-resume.txt) to try an upload.

## Truthfulness is a code constraint

The default workflow deliberately does **not** use free-form AI rewriting. A generated draft must contain every included source block exactly once, with the same text, section and entry association. Only skills-list item permutations are permitted to change text. Titles, employers, dates, numbers, achievements and qualifications cannot be added by the tailoring engine.

Project groups move together; a bullet cannot be reassigned to a different project. Employment entries retain their original order. Missing keywords stay in the analysis, not in the resume. The app does not manufacture a higher score by adding job requirements. Your coverage can remain unchanged after tailoring.

This guards against **new** claims; it cannot establish whether an uploaded resume's existing claims are true. Users must review source statements, metrics and grouping. Ambiguous parsing is a reason to correct the source text, not to trust the output blindly.

## Optional AI, with less data

The original notebook used Groq for generative rewriting. This web version retains optional Groq assistance for **anonymous project ranking only**, constrained to a validated permutation of existing project IDs.

- Opt in explicitly with your own existing Groq key. Default operation does not call Groq.
- Inspect the entire outgoing payload first: public catalog skill names, required/preferred labels, opaque project IDs and skill mentions per project.
- No resume text, name, contact details, employer names, dates, raw job description or custom keywords are sent by this feature.
- Requests go directly from the browser to Groq. The app does not store the key, put it in URLs or use a server-held credential.
- Unsupported fields, invented IDs, duplicates, malformed JSON, authentication failures and rate limits fail safely. There are no automatic retries or silent provider substitutions.

Supported model choices are `openai/gpt-oss-20b` and `openai/gpt-oss-120b`, subject to Groq availability and the user's account quotas. **No live provider request was verified without a key.** Request/response handling, consent and payload minimization are covered with mocked integration tests. The fully tested local workflow remains usable without AI.

## Match analysis, honestly labeled

The displayed percentage is **keyword evidence coverage**, not an ATS score, hiring probability or assessment of competence. It uses a finite skill/alias catalog and editable required/preferred lists. When both lists exist, required coverage carries 75% weight and preferred 25%; a single list carries 100%. No detected/reviewed requirements means no percentage.

Evidence links show source text. Obvious negated/learning-only mentions are excluded heuristically, but this is not semantic entailment or verification. Years, seniority and other eligibility constraints are separate review notes. A high keyword match does not override an unmet experience, location, authorization or degree requirement.

## Run locally

Requires **Node.js 22+** (24 is used in CI).

```bash
npm ci --ignore-scripts
npm run dev
```

For a production build:

```bash
npm test
npm audit --audit-level=low
npm run build
npm run preview
```

No environment variables or application secrets are required. Libraries, PDF worker and OFL-licensed Noto Sans fonts are served from the same origin. Heavy file/document libraries load on demand; the initial application JavaScript is approximately 76 KB gzipped in the verified build, excluding fonts and lazy-loaded libraries.

## Validation

- **36 automated Node tests:** evidence invariants, missing-skill handling, grouping, source exclusions, keyword boundaries/aliases/negation, threshold-free coverage math, prompt-like inputs, AI schema/error handling, bounded file validation, DOCX text round-trip, safe tracker export and long-token wrapping.
- **Browser workflow:** desktop and mobile, synthetic examples, real PDF preview, PDF/DOCX/cover-letter exports, consent-gated mocked AI, invalid DOCX, unreadable PDF, DOCX/PDF re-import with project-group checks, session clearing and network-write checks.
- **Private acceptance tests:** an earlier non-job-specific baseline was compared with another baseline version, then tested against three currently accessible employer job pages. Source claims were not treated as independently verified. Confidential descriptions and unsupported strong metrics were excluded from the test drafts. No private inputs, outputs, screenshots, contacts or test-specific coverage results are in this repository.
- **Document checks:** generated PDF text and page bounds, Word paragraph/heading/bullet structure, rendered synthetic Word output, and private Word rendering/layout checks.
- **Dependency audit:** zero reported npm advisories at the recorded validation point; this is not a permanent security guarantee.

See [validation and job-source notes](docs/VALIDATION.md), the [notebook audit](docs/NOTEBOOK_AUDIT.md) and the [progress report](docs/PROGRESS_REPORT.md).

Optional browser tests need Python 3.12:

```bash
pip install -r requirements-browser.txt
python -m playwright install chromium
npm run build
python scripts/browser_checks.py
```

The script starts a temporary local server. Set `BASE_URL` to test a deployed site, `BROWSER_EXECUTABLE` for an existing Chromium installation, and `--screenshots` to regenerate **synthetic-only** documentation screenshots. Keep private test inputs outside the repository. CI uses only fictional fixtures.

## Limits to understand

- Text extraction and section/group detection can misread columns, tables, unusual headings or wrapped lines. Review and correct extracted text before generating.
- Scanned/image-only PDFs need OCR first; encrypted PDFs must be unlocked locally. No silent OCR guesswork.
- Limits: 5 MB per file, 10 input PDF pages, 30,000 resume characters, 400 source blocks, 20,000 job-description characters and 80 reviewed keywords.
- PDF export supports the bundled font's character coverage. Unsupported glyphs or PDF creation failure leave Word export available with a visible warning. Complex-script shaping is not guaranteed.
- Export rebuilds a clean single-column layout, not the original design. It allows multiple readable pages instead of shrinking text to force one page. Word pagination varies by installed fonts and renderer.
- “ATS-friendly” means selectable PDF text and native Word paragraphs, headings and bullets. No app can guarantee every employer's ATS behavior; no proprietary ATS was tested.
- Free-form claim rewriting, automatic cloud saving, Google OAuth and public document sharing are intentionally absent. A bounded cover-letter template uses original project evidence; it is not a bespoke generative writing service.
- Browser memory is not secure erasure. Device/browser extensions, downloaded files, hosting access logs and optional Groq handling have their own retention and security characteristics.

## Free deployment

This is a static Vite app. Deploy `dist/` with build command `npm run build`; `vercel.json` configures Vercel output and browser security headers. Use **Vercel Hobby**, its included domain and no paid add-ons. There are no server functions, persistent stores, premium model integrations, scheduled jobs or billing credentials to configure. Free-host quotas and terms still apply.

## Repository map

| Path | Responsibility |
| --- | --- |
| `src/core.mjs` | Parsing, evidence analysis, grouping, source-locked plan validation and conservative letter assembly |
| `src/files.mjs` | Bounded TXT/DOCX/PDF import and DOCX archive checks |
| `src/documents.mjs` | Native Word and selectable PDF generation |
| `src/ai.mjs` | Optional Groq ranking and strict response validation |
| `src/main.jsx`, `src/Preview.jsx` | Workflow, consent, state clearing and actual PDF preview |
| `tests/`, `scripts/browser_checks.py` | Unit, integration and browser acceptance checks |
| `public/examples/` | Fictional test material only |
| `docs/` | Audit, validation, progress report and synthetic screenshots |

Project code is MIT licensed. Noto Sans fonts use the bundled SIL Open Font License. Original Drive notebooks/resumes remain untouched and are not copied into this public repository.
