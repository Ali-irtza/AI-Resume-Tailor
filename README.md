# AI Resume Tailor

**Choose the source you trust. Keep the original Word template.**

[![Quality checks](https://github.com/Ali-irtza/AI-Resume-Tailor/actions/workflows/ci.yml/badge.svg)](https://github.com/Ali-irtza/AI-Resume-Tailor/actions/workflows/ci.yml)

This branch implements the owner's requested **input phase**. Google Drive is mandatory. The existing production site remains on its earlier release while dedicated Google OAuth/Picker configuration is blocked. This branch does not claim that AI rewriting or document export has been restored.

![Input workspace with fictional data](docs/desktop.png)

## Input workflow

1. Connect the user's own Google Drive with **per-file `drive.file` permission**, not full-Drive access.
2. Select **AI Resume Tailor** and its **Resume** folder in Google's chooser. Create the folders if they are missing. An existing `Resumes` folder is recognized as the legacy name and reused; duplicate folders are not silently created.
3. Select a DOCX sample directly in that Resume folder, or upload a DOCX from the computer. Both routes stay locked until Drive/folder access is ready.
4. Choose **one page or two pages**; there is no automatic page choice.
5. Continue to the job-description input. The complete original DOCX remains in page memory as the formatting master for the next tailoring phase.

The app does not fetch the contents of Applications or Cover letter Template. File metadata/parent membership are checked before downloading a chosen source. Files outside the selected Resume folder, shortcuts, PDF, legacy DOC, TXT, macro-enabled documents and invalid archives are rejected.

A computer upload is not saved automatically. **Save an unchanged copy to Resume** explicitly creates a new file in that folder; it does not overwrite or delete samples. Returning users connect again and explicitly choose their source. No resume is silently selected or loaded.

## Original template and paragraph records

DOCX ZIP/XML is read locally. Nonempty body paragraphs and table-cell paragraphs receive stable IDs (`P0001`, etc.), with their Word style and source location. Unknown headings are retained without hardcoded section classification. Read-only text inspection does not rebuild or modify the document. Complex drawings/text boxes are retained in the original file but their text is outside this paragraph preview.

The old anonymous project-ranking path, keyword-only tailoring engine, fixed replacement template, cover-letter/tracker features and proposed conversion backend were removed from this input branch. They are not substitutes for the notebook's actual generative workflow. The latest user-provided Free Colab notebook is the reference for the next phase: AI classification, job analysis, permitted edits, user review, original-DOCX edits and PDF/DOCX outputs. See [reference audit](docs/NOTEBOOK_AUDIT.md).

## Privacy

- Tokens stay in memory and are sent only to Google APIs through authorization headers. The app does not persist them in localStorage/sessionStorage, its server or source control.
- Google chooses the account and obtains consent. The app never uses the developer's Drive account for other users.
- The only file-content download is a user-selected DOCX directly inside the selected Resume folder. Original manual uploads are read locally; explicit saving goes to the connected user's Resume folder.
- This phase has no model call, conversion service, database, analytics or automatic application sending.
- Clear/disconnect removes page state and cancels pending requests. Existing Drive files remain. Browser/device behavior and downloads have their own retention.

`drive.file` does not automatically expose every old file in a folder. Google's chooser authorizes existing folders/files. A DOCX missing from the authorized sample list can be selected through the chooser inside Resume; membership is then rechecked. See [setup and permission details](docs/GOOGLE_SETUP.md).

## Run locally

Node.js 24 is used in CI.

```bash
npm ci --ignore-scripts
cp .env.example .env.local
npm run dev
```

Set the three public Google settings in `.env.local` for real Google access. Vite supplies the local `/api/config` endpoint. Production uses the equivalent Vercel function. Google setup is required; the UI does not bypass it when configuration is missing.

```bash
npm test
npm audit --audit-level=low
npm run build
python -m pip install -r requirements-browser.txt
python -m playwright install --with-deps chromium
python scripts/browser_checks.py
```

Tests use fictional DOCX data and simulated Google responses. Current local result: **27 unit tests passed**, with desktop/mobile checks for mandatory access, folder boundaries, original-byte preservation, table paragraphs, source selection, page choice, expiry and account isolation. Real Google OAuth/Picker/save/download remains unverified because Google Cloud console access returns HTTP 403. See [validation](docs/VALIDATION.md).

## Deployment status

The input correction is staged separately from production. The cloud browser cannot register the required dedicated Google client/API configuration. The existing ChatGPT Drive connection cannot serve as the public site's Google login. Configure the app's own OAuth/Picker project, then verify the real flow before merging/deploying this phase.

No new paid resource or conversion service was created. The project uses Vercel Hobby; free-plan limits and policies still apply.

MIT licensed. UI fonts retain their SIL Open Font License notice. Public screenshots and the example DOCX contain fictional data only. Private resumes, notebook outputs, file IDs and API secrets are not published.
