# AI Resume Tailor

**Your experience. Your Word template. A clearer fit.**

[![Quality checks](https://github.com/Ali-irtza/AI-Resume-Tailor/actions/workflows/ci.yml/badge.svg)](https://github.com/Ali-irtza/AI-Resume-Tailor/actions/workflows/ci.yml)

A reviewed resume and cover-letter workflow built around the applicant’s original DOCX. Groq proposes changes; the applicant accepts them. Stable paragraph IDs connect edits, comparisons and evidence without replacing the uploaded template.

**Release status:** this branch is staged separately from the earlier production release. Dedicated Google OAuth/Picker settings and live provider/converter verification are pending. Simulated integration tests are not proof that public login or Groq works. See [progress](docs/PROGRESS_REPORT.md) and [validation](docs/VALIDATION.md).

![Fictional review workspace](docs/full-desktop.png)

## Workflow

1. Connect the user’s Google Drive using only per-file `drive.file` permission. Select or explicitly create **AI Resume Tailor / Resume**. Existing **Resumes** is supported as the legacy name.
2. Choose a DOCX directly inside Resume, or upload one from the computer. Drive connection is mandatory for both routes. PDF, legacy DOC, TXT and macro-enabled inputs are rejected. Choose **one or two pages**; neither is preselected.
3. Exclude confidential paragraphs before consenting to AI processing. Groq classifies body and table paragraphs; review the classifications, particularly protected work history.
4. Paste a job description. Review its extracted role, company, required/preferred skills and eligibility requirements. Inspect the original and current **keyword evidence coverage** scores and missing skills.
5. Request an audit. Only professional title, summary, skills and project descriptions are AI-editable. Inspect each proposed change and its source IDs, then accept or reject it. Unsupported requirements stay in a confirmation list, never automatically become qualifications.
6. Compare original/current paragraphs and adjust wording in place. Original formatting is the default. Font, size or margin changes require an explicit choice. User corrections to protected fields require enabling manual corrections.
7. Review facts, then download DOCX. With the private converter configured and separate consent, preview the actual PDF, verify its rendered page count and download it. An over-limit rendered draft blocks downloads until corrected; an unrendered Word draft clearly has unverified pagination.
8. Approve the resume before opening the project’s **Cover letter Template** folder (legacy plural names supported). Select the user’s DOCX template, review proposed changes supported by the accepted resume, resolve every proposal, and export Word/PDF while retaining paragraph structure.

Applications is never scanned or written. Computer uploads are not saved automatically. Explicit **Save an unchanged copy to Resume** creates a new file and never overwrites/deletes the source. There is no employer sending, application tracker or automatic application submission.

## How it works

React/Vite handles the responsive workspace, Google Identity Services/Picker, DOCX parsing and editing. ZIP/XML parsing assigns stable IDs (`P0001`, etc.) to nonempty body/table paragraphs. Original document parts are preserved; approved text edits patch only `word/document.xml`. Mixed run formatting is aligned with retained words. Complex linked/field/drawing paragraphs remain intact and cannot be rewritten by this editor.

Vercel server functions verify the transient user Drive credential against the selected project/Resume folder, then call Groq with fixed task prompts and validated JSON. The owner’s key stays server-side. The implementation adapts the latest 39-cell Colab notebook’s classification, job analysis, permitted rewrites and original-file editing; it uses Groq instead of a local Colab GPU. See [notebook audit](docs/NOTEBOOK_AUDIT.md).

The score measures exact skill mentions with inspectable paragraph evidence: required skills receive 75% and preferred skills 25% when both exist; a single category receives all weight. Before and after use identical requirements. A clearer rewrite can correctly keep the same score. This is not an employer ATS score, hiring probability, semantic qualification check or eligibility verdict.

The optional non-root LibreOffice service converts the edited DOCX in an isolated temporary directory, counts pages and deletes temporary files after each request. Vercel proxies it using a private shared token. The browser never receives the converter credential.

## Privacy and limitations

Uploads, Drive tokens and drafts are held in memory, without an application database or browser persistent storage. Only explicit copy saving writes a source to the connected user’s Drive. Contact patterns are masked before Groq requests, but names/work history may remain identifiable; exclude confidential paragraphs first. The transient Drive token goes to this app’s server and Google for verification, never Groq. PDF rendering sends the actual document, including contacts, to Vercel and the private converter only after separate consent. Provider/hosting technical retention policies still apply; secure erasure is not claimed.

Automated checks reject protected edits, new numbers, unsupported known technologies/scope, removed skills and evidence crossing project boundaries. They cannot establish that every source claim or generated sentence is true. Review the source, classifications and every change. Formatting of complex Word features and font substitution in LibreOffice can differ from Microsoft Word. There is no automatic guarantee that text fits a page target.

Public tests, examples and screenshots are fictional. Private resumes, private Drive IDs, saved notebook output and keys are excluded from source control. See [security](SECURITY.md).

## Setup

Node.js 24 and Python 3.12 are used in CI.

```bash
npm ci --ignore-scripts
cp .env.example .env.local
npm run dev
```

Configure the dedicated Google project using [Google setup](docs/GOOGLE_SETUP.md). Add `GROQ_API_KEY` as a server-side Vercel Production/Preview secret and redeploy. `GROQ_MODEL` supports `openai/gpt-oss-120b` (default) or `openai/gpt-oss-20b`; no fallback provider or automatic retries are used. `/api/config` exposes only public Google configuration and readiness booleans.

PDF support needs `backend/Dockerfile`, a private `CONVERTER_TOKEN`, and Vercel’s `CONVERTER_URL`/matching token. `/healthz` reports readiness; `/convert` requires authentication. Use only a Free service if deploying this reference setup. Vercel Hobby/Groq/Render quotas and availability apply; no perpetual-free guarantee or paid upgrade is implied. Do not enable paid resources automatically.

```bash
npm test
npm audit --audit-level=low
npm run build
python -m pip install -r requirements-browser.txt
python -m playwright install --with-deps chromium
# Install LibreOffice Writer plus Liberation/Carlito fonts for PDF tests.
python -m unittest backend.test_server -v
python scripts/browser_checks.py
python scripts/tailoring_browser.py
```

The browser suites simulate Google/Groq but exercise actual Word edits and local LibreOffice PDF rendering. Production credentials are not test fixtures. MIT licensed; bundled fonts retain their SIL Open Font License.
