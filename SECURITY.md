# Data handling and security scope

- Resume imports, keyword analysis, default tailoring, PDF/DOCX generation and preview happen in the browser. No application upload endpoint or resume database exists.
- The app does not intentionally use localStorage, sessionStorage, cookies, analytics, error-reporting services or automatic cloud persistence for resume data. The host receives ordinary page/asset requests and can retain access logs.
- Clear/reload drops application references. This is not secure erasure, and it does not delete downloads, browser history, clipboard contents, device backups or information visible to browser extensions.
- Optional Groq use is explicit. A key is kept in React state, sent only in the Authorization header directly to Groq and cleared with the session. Do not use this option on an untrusted/shared device. The request contains only anonymous catalog-skill summaries, not source document text or contact details.
- AI responses are untrusted data. Only a complete permutation of supplied group IDs is accepted. Response text cannot become a qualification or document paragraph.
- Import bounds, a DOCX central-directory preflight and visible failures reduce parser abuse risk. They are not a malware scanner, complete decompression sandbox or guarantee against every malicious file. Use trusted resume files; keep parsers updated.
- Files are extracted as text. Converted DOCX HTML is never inserted into the application DOM. Images are replaced with inert data URLs, and only detached text content is used. Uploaded active content/macros are not executed.
- Generated documents are rebuilt rather than copying original metadata, macros, embedded files or external relationships. DOCX uses ordinary paragraphs/headings/bullets; PDFs contain text/fonts, not scripts or attachments.
- The configured CSP permits application assets and the optional Groq API. No private material belongs in `public/`, screenshots, tests, issue reports, logs or Git history.

Report a security issue privately to the repository owner through an available private GitHub channel. Do not attach personal resumes, tokens or exploit payloads containing someone else's data to a public issue.
