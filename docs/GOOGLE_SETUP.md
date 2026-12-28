# Dedicated Google setup

The browser cannot currently open Google Cloud console: HTTP 403, “Site Unavailable.” No dedicated client or key was created. Do not treat simulated tests as live verification.

The public application needs its own Google Cloud project configuration. ChatGPT's connected Drive plugin is separate and cannot provide login or tokens to site visitors.

1. Enable **Google Drive API** and **Google Picker API** in one dedicated project.
2. Configure Google Auth Platform branding/audience and privacy information. Add only the non-sensitive `https://www.googleapis.com/auth/drive.file` scope. Do not add full-Drive read/write or metadata scopes.
3. Create a **Web application OAuth client**. Authorize the exact JavaScript origin `https://ali-irtza-resume-tailor.vercel.app`. Add the exact localhost/preview origins used for testing if needed.
4. Create a browser key for Picker. Restrict it to the required Google APIs and permitted websites. Google's Picker guide requires the application's website pattern and `https://docs.google.com/*` when using website restrictions. Do not reuse a provider secret or unrestricted server key.
5. Record the same project's numeric project number for `PickerBuilder.setAppId`.
6. In Vercel project settings, set `GOOGLE_CLIENT_ID`, `GOOGLE_PICKER_API_KEY`, and `GOOGLE_PROJECT_NUMBER`, then redeploy. These are public client settings; `/api/config` returns these three public values plus Groq/converter readiness booleans. Never expose Groq/provider secrets with a `VITE_` prefix or in this endpoint.
7. If the OAuth app remains in Google's testing mode, add intended test accounts. Google controls consent, publishing and verification requirements. Verify the real flow before public release.

## Folder authorization

Google provides per-file `drive.file` access, not an OAuth scope granting an arbitrary folder and all descendants. The app therefore lets users authorize existing project/Resume folders and source DOCX files through Google's own chooser.

- Authorized `AI Resume Tailor` folders can be discovered by exact name. Ambiguity is not resolved by silently choosing a different folder.
- Only `Resume` or the legacy `Resumes` folder directly inside the chosen project is accepted.
- An existing folder/file that is not yet authorized must be chosen. An empty authorized listing is not proof that the folder is absent. The create buttons explicitly say to use them only when the folders are missing, avoiding an automatic duplicate based on incomplete permission.
- The DOCX chooser starts inside Resume. Because Picker's parent setting is an initial view rather than an access boundary, the app checks MIME type, `.docx` extension and direct parent before fetching bytes. Files outside Resume and shortcuts are rejected.
- File-list queries are constrained to the selected Resume parent and DOCX MIME. There is no recursive scan or whole-Drive fallback.
- Applications is never queried or written. After explicit resume approval, only a selected Cover letter Template folder directly inside the project is queried for DOCX templates. Its parent/MIME/extension boundaries are checked in the same way. No template is overwritten.

References: [Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth), [Picker integration](https://developers.google.com/workspace/drive/picker/guides/web-picker), [initial parent behavior](https://developers.google.com/workspace/drive/picker/reference/picker.docsview.setparent).
