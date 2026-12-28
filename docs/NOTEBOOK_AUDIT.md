# Reference notebook and scope

The latest user-provided **AI Resume Tailor Free** notebook contains 39 cells. It is preserved privately and is not published with its saved resume/output data.

Its actual workflow is DOCX upload; stable paragraph IDs including table cells; model-based section classification with user review; model-based cleanup/analysis of the job description; proposed edits to professional title, summary, skills and project descriptions; locked name/contact/experience/education/certifications; retention of existing skills; old/new review and uncertain-skill notes; edits to the original DOCX; optional LibreOffice PDF output. It uses Qwen2.5-7B locally on a Colab GPU. Drive in that notebook backs up the model, not a multi-user resume library.

The prior web rebuild reduced this to keyword coverage and reordering. That did not preserve the intended generative functionality. It also rebuilt a different document template. The user explicitly requested correcting the input phase first; this branch now retains each original source file and does not ship a substitute tailoring engine as if it were equivalent.

Fictional checks of the notebook's validation demonstrated three limitations: an unsupported added skill can pass; Java retention can falsely match JavaScript through substring checks; and replacement text simplifies mixed runs to the first run's formatting. Protected-section safety also depends on correctly reviewed classification. These need addressing in the next AI/edit/export phase.

The current branch adds mandatory user Drive connection, project/Resume folder boundaries, DOCX-only manual/Drive input, explicit source selection and one-/two-page choice. It does not add full-Drive permission, read sibling project folders, deploy a converter, or call an AI provider. No original source/notebook was modified.

## Current implementation

The reviewed notebook workflow is now adapted to Groq server calls, with original-DOCX editing rather than a replacement template. It adds exact skill boundaries (Java does not match JavaScript), source evidence for newly added skills, guards for numbers/known technologies/scope/seniority, project-local evidence, old/new comparisons and mixed-run formatting tests. Protected sections remain locked for AI proposals. Human corrections are explicitly separate. None of these checks can verify the truth of the original resume or every semantic implication of generated prose.

The user-requested Drive library and sequential template-based cover letter extend the notebook. They are not claimed to have existed in its original code. Live Google/Groq verification remains pending deployment configuration.
