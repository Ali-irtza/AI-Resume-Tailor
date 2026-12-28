# Input-phase verification

Verified locally on December 28, 2026. Public tests/screenshots use fictional data. No private resume text, Drive IDs, credentials or actual notebook outputs are fixtures.

**27 unit tests passed.** They cover DOCX/ZIP limits, public-config secret exclusion, mandatory authentication, per-file scope, exact project and direct Resume-parent validation, sibling/shortcut rejection before byte download, pagination, explicit copy creation without overwrite/deletion, legacy folder reuse, token expiry, stale-response rejection, account separation, Picker parent setup and cancellation.

The desktop/mobile browser suite passed with zero JavaScript errors. It exercised first connection, separate authorization of existing project/Resume folders, DOCX browsing, rejection of a file from another folder, explicit source selection, local DOCX input, one-/two-page selection, table-cell paragraph IDs, reset on source change, opt-in copy saving, return visits, expiry, separate accounts and missing-folder creation. Original uploaded bytes were compared before multipart upload. Playwright omits file bytes from intercepted multipart bodies, so the browser fetch spy validates the actual File bytes and metadata passed into FormData.

Missing Google configuration visibly blocks both upload routes. There is no synthetic/sample bypass of the mandatory connection. Two new-account folder writes create only AI Resume Tailor and Resume; no Applications/Cover-letter folder changes occur.

**Google OAuth, Picker and Drive responses are simulated in these browser tests. Real Google access is not verified.** Google Cloud console is inaccessible in the cloud browser (HTTP 403), and the required dedicated OAuth/Picker settings do not exist yet. No production completion is claimed.

The original DOCX is retained and never rewritten in this phase. Parsing preview does not verify every complex Word feature or enforce a rendered page count. The selected one-/two-page target is preserved for the next tailoring/export phase. AI rewriting, final page fitting and PDF/DOCX output are not part of this input-only release.

One private original DOCX was also imported locally under simulated Drive access. It was not saved or transmitted to Google, and the source remained unchanged. Private filenames/content are not published.
