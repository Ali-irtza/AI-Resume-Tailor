# Notebook audit

Reviewed the user-designated November 11 `AI_Resume_Tailor_App.ipynb` privately, before building the web app. It has **15 cells: 8 Markdown and 7 code cells**, with about **2,434 code-source lines**. Code includes setup/authentication, a resume pipeline, Drive/local storage, cover-letter helpers, Gradio callbacks and public-link launch. Function inventory includes nested helpers and class methods; all functional areas were inspected.

The designated notebook is self-contained and already contains the most relevant workflow. No additional Resume Tailor notebooks were needed. The Drive original and other notebooks were not edited. Notebook outputs, private Drive IDs, source resumes and credentials are not published here.

## What was useful

| Existing capability | Assessment |
| --- | --- |
| Groq model availability/authentication checks, JSON output, bounded retries and rate-limit handling | Useful failure handling; calls still depend on credentials, provider availability and Colab runtime |
| DOCX extraction including table cells; deterministic section detection | A useful starting point for a reviewable evidence model; unusual formatting still needs inspection |
| Read-only employment/education sections and paragraph-ID edits | Good intent, but not enforced consistently across every editing/export callback |
| Number/term checks and original-text fallback | Helpful heuristics; lexical overlap cannot prove factual entailment |
| Visible proposed changes and paragraph alternatives | Valuable applicant control, retained as a change report and reviewed source blocks |
| Required/preferred keyword score with an explicit non-hiring disclaimer | Correctly described as a keyword check, rather than a real hiring probability |
| DOCX/PDF rendering, original preview, page-fitting feedback | Useful outputs; dependent on LibreOffice and repeated conversions |
| Cover-letter structure, private-by-default sharing checkbox and shared-link password | Sensible safeguards for a personal notebook; not sufficient tenant isolation for a public multi-user app |

Static inspection does not prove every notebook feature still runs. The authenticated Colab/Groq/Google workflow was not re-executed. A pure-helper regression was reproduced separately using fictional input.

## Reproduced factuality failure

The tailoring prompt says the candidate has confirmed the job's skills, then explicitly instructs the model to add missing job keywords to Skills. The skill-builder accepts a new skill when it appears in the **job post**, even when absent from the **resume**.

Synthetic reproduction: source skills `Python, SQL, JavaScript`; job asks for `Kubernetes`; proposed skills include all four. The original `build_skills_edits` helper accepts the Kubernetes addition. This is not independent evidence of the applicant's qualification.

The new engine keeps that requirement visible as a gap. Source-locked validation rejects any skills-list change that is not an exact permutation of the original items.

## Problems and replacements

| Problem / risk | Why it matters | Replacement |
| --- | --- | --- |
| Job vocabulary allowed into titles, summaries and skill lists | A requirement can become an unsupported applicant claim | No free-form claim generation; only source references and bounded ordering |
| `apply_changes` accepts edited proposed text without rerunning the fact validator | Manual text can bypass the model-edit checks | Source changes require re-reading/review; final plan is validated before export |
| Preview/editor paths accept arbitrary edited text, including previously read-only facts | “Locked” dates/experience are not a global invariant | Name/title/employer/date/achievement text remains source-locked in generated plans |
| Global number/token sets and shallow context checks | A number/term appearing elsewhere does not establish the new claim's meaning | No semantic rewriting of numbers or achievements |
| Review prompt assumes the tailored resume now matches | Encourages a positive narrative even if hard gaps remain | Evidence/gap display and separate experience/seniority review notes |
| Google auth requests Drive/Sheets scopes and uses a single connected owner store | A personal notebook's storage/auth model should not become a public shared service | No Google OAuth or server-side resume store in the public app |
| Saving an input with the same name trashes the existing Drive copy | Conflicts with preserving originals | Uploads are only read locally; the app never modifies the original file |
| Shared temporary folders/settings/tracker in a persistent Colab process | Session boundaries and deletion guarantees are unclear for multiple visitors | Browser-local state; explicit reset; no automatic persistence |
| Regex contact redaction leaves contextual identifiers and work details | Removing email/phone alone does not anonymize a resume | Optional AI receives only catalog skill summaries and opaque IDs |
| Public-link rendering and raw provider errors | Runtime/storage/error details can leak | Static hosting; user-safe provider errors; no provider response dump |
| PDF-to-DOCX conversion used for editing | Can damage reading order/layout; no OCR guarantee | Extract text, require source review, rebuild a deliberate single-column document |
| Repeated LibreOffice conversions and page fitting | Poor fit for free static hosting; can silently undo changes | Browser PDF/DOCX export, actual PDF preview, readable multi-page layout |
| Tracker writes use user-entered spreadsheet interpretation | Untrusted values can act as formulas | Local draft CSV with formula-prefix escaping; no automatic “applied” status |
| Dependency setup and notebook launch are not a reproducible web deployment | Recruiters need an accessible, maintained app | Pinned package/lock files, tests, CI, static build and deployment configuration |

## Deliberate scope changes

The new app preserves the important user journey—resume input, job analysis, controlled tailoring, review, preview, resume/letter export and a draft record. It does not preserve cloud side effects: default Drive saving, template storage, Google Sheet logging, public sharing or a long-lived Colab tunnel.

It also narrows “AI generation” to optional anonymous ranking. This is an explicit product constraint, not a claim that lexical validators can make arbitrary LLM-written resumes factually safe.
