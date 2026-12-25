# Security

## Reporting a vulnerability

Please keep sensitive reports out of public issues and pull requests. If GitHub shows **Security → Report a vulnerability** for this repository, use that private form. Private reporting was disabled at publication review. A private contact is pending. Until one is listed, ask the maintainer to provide a private channel without posting technical details. Never attach a real profile, note backup, token or private URL.

Once a private channel is available, include the version, affected surface, expected and observed behavior, impact and minimal reproduction with fictional data. Allow time for review and a fix before public disclosure. No response time or supported-version window has been established.

## Boundaries

- The worker validates internal messages and limits content-script reads by URL, scope and visibility preferences. Chrome local storage is restricted to trusted extension contexts. Downloaded files and the browser profile need separate protection.
- On-page notes are visible to the shared page environment. A site may read, tamper with or capture input from an overlay. Use private mode before visiting sensitive sites. A shadow root primarily isolates styles.
- HTML is filtered through DOMPurify and parsed by Tiptap. Link handling permits HTTP and HTTPS. Import only expected JSON backups and review their contents before following links.
- Install packages from the project's verified release. Compare the ZIP with its SHA-256 file to detect accidental changes. A checksum from the same source does not independently authenticate the publisher.
- Review dependency advisories before rebuilding. Avoid building untrusted modifications outside an isolated environment.

## 1.7.0 local review

| Area | Review and controls |
| --- | --- |
| Privileges and messaging | No required website hosts or external messaging endpoint. The worker checks sender, operation, top frame, saved host and Chrome grant. Trusted pages control destructive operations. Revoked grants are reconciled. |
| Website data | URL checks pause recognized sensitive pages. Matching preserves meaningful query parameters such as author. Form and editable controls are excluded from matching. Global display is opt-in. |
| Rich text and navigation | DOMPurify allowlist, checkbox-only inputs, HTTP(S) links without embedded credentials or recognized secrets. Original-page navigation is restricted to web destinations and the bundled practice page. |
| Storage and import | Trusted extension storage, schema checks, key and origin checks, immutable record identity, duplicate detection, serialized edits, explicit replacement and recovery snapshot. Local files and storage are unencrypted. |
| Runtime and supply chain | MV3 packaged scripts and fonts. No remote executable loader, analytics or external API service in application code. The Vite preload helper references local module URLs. Release checks reject common dynamic execution patterns, unexpected permissions, remote HTML scripts and source maps. |

The initial full npm audit flagged four high-severity entries on the build path WXT → linkedom → htmlparser2 → domutils 3.2.2. A scoped linkedom override selects htmlparser2 11.0.0 with domutils 4.1.2. Revisit that override when linkedom supports a patched parser directly. ESLint moved to the supported 10.x line. The final clean install, full audit and production-only audit reported zero known advisories. This is a point-in-time result.

Residual risks include observation or modification of on-page content by websites, missed sensitive URLs, exported private data, inaccurate matching and interruptions during unsaved edits. This review covered source, manifest, dependency tree, compiled artifacts and local functional tests. Native consent behavior, independent security assessment and publisher account security remain outside that evidence.
