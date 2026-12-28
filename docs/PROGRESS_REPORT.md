# AI Resume Tailor — input correction

The owner clarified the intended input flow: mandatory user Drive access; a project folder with a Resume subfolder; DOCX only; source selection from that folder or a computer upload; and an explicit one-/two-page target. Other project folders must stay untouched.

The implementation now follows that flow. It uses only per-file Google permissions and Google Picker, validates the project/Resume parent relationship, fetches source bytes only after a DOCX/direct-parent check, and preserves the complete original document for the next phase. Existing Resumes folders are reused as the legacy name. Folder creation is explicit when missing, because limited authorization cannot prove an unseen folder is absent. Samples are not silently loaded. Optional saving creates an unchanged copy inside Resume and does not overwrite/delete originals.

The cream/green interface is retained. A missing Drive setup visibly blocks both input routes; disconnected/expired sessions clear source access. The old default-resume tags, anonymous ranking, hardcoded matching engine, alternate document template, cover-letter/tracker and proposed converter code were removed from this branch's input-only flow. Original code remains in Git history; original user notebooks/files are untouched.

Local verification passed 27 unit tests and desktop/mobile acceptance checks, including folder boundaries, selected-source handling, original bytes, table paragraphs, page choice, copy saving, return visits, expiry, separate accounts and invalid input types. Zero browser errors were recorded. Google responses were mocked; no live OAuth claim is made.

**Remaining blocker:** Google Cloud console returns HTTP 403 in the cloud browser. A dedicated OAuth client, restricted Picker browser key and project number must be configured before real user Drive access can be tested. The ChatGPT Drive connector cannot act as the deployed app's user login. The correction is staged separately, and the public production site has not been replaced by this blocked flow.

The next phase must restore the actual notebook workflow: reviewed AI classification, job-post analysis, permitted factual edits, old/new proposals, original-DOCX changes and PDF/DOCX exports. It must address the notebook's unsupported-skill, substring-retention and mixed-formatting problems. No provider key is used and no paid service was created in this input phase.
