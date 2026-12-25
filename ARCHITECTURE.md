# Architecture

WXT builds an MV3 worker, runtime-registered isolated-world script and separate HTML entrypoints. The build hook removes automatically inferred required host permissions. Enabling one scheme and hostname requests optional access, registers the script and injects existing matching tabs. Chrome match patterns cover all ports. The worker reconciles saved registrations on startup.

## Data flow
core/api.ts sends internal messages. entrypoints/background.ts validates sender, operation and payload, serializes repository operations and limits website reads to matching live notes. Chrome local storage is restricted to trusted extension contexts. Each n:UUID record contains schema version, source metadata, HTML and searchable text, scope, geometry, optional quote and fingerprint, lifecycle timestamps, labels and an optional reminder. Tags and collections use embedded strings. Legacy v0 records gain a collection on read. core/repository.ts validates note keys, origins and supported versions. Unreadable entries are isolated from live notes and remain available through Settings. Invalid preferences default to private mode with notifications off. Settings and granted host records are separate. Partial updates merge against current storage. Editors send prior values for changed fields. The worker compares these within its serialized queue and rejects conflicting writes. Automatic anchor status changes are exempt. Storage changes refresh views. No continuous worker is required. core/reminders.ts reconciles the next 100 timers on worker activation, alarm events, browser startup, completed site loads and relevant storage changes. Every pass evaluates all due notes. A worker wake does not count as opening the browser.

## Resolution
core/anchor.ts tries stable ID, indexed CSS path and restricted XPath, then compares same-tag candidates. Scoring combines token overlap, stable attributes, parent, siblings, classes and geometry. A minimum score and a margin between candidates guard against guessing. Exact quote recovery uses character offsets into ordinary text nodes plus prefix and suffix evidence and reconstructs DOM Ranges. CSS Custom Highlights leave page markup intact. A changed quote can detach. A waiting period allows delayed content to appear. Browser tab URL events refresh SPA scope. Mutation observation is debounced and only active for anchored pages. Resize observation and scroll updates are frame-batched. Large same-tag groups and repeated text indexing can still be expensive.

## Rendering
core/App.tsx serves extension pages. core/Overlay.tsx uses a fixed pointer-transparent shadow host and positions cards from scroll offsets or target rectangles. core/Editor.tsx uses Tiptap, sanitized HTML and a 280 ms save debounce with blur and lifecycle flushes. core/model.ts validates versions and core/url.ts normalizes URLs, removing credentials, common tracking and sensitive parameters, retaining other query keys and optionally fragments. A removed sensitive parameter may distinguish two resources. Never use URL matching as an access control.

Shadow DOM isolates styling only. Chrome extension CSP and bundled dependencies keep executable code local. Notes are rendered as text or parsed through an allowlist. No website-to-extension postMessage bridge or externally connectable service is exposed.

## Message contracts and recovery

```mermaid
sequenceDiagram
  participant UI as Editor
  participant SW as Background worker
  participant DB as Chrome local storage
  participant Tab as Enabled tab
  UI->>SW: save with ID and partial patch
  SW->>SW: Validate sender, scope and schema
  SW->>DB: Read current record and merge fields
  DB-->>SW: Storage change
  SW-->>Tab: refresh
  Tab->>SW: read scoped notes
  SW-->>Tab: Active notes and filtered settings
```

The worker accepts read and save from authorized extension contexts. Settings changes, reset, import and enable require an extension page. The sender URL supplies the website scope. A new save carries a full note. An edit carries an ID and patch. Replies contain state, an acknowledgement or an error. Failed editor writes retain a retry patch while mounted. A quota error or closed tab can still interrupt an edit. Import validates the whole list and rejects duplicate IDs within a file. Merge skips known IDs. Replace submits incoming notes, a validated pre-replacement snapshot and retirement markers for absent keys in one storage write. Read paths ignore those markers even if subsequent cleanup fails. Undo validates and swaps the snapshot. MERGE skips occupied keys including damaged ones. Replacement preserves damaged originals under quarantine keys. A snapshot consumes local quota and can be discarded explicitly.

Popup, commands and context menus send tab actions such as new, attach and highlight. The panel can jump or start reattachment. No external messaging endpoint is registered. A grant covers the scheme and hostname, potentially across ports. Matching site notes use the exact origin. Disabling a site in preferences is separate from removing Chrome permission.

## Matching details

The element fingerprint includes filtered identifiers, classes, accessible attributes, nearby text and position. The score adds up to 0.66 for word overlap, 0.50 for matching ID and 0.61 for matching attributes. Parent tag, class string, sibling context, indexed path and position provide smaller contributions. This is a weighted sum, not a probability. The default acceptance threshold is 0.66 (Strict uses 0.85) with a separate contradictory-text guard. A lead below 0.13 is ambiguous. Conflicting row keys or resource URLs veto a match. A recovered element at a changed path is labeled Recovered.

Text matching indexes eligible text nodes once per pass, pruning hidden and editable subtrees. Exact matches are ranked using up to 24 characters on either side, heading and element identity. If exact matching fails, bounded edit distance can recover small changes to longer selections. The original quote is preserved. Close matches stay ambiguous.

The overlay observes relevant body changes when anchors exist, debounces scans by 180 ms and retries missing initial targets after about 1.1 seconds. URL changes trigger a fresh read. Navigation discards transient state. A worker restart loses its in-memory queue but leaves committed storage intact. Reminder checks use alarms, startup and completed tab loads. Generic notifications use the note ID. A persisted notifiedAt receipt suppresses repeats without marking the task done. An active Chrome notification can cover a missing receipt after interruption. Failed deliveries use retryAt with a five-minute delay. If Chrome dismisses the notification before its receipt is stored, an interrupted write can still cause a repeat.

## Rendering and accessibility

Dashboard results are filtered and sorted before incremental rendering. Settings load on demand. Storage changes notify affected website origins, with broader refreshes for settings and global notes. UI refreshes coalesce over 24 ms. Floating editors keep their state on scroll and use the latest pointer handlers. Element-only annotations can skip irrelevant attribute changes, while text quotes require wider invalidation. Pointer cancellation, blur and unmount release drag listeners.

The browser workflow runs axe-core locally in the test context. It is a development dependency. The extension ships without the audit engine.

## Release boundaries

The worker waits for trusted-context storage restriction before servicing its queue. For website requests it checks the extension ID, allowed operation, top-level tab, supported URL, saved scheme and host pattern and current optional Chrome grant. A denied read returns no records and private display settings. Permission changes reconcile saved hosts and script registrations. Injection into already open tabs is limited to explicit enablement. Website scripts receive matching live notes only. The side panel and dashboard remain available on unsupported pages.

Extension pages load executable code locally. Their policy disables object embeds, outbound connections, base URI changes and form submission. Inline styling remains enabled for note geometry and colors. Release checks run against the WXT production build. The ZIP is produced from those same files, compared byte-for-byte and opened in a fresh Chromium profile.
