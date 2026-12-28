# Validation and acceptance review

Validation date: **December 27, 2026**. Public fixtures use **Jordan Example** and fictional organizations. Private resumes, contact details, tailored outputs, screenshots, source file IDs and private-case coverage values are excluded from this repository.

## Automated checks

**36 automated Node tests passed.** `npm test` covers the evidence pipeline and file/export helpers. `scripts/browser_checks.py` exercises the actual browser app, with synthetic inputs in CI. It also supports operator-owned private cases from an external directory; those inputs/outputs remain outside the repository.

| Area | Verified behavior |
| --- | --- |
| Factuality | Unsupported skills cannot enter a draft; title/date/metric text is not rewritten; duplicates/deletions/metadata changes are rejected |
| Evidence boundaries | Contact/name blocks do not prove skills; aliases respect word boundaries; obvious negation/learning-only mentions are excluded |
| Grouping | Project headings and evidence move together; employment context stays intact; PDF/DOCX re-import retains the synthetic project's two groups |
| Analysis | Required/preferred weighting is explicit, absent requirements produce no score, exclusions affect evidence and output |
| Untrusted inputs | Instruction-like source lines are excluded by default; job-text instructions do not become generation commands |
| File handling | Bounded file/text/page sizes; archive directory checks; corrupt DOCX and non-text PDF fail visibly |
| Optional AI | Consent/payload preview, anonymous request shape, complete-ID permutation, malformed/extra fields, invented IDs, HTTP 401/429/500 and abort handling |
| Exports | PDF text extraction, page bounds, DOCX paragraph/heading/list structure, no table layout, safe draft CSV, long-token wrapping |
| Browser | Synthetic end-to-end workflow, actual PDF preview, resume PDF/DOCX, cover-letter PDF, both import formats, clear/reset and no JavaScript errors |
| Privacy | Default/private workflows make no network writes; no app localStorage/sessionStorage persistence; private output stays outside Git |
| Layout | Desktop 1440 px and mobile 390 px, with no horizontal page overflow; generated Word rendered independently for inspection |

The Groq path is tested using mocked responses and failure conditions. **A live Groq response has not been verified without an API key.** No key from another project was reused. The local workflow is independent of this optional provider.

## Real job-description acceptance cases

The following employer pages were accessible and fetched with HTTP 200 on the validation date. A visible listing is evidence of a published role, not confirmation that recruiting remains active or that an applicant is eligible. No application was submitted and no employer was contacted.

| Case | Primary source | What it tested |
| --- | --- | --- |
| Associate AI / ML application development | [Sastaticket.pk: Associate AI Engineer](https://www.sastaticket.pk/jobs/associate-ai-engineer) | Relevance of Python, LLM application work and evaluation; missing framework/cloud terms remain gaps |
| AI evaluation | [Turing: AI Evaluation Engineer (Python)](https://work.turing.com/r/n7vlNfxLq7) | Benchmark/testing relevance while keeping the stated 3–5-year requirement separate from keyword coverage |
| Python backend | [Sastaticket.pk: Backend Engineer](https://www.sastaticket.pk/jobs/backend-engineer-python-go-node-js) | API/database relevance and unsupported infrastructure skills; the role asks for substantial professional experience |

Full scraped descriptions are temporary private test inputs, not redistributed fixtures. Public demo descriptions are original fictional examples. Their text is not copied from employer job posts.

## Baseline choice and private review

Two earlier, non-job-named DOCX resumes were compared. The earlier baseline was used as the test source, with its provenance recorded privately. Differences in role wording and academic precision mean neither file is a universal verified source of truth. Later company-targeted resumes were not treated as authoritative evidence for new claims.

The tests excluded confidential internal-workflow descriptions and unsupported strong metrics. They checked source retention, no job-skill invention, readable output, exported PDF/DOCX and absence of outbound writes. This is a functional/factual-preservation test, **not independent verification of a person's career history**.

## Applicant review

The primary flow needs no login or provider account. The source can be corrected, uncertain blocks excluded and evidence inspected before acknowledging the draft. The actual PDF is shown, and Word remains editable. Clear/reset removes the app's references to inputs and outputs. Missing extraction/OCR/font support results in an actionable message rather than a fabricated document.

Iteration fixed an overly tight PDF top baseline, gave section/entry headings clear weight, preserved native DOCX bullets during browser extraction, hid decorative arrows from accessible button names, and lazy-loaded heavy document libraries. No font shrinking is used to force a one-page result.

## Recruiter review

Outputs use a single reading order, legible type, ordinary headings and source-backed project context. Reordering makes relevant work easier to find, while gaps remain visible in the analysis. The app does not rename an internship as a senior job, add requested tools, reassign achievements, inflate dates or assert hiring suitability.

The output is more focused in presentation, not necessarily a stronger substantive qualification. Roles requiring more experience remain potential mismatches. A candidate still needs to substantiate source claims, improve genuinely weak evidence and review the final document. No proprietary ATS or real recruiting outcome was tested.

## Limits of verification

Automated geometry/text checks and surrogate Word rendering do not prove compatibility with every Word version or ATS. The finite keyword catalog and heuristic section/negation detection are not general semantic understanding. Complex multi-column resumes, unsupported scripts, institution/degree eligibility, work authorization and unseen templates remain review tasks. No browser-memory secure-erasure guarantee is made.

## Live deployment acceptance

The public Vercel Hobby production site at https://ali-irtza-resume-tailor.vercel.app/ passed the synthetic browser workflow after sign-in protection was removed with the owner's explicit approval. Verified upload/import, analysis, PDF preview, PDF/DOCX and cover-letter downloads, mocked AI privacy checks, invalid-file handling and zero browser errors. Private inputs were not used on the deployed site.
