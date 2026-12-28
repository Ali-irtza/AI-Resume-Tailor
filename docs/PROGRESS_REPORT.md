# AI Resume Tailor — reviewed tailoring and template exports

Updated December 29, 2026 (Asia/Karachi).

## What was wrong

The earlier web adaptation replaced too much of the notebook: it emphasized keyword matching and a new document layout instead of classifying the original Word paragraphs, making constrained proposals and patching the original template. The latest 39-cell notebook was therefore audited as the reference. It uses local Qwen on Colab, not a configured Groq web key. Its validation also allowed an unsupported added skill, matched Java inside JavaScript, and flattened mixed formatting during replacement.

The first correction restored mandatory user Drive access, project/Resume boundaries, DOCX-only source selection and explicit one-/two-page choice. This follow-up restores the requested generative/review/export phase while retaining that input flow and the existing visual design.

## What changed and why

1. **Reviewed structure:** stable body/table paragraph IDs feed Groq classification. The user reviews types before tailoring, because misclassified history could weaken edit protection. Confidential paragraphs can be withheld before the first call; they stay unchanged in Word.
2. **Job analysis and evidence coverage:** Groq extracts real requirements with exact job-post quotes. Required/preferred keyword coverage is calculated consistently before/after. Experience and education are shown separately; the app does not call the number an ATS/hiring prediction.
3. **Constrained audit proposals:** only title, summary, skills and project descriptions are AI-editable. Server checks protect locked/omitted/complex paragraphs, existing skills, numbers, known technologies, seniority and project boundaries. Uncertain skills are listed separately. These guards and human review reduce mistakes but cannot certify all facts.
4. **Comparison and edits:** each proposal shows the wording it was based on, its replacement and source IDs. Acceptance is explicit. Original/current comparisons remain available. Wording can be edited in place; protected-field manual corrections are explicitly enabled by the applicant. Changes invalidate previous approval/PDF results.
5. **Original-template Word output:** approved text patches the uploaded DOCX rather than recreating its layout. Untouched ZIP parts stay byte-identical. Token alignment preserves mixed label/body run formatting. Font/size/margin changes are optional user choices, never automatic fitting.
6. **Actual PDF preview:** a token-protected LibreOffice converter is prepared. It renders an isolated temporary copy, counts pages and cleans up afterward. Full document transfer needs separate user consent. Page overflow is visible and blocks downloads after rendering; Word without rendering explicitly has unverified pagination. Three static embedded icons in the supplied letter use their existing image fallbacks only in the conversion copy; original Word parts remain unchanged. Other embedded programs fail closed.
7. **Cover letter after resume approval:** only then is the project’s existing cover-letter template folder read. Groq adapts that DOCX using the accepted resume, retaining paragraph count/order/structure and locked identity/signature. Every proposal needs a decision before export. Applications remains untouched.
8. **Key separation:** Groq/converter secrets stay server-side. The browser receives public Google settings and readiness flags only. Transient Drive-token verification is disclosed; the token is never sent to Groq. Requests have consent, origin, payload, time and basic in-memory rate limits.

## Evidence and limits

51 Node tests, five converter tests, input/full desktop/mobile browser suites, the production build and dependency audit pass. Browser Google/Groq responses are mocked. Actual local LibreOffice rendering and private original/template preservation were checked. No private source, contact details, Drive IDs or real private output was published. See [validation](VALIDATION.md) for the exact scope.

Live Google access is still blocked by missing dedicated OAuth/Picker configuration and Google Cloud console HTTP 403. The owner is adding `GROQ_API_KEY`; no real provider response is yet verified. PDF service creation was rejected by automatic approval review because clear approval for transferring edited DOCX bytes was absent; a specific question is pending. No Render converter/paid resource has been created. The previous production release is left in place while this branch is staged for review.

Remaining work is live Google configuration, owner-key readiness/redeployment, explicit converter authorization/deployment, real end-to-end checks and real-job output quality review. Free-tier quotas/availability apply. There is no promise of perpetual free service, fully verified source facts, identical Word/LibreOffice pagination, or complete support for complex Word constructs. No employer contact/application sending is implemented.
