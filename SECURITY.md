# Security

## Reporting a vulnerability

Please keep sensitive reports out of public issues and pull requests. If GitHub shows **Security → Report a vulnerability** for this repository, use that private form. Private reporting was disabled at publication review. A private contact is pending. Until one is listed, ask the maintainer to provide a private channel without posting technical details. Never attach a real profile, note backup, token or private URL.

Once a private channel is available, include the version, affected surface, expected and observed behavior, impact and minimal reproduction with fictional data. Allow time for review and a fix before public disclosure. No response time or supported-version window has been established.

## Boundaries

- The worker validates internal messages and limits content-script reads by URL, scope and visibility preferences. Chrome local storage is restricted to trusted extension contexts. Downloaded files and the browser profile need separate protection.
- On-page notes are visible to the shared page environment. A site may read, tamper with or capture input from an overlay. Use private mode before visiting sensitive sites. A shadow root primarily isolates styles.
- HTML is filtered through DOMPurify and parsed by Tiptap. Link handling permits HTTP and HTTPS. Import only expected JSON backups and review their contents before following links.
- Install packages from the project's verified release. Compare the ZIP with its SHA-256 file to detect accidental changes. A checksum from the same source does not independently authenticate the publisher.
- Review dependency advisories before rebuilding. The beta review found unresolved advisories in the WXT build dependency chain through linkedom, htmlparser2 and domutils. Avoid building untrusted modifications outside an isolated environment.
