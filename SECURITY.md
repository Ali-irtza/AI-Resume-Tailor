# Security and privacy scope

The application accepts DOCX only, requires user Drive access and uses per-file `drive.file` authorization. Folder/file metadata and direct parent relationships are validated before downloads. There is no full-Drive scan, recursive fallback, Applications access or source overwrite/delete operation. Cover-letter templates are read only after resume approval.

Tokens and documents stay in browser memory. Server requests transiently carry the Drive bearer token for project-folder authorization; the token is never forwarded to Groq, stored in an application database or included in URLs. The server caches only an authorization hash briefly. Server-side Groq/converter keys must never be prefixed `VITE_`, committed, or returned by `/api/config`. That endpoint returns public Google settings and readiness booleans only.

AI processing requires consent. Users can withhold paragraphs before classification. Contact patterns are masked, which does not anonymize work history or names. PDF conversion requires separate consent because the full edited document, including contact details, passes through Vercel to the token-protected converter. Temporary files and the LibreOffice profile are removed after each request. No body/file logging is implemented. Provider/hosting technical logs and memory behavior have independent retention; secure erasure is not promised.

Inputs are bounded to 2 MB with archive-entry and uncompressed-size limits. Macro/encrypted/traversal content and DTD/entity declarations are rejected. Conversion rejects active/external resource fields and unsupported embedded programs. StaticMetafile icon wrappers with existing local image fallbacks are removed only from a temporary conversion copy; the original Word output is unchanged. These controls are not an antivirus or complete document sandbox. Complex linked/field/drawing paragraphs are retained but cannot be edited by the browser engine.

Same-origin POST endpoints, payload/time limits, transient Google authorization and a per-token in-memory request limit reduce casual misuse. The rate limit is not a distributed quota or comprehensive abuse-protection system. Groq calls have no automatic retries or alternate providers. Model text is validated, then still requires human review; known-term guards cannot prove all facts true. Correct classification and an honest original source remain essential.

Public fixtures/screenshots contain fictional data only. No private resume, contact detail, Drive identifier, saved notebook output or credential belongs in commits/issues. Report problems privately to the repository owner without attaching real documents or keys.

Live Google integration and real Groq/converter deployment remain pending; mocked tests are documented as such. The staged branch does not replace production while mandatory configuration is absent.
