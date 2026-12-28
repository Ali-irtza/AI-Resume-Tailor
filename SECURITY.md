# Security and privacy scope

This input-only branch has no resume-processing backend, model request, database or employer-contact action. Only public Google client configuration is returned by `/api/config`; provider/client secrets must never be exposed there or with a `VITE_` prefix.

Google Drive connection is mandatory and uses only `drive.file`, with account choice/consent handled by Google. Existing folders/files are authorized through Google Picker. The app accepts only the AI Resume Tailor folder and a directly nested Resume/Resumes folder. Every source download checks direct parent, DOCX MIME and extension before fetching bytes. Sibling-folder content, shortcuts and recursive/whole-Drive fallbacks are excluded.

Manual DOCX files are bounded to 2 MB. ZIP-directory checks reject encryption, macros, traversal names, excessive entry counts and oversized declared uncompressed data. Only Word XML needed for input preview is read. DTD/entity declarations are rejected; text is displayed through React, not inserted as HTML. These checks are not an antivirus or a complete decompression sandbox. Do not process untrusted executable attachments.

OAuth tokens stay in memory and are attached as authorization headers to Google API requests. Disconnect clears token/folder/source state and aborts in-flight requests. No credential is placed in app URLs or browser persistent storage. Google's own SDK/account behavior is outside the app's storage guarantees.

Saving requires an explicit user action and creates an unchanged copy in the selected Resume folder. Originals are never patched or deleted. Browser/device temporary memory and hosting technical logs have independent behavior; secure erasure is not claimed.

Real Google integration remains unverified until dedicated OAuth/Picker configuration is registered. Current tests simulate Google consent and file APIs and verify boundaries/bytes/session isolation. The public production release is not replaced by this blocked staging branch.

Report issues privately to the repository owner without attaching real resumes, access tokens or provider keys to public issues.
