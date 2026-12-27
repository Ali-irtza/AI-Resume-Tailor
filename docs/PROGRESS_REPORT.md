# AI Resume Tailor progress report

Date: **December 27, 2026**. This public report contains implementation and aggregate verification only. Personal resumes and actual private test outputs are not included.

## Starting point

The existing project was a substantial Colab notebook, not an empty prototype. It already had resume parsing, Groq-driven job analysis and editing, a Gradio review interface, cover letters, document rendering and Google Drive/Sheets storage. It depended on a running Colab session, one connected Google account, a provider key and LibreOffice.

The main problem was factual safety: the prompt assumed applicants had confirmed every job skill, and the skill builder accepted additions from the job description. A fictional regression reproduced this: Kubernetes could be added to a resume listing only Python, SQL and JavaScript. Other editor callbacks could bypass the notebook's own checks.

## What changed, and how

| Before | What we did | How it works now |
| --- | --- | --- |
| Requirements could become applicant claims | Separated job requirements from source evidence | Each keyword match links to included source block IDs; absent terms remain gaps |
| Model edits and manual callbacks had different safety paths | Added one final source-locked plan validator | Every included block appears once with original facts/context; only skills-item permutations may alter text |
| An edited project bullet could lose its context | Kept project groups intact | Ranking moves the heading and its evidence together; employment entries retain their original order |
| Contact regexes were treated as anonymization | Minimized the optional AI payload structurally | Only catalog skill names, priority labels and anonymous project IDs/mentions are sent |
| Shared runtime/cloud persistence | Built a static browser-local app | Files and drafts are handled in page memory; no resume backend or Google account integration |
| Notebook tunnel and setup steps | Added a maintained responsive frontend | React/Vite build, structured steps, accessible controls, mobile layout and synthetic onboarding examples |
| Rendering required a server-side office suite | Added browser-native document generation | Selectable PDF text with embedded fonts, native Word headings/bullets and preview of the actual PDF |
| Page fitting could undo edits or distort layout | Allowed readable multi-page output | Normal text size, wrapping, page margins and visible page count |
| App logging implied an application workflow | Replaced side effects with an optional local draft CSV | Formula-safe cells and status “Draft - not sent”; no employer contact |
| No web-app release checks | Added automated tests and browser acceptance checks | Source invariants, API schema/error cases, file limits, real downloads, import round-trips and CI |

## What was tested

All **36 Node tests passed**. The local acceptance run completed the fictional workflow and three private real-job-description cases. Tests covered input, evidence/gaps, generation, actual PDF preview, PDF/DOCX download, conservative cover-letter output, session isolation and clearing, and Word fallback when PDF glyphs are unsupported. Default/private workflows made no outbound writes. Desktop/mobile checks found no page-width overflow or JavaScript errors.

Generated PDF text and bounds were checked; Word structure was read independently and output rendered. Private inputs were sourced from an earlier general baseline and compared with another version. Confidential workflow details and unsupported strong metrics were excluded from the test drafts. Original files were preserved; no later tailored resume was accepted as proof of new qualifications.

The optional Groq integration was tested with mocked success, invalid response, authentication, rate-limit, service and abort conditions. **Live model behavior remains unverified without a key.** The app remains fully usable in local mode.

Dependency inspection found vulnerable development/parser versions during implementation. They were updated to patched versions, with an exact esbuild override and locked dependencies. The final recorded npm audit reported zero advisories; future versions/advisories still require maintenance.

## Why this is useful to show a recruiter

The project demonstrates an end-to-end document workflow, client-side parsing/export, state and privacy design, constrained AI integration, invariants that can be tested, and honest evaluation. It explains what a score means and records limitations rather than claiming universal ATS compatibility or guaranteed employment outcomes.

## What remains

1. A live Groq test requires an applicant's own existing key and consent. No key or paid provider was configured for deployment.
2. Arbitrary rewriting is deliberately absent. Adding it safely would require a different evidence/claim-verification design, not a stronger prompt alone.
3. Section/group detection, keyword extraction and negation handling remain heuristic. More diverse anonymized templates and languages would improve coverage.
4. Scanned PDFs need OCR outside the app. Complex-script PDF shaping and all multilingual fonts are not implemented.
5. The app cannot independently verify source qualifications, dates, metrics, work authorization or eligibility. Review remains essential.
6. Word/ATS implementations vary. Native structures and clean text were checked; universal parsing compatibility and real recruiting outcomes were not.
7. The site uses free static hosting; free-plan quotas and policies can change. It has no paid backend, database or inference requirement.

See [README](https://github.com/Ali-irtza/AI-Resume-Tailor#readme), [notebook audit](https://github.com/Ali-irtza/AI-Resume-Tailor/blob/main/docs/NOTEBOOK_AUDIT.md) and [validation notes](https://github.com/Ali-irtza/AI-Resume-Tailor/blob/main/docs/VALIDATION.md) for setup, evidence and exact scope.

## Release status

The application is deployed on Vercel Hobby at https://ali-irtza-resume-tailor.vercel.app/. Public access was explicitly approved by the owner. The full synthetic acceptance workflow passed against the live site. Source is published at https://github.com/Ali-irtza/AI-Resume-Tailor, with synthetic screenshots, setup instructions, audit and validation notes. The owner approved the existing GitHub commit email in commit metadata; global account settings were left unchanged. No paid resources were added.

The first hosted CI run exposed a Python cache-path configuration issue after its Node tests, audit and build had passed. The workflow now points explicitly to `requirements-browser.txt`. This was a CI setup defect rather than an application failure.
