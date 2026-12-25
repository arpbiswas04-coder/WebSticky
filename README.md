<img src="public/icon/128.png" width="76" alt="WebSticky logo">

# WebSticky

**Make the internet your personal notebook.**

![Version](https://img.shields.io/badge/version-1.7.1%20beta-FFCA73)
![Chrome](https://img.shields.io/badge/Chrome-Manifest%20V3-236449)
![TypeScript](https://img.shields.io/badge/TypeScript-React-315c99)

**[Download WebSticky v1.7.1 for Chrome](https://github.com/arpbiswas04-coder/WebSticky/releases/download/v1.7.1/WebSticky-v1.7.1-chrome.zip)** · [Release notes](https://github.com/arpbiswas04-coder/WebSticky/releases/tag/v1.7.1) · [SHA-256 checksum](https://github.com/arpbiswas04-coder/WebSticky/releases/download/v1.7.1/WebSticky-v1.7.1-chrome.zip.sha256)

[Install](#installation) · [Upgrade](#upgrading) · [Features](#features) · [Build](#build-from-source) · [Architecture](#system-architecture) · [Contribute](CONTRIBUTING.md)

## About WebSticky

A bookmark gets you back to an article. It rarely tells you which sentence made you save it, or what question you wanted to ask. WebSticky puts that context beside the content. Leave a question on a paragraph, mark a step in a tutorial, or keep a checklist alongside a product comparison. On an enabled site the extension looks for the original passage or element when you return.

![Two notes and a highlighted heading on a demonstration page](docs/screenshots/highlight.png)

## Features

**New in v1.7.1** — Try the interactive welcome guide, then use the arrow on a note in Websites to return to a saved passage. The header arrow opens the most recently edited visible note. Selection actions now have separate buttons, with Delete in red. WebSticky saves approved site access in the background and tries to reopen the popup on the same active tab.

![Welcome guide and interactive sticky note](docs/screenshots/onboarding.png)

**Privacy** — WebSticky rechecks site access before reading or saving on-page notes, skips recognized sensitive pages and filters unsafe links. This beta requires Chrome 125 or later. See the [security review](SECURITY.md), [test report](TEST_REPORT.md) and [release checklist](RELEASE.md).

**Library navigation** — The dashboard loads 60 results at a time. Search and filters still cover the full library. Choose **Show more** to focus the first newly loaded note. See [keyboard controls](#keyboard-access) and [performance measurements](#local-chromium-measurements).

**Reminders and preferences** — Reminders stay active after notification until you complete or cancel them. Settings now lets you choose reminder and snooze intervals, automatic display, and the typeface, text size and paper style for new notes.

**Data recovery** — When another editor changes the same field, choose **Conflict · Copy** to save your draft separately. **Export draft** downloads a JSON copy with a new ID for merging later. If storage fills up, keep the editor open, free space in Settings and retry.

Open Websites to browse notes by origin. Each group shows note and page counts with a preview of note colors. Search across fields with words in any order, including accented text and #tags. In the side panel, choose All to search across sites. Select a linked note to jump to its location or use the pencil to edit it. Global and unresolved notes open for editing.

| Task | Tools |
| --- | --- |
| Write in context | Floating notes, page notes, element picker, text highlights with or without notes |
| Edit | Rich text, lists, checklists, links, undo and redo, nine colors, four typefaces, three text sizes, four paper styles, autosave |
| Arrange | Move, resize, pin to the viewport, minimize, use compact markers or hide notes |
| Revisit | Fingerprint and quote matching, detached note review, manual reattachment |
| Organize | Page, website and global scopes, tags, collections, dashboard search, filters, sorting, bulk archive and trash |
| Plan | Timed, next-visit and browser-start reminders with snooze and completion |
| Keep control | Optional site access, private viewing, local storage, JSON backup and Markdown export, system/light/dark themes |

## Product tour

| Popup | Side panel |
| --- | --- |
| ![Enabled site actions](docs/screenshots/popup-site.png) | ![Dark side panel with demonstration notes](docs/screenshots/sidepanel-site.png) |

![Search and filters in the dashboard](docs/screenshots/dashboard.png)

<details><summary>Floating editor, element selection, recovery and settings</summary>

![Rich text note](docs/screenshots/floating.png)
![Paragraph picker](docs/screenshots/picker.png)
![Detached card awaiting a new target](docs/screenshots/detached.png)
![Dark settings](docs/screenshots/settings.png)

</details>

Screenshots use a local test article and fictional data. The popup and panel were opened as extension pages in sized browser tabs.

## Installation

### Ready-to-use extension

1. Download [WebSticky-v1.7.1-chrome.zip](https://github.com/arpbiswas04-coder/WebSticky/releases/download/v1.7.1/WebSticky-v1.7.1-chrome.zip). GitHub's automatic **Source code** archives require a build.
2. To verify the download in PowerShell, run `Get-FileHash .\WebSticky-v1.7.1-chrome.zip -Algorithm SHA256` and compare the hash with the checksum under [release assets](https://github.com/arpbiswas04-coder/WebSticky/releases/tag/v1.7.1).
3. Extract the package to a permanent folder. Keep it there while Chrome uses it. No Node.js installation is needed.
4. In desktop Chrome open `chrome://extensions`, enable **Developer mode**, then select **Load unpacked**.
5. Select the extracted folder containing `manifest.json`. Open Chrome's extensions menu and pin WebSticky.
6. Open a regular website, click WebSticky, select **Enable on this site** and approve access. Try **Floating note** or use the onboarding practice page.

**Troubleshooting**
If Chrome cannot find the manifest, check the selected folder and ZIP name. If nothing appears, reload the site, check Chrome's site permissions, and review private mode, exclusions and visibility in Settings. Re-enable the host after a reset. Keep the installed path stable and export a backup before changing installations.

### Upgrading

1. In WebSticky, open **Settings → Export JSON** and keep the backup outside the extension folder.
2. Extract the new ZIP separately. Copy the extracted files into the same folder Chrome already loads, replacing matching files. Keep the existing extension installed and keep `manifest.json` at the folder root.
3. Open `chrome://extensions`, click **Reload** on WebSticky, and refresh your open websites. Check that the version reads **1.7.1** and your notes appear in the dashboard.

Loading from another folder can create a separate extension with its own local storage. To bring notes into that installation, use **Settings → Import JSON** and choose **MERGE**.

### Build from source

Tested on Windows with Git 2.51, Node.js 24.14 and npm 11.9. Use Git 2.x, Node 24 and npm 11 to reproduce this setup. Other desktop platforms have not had equivalent browser testing.

```powershell
git clone https://github.com/arpbiswas04-coder/WebSticky.git
cd WebSticky
. ./scripts/environment.ps1
npm.cmd ci
npm.cmd run build
```

Load **.output/chrome-mv3** using the same Chrome instructions. For live development the `dev` script starts WXT. For browser tests install Chromium as described in [Storage](STORAGE.md). PowerShell users can invoke npm through npm.cmd to avoid script execution policy issues.

## How to use WebSticky

1. **Write.** Choose Floating note, then click the page. Fill in the title and body, use Aa for formatting and the palette for paper, type and color. Wait for Saved. Drag the top grip or bottom corner. Focus a handle and use arrow keys for small adjustments. Pin a floating card to keep it in view.
2. **Annotate.** Choose Attach, hover over the desired element and click. Escape cancels. For text, select a phrase outside a form, pick a color and choose Highlight or Add note. The popup also offers Text note for the current selection. Click a highlight to recolor it, add or open a note, or remove the highlight. Removing the color keeps attached notes in place. Standalone highlights go to Trash.
3. **Return.** Revisit the matching URL. If a target has disappeared, open Dashboard → Detached, inspect the captured text in More and choose Reattach on the original site or Float to remove the link.
4. **Choose scope.** In the side panel select Page, Website or Global before creating a note. Website notes share an origin. Dashboard creation defaults to Global. Showing global notes on enabled websites is optional.
5. **Find notes.** Open Dashboard from the popup. Search titles, body text, captured passages, URLs, tags or collections. Use the site, color, tag, collection and date filters. Use Jump to return to a target. Archive and Trash support restoration.
6. **Set reminders.** Open More, select a reminder type and choose a time if required. Choose When to reschedule in local time. Next website visit uses the original website. Browser opens after waits for the first browser startup after your chosen time. Snooze sets a new timed alert. Notifications leave a task active until you choose Complete or Cancel reminder. Reopen starts a new reminder. Paused reminders are checked when alerts resume. Chrome and OS settings affect delivery.
7. **Back up.** In Settings choose Export JSON. Export Markdown creates a readable copy. For JSON import, MERGE skips known IDs and REPLACE removes notes missing from the file. Export a separate backup first. **Restore previous notes** swaps your current notes with the snapshot from the last replacement. This includes archived and trashed notes. Settings and permissions are separate.
8. **Hide notes.** Use Hide page notes, Presentation for the current tab, or Settings → Private before opening a sensitive site. Change shortcuts at `chrome://extensions/shortcuts`. Default requests are Alt+Shift+N for placement, Y for visibility, U for picking and L for the dashboard, each with Alt+Shift.

## Technology stack

| Technology | Purpose | Role within WebSticky |
| --- | --- | --- |
| WXT and Chrome MV3 | Packaging and lifecycle | Builds separate views, worker and runtime script |
| TypeScript and Zod | Data contracts | Checks messages, stored notes and imports |
| React and CSS | Interface | Shared controls and isolated overlay styles |
| Tiptap and DOMPurify | Editing | Structured rich text and sanitized HTML input |
| Lucide | Icons | Editor and navigation controls |
| DOM Range and CSS Highlights | Text annotation | Reconstructs selections without wrapping site content |
| Chrome Storage, Alarms and Notifications | Persistence | Local records and scheduled alerts |
| Vitest, jsdom and Playwright | Verification | Model, DOM and persistent Chromium tests |

## System architecture

```mermaid
flowchart LR
  P[Popup] -->|host grant| C[Chrome permissions]
  P -->|tab actions| O[Content script and shadow overlay]
  V[Side panel and dashboard] -->|messages| W[MV3 service worker]
  P --> W
  W -->|register if permitted| O
  O <-->|scoped reads and saves| W
  W <--> S[(Chrome local storage)]
  W --> A[Alarms and notifications]
  O --> E[Anchor and highlight engine]
  E <--> D[Page DOM]
```

Chrome may stop the worker between events. Records persist independently. The worker checks saved host registrations when it starts, and Chrome startup reconciles timed reminders. Storage changes refresh extension views and notify tabs. A shadow root isolates styles. See [engineering details](ARCHITECTURE.md).

## Intelligent anchoring

Choose Balanced or Strict in Settings. Strict requires stronger evidence. Matching uses nearby headings, accessible names, list item keys and image or link destinations. Small edits to longer highlights can be recovered while keeping the original quote. If several targets look equally likely, use Reattach to choose one.

```mermaid
flowchart TD
  N[Linked note] --> Q{Text quote?}
  Q -->|Yes| T[Try exact then bounded edit matching and rank context]
  Q -->|No| E[Collect ID, CSS, XPath and same-tag candidates]
  E --> R[Compare fingerprints and reject contradictory text]
  R --> D{Reliable winner?}
  T --> D
  D -->|Yes| A[Attach or recover]
  D -->|Tie| B[Ambiguous]
  D -->|Missing| M[Wait then detach]
  M -->|DOM changes| N
```

A structural path can change when a paragraph moves or a sibling is inserted. WebSticky also compares text, attributes, stable classes, parent type, neighbors and geometry. An ID change can be recovered from these other signals. Similar scores or equally plausible repeated passages leave the note unresolved. Debounced mutations allow another attempt after lazy loading. Tab URL events refresh single-page routes. Major rewrites may require manual reattachment.

## Data architecture

A UUID identifies each versioned record. Page scope compares cleaned URLs, retaining meaningful queries and optionally fragments. The worker serializes partial writes under individual keys. Legacy v0 records acquire a collection field on read. The example below shows a fictional floating note, one entry in the JSON backup's notes array.

```json
{
  "version": 1,
  "id": "bbfaa429-3aa7-4b81-9cff-51215106f2b6",
  "url": "https://example.org/garden",
  "origin": "https://example.org",
  "page": "Garden guide",
  "scope": "page",
  "title": "Visit",
  "html": "<p>Bring a sketchbook</p>",
  "plain": "Bring a sketchbook",
  "color": 1,
  "x": 42,
  "y": 80,
  "width": 304,
  "height": 246,
  "pin": false,
  "mini": false,
  "anchor": null,
  "quote": null,
  "highlight": false,
  "status": "Attached",
  "tags": [
    "weekend"
  ],
  "collection": "Ideas",
  "alarm": null,
  "created": 1767225600000,
  "updated": 1767225600000,
  "archive": 0,
  "trash": 0
}
```

## Project structure

```text
.github/          Issue forms, pull request template and CI
core/             React views, editor, overlay, matching, data and styles
docs/screenshots/ Reviewed examples
entrypoints/      Worker, content script and extension HTML pages
public/icon/      Manifest icons generated from logo.svg by icons.mjs
scripts/          Local PowerShell environment
tests/            Vitest suites and Playwright workflow
wxt.config.ts     Build, manifest permissions and commands
package-lock.json Reproducible npm dependency graph
```

## Privacy and security

No account, analytics or application backend is required. Notes stay in Chrome local storage unless exported or exposed through page rendering. Opening a link or returning to a page navigates Chrome. Website code may observe an on-page note, even inside Shadow DOM. Keep secrets out of annotations. Use private mode and revoke host access for sensitive sites.

The popup uses activeTab to identify the page. Optional HTTP/HTTPS grants and scripting enable the overlay. Storage persists records, sidePanel and contextMenus provide entry points, and alarms and notifications support reminders. Reset clears local records. Downloaded copies remain. Read [Privacy](PRIVACY.md) and [Security](SECURITY.md).

## Testing and quality assurance

After the source setup, run these commands from the project root.

```powershell
npx.cmd playwright install chromium
npm.cmd run test:unit
npm.cmd run test:integration
npm.cmd run verify
npm.cmd run zip
```

The zip command runs verification and npm audit before packaging the tested build under `release/v1.7.1/` and smoke-testing the extracted archive. Verify runs typecheck, lint, test, build and test:e2e. The local Windows run passed 16 unit tests, 42 integration tests and one sequential browser workflow. Cases include duplicate anchors, inserted content, changed targets, delayed recovery, browser restart, dashboard edits, privacy, conflicting edits, draft exports, backup restoration, storage quota failures, scheduling and notification recovery. The browser fixture grants loopback access in a temporary manifest copy and restores the original permission set for the demo. Native prompts, OS delivery and assistive technology need manual checks.

## Keyboard access

- While placing a floating note, press Enter to place it in the center. In attachment mode use arrow keys to browse common visible elements, then Enter to attach. Escape cancels.
- Select text and press Alt+F10 while the annotation toolbar is visible to focus its controls. Escape dismisses it.
- Focus Move or Resize on a floating note and use the arrow keys for 10-pixel changes.
- The dashboard editor focuses the title on opening. Escape closes the current tool before closing the editor. The extension respects reduced motion.

## Performance

The editor debounces writes, the overlay batches layout work per frame and mutation scans run only for anchored pages. The workflow exercises 1, 10 and 50 visible cards and 1,000 stored records. Large dynamic documents and repeated text indexing can still be expensive.

### Local Chromium measurements

Single runs in a temporary Windows profile using the production bundle and synthetic notes. These timings include Playwright overhead and depend on system load. Run **npm run verify** to repeat the full workflow.

| Operation | v1.5.0 isolated | v1.6.0 isolated | v1.6.0 full workflow |
| --- | ---: | ---: | ---: |
| Replace notes through first render of 1 editor | 79 ms | 43 ms | 57 ms |
| 10 editors | 184 ms | 96 ms | 78 ms |
| 50 editors | 509 ms | 234 ms | 280 ms |
| Open All notes with 1,000 records across 20 sites | 933 ms | 70 ms | 51 ms |
| Filter to a single title | 174 ms | 31 ms | 35 ms |

The open timing ends when the first card is visible. The initial view mounts 60 cards in v1.6.0 and mounted all 1,000 in v1.5.0. The v1.6.0 test loads another 60 by keyboard before searching. The isolated fixture uses a short plain note. The full workflow reuses a formatted note from earlier tests.

Automated axe-core scans reported no violations in the tested dashboard, editor, settings, floating note, popup, side panel and onboarding states under WCAG 2.0/2.1 A and AA rules. Screen-reader use and broader site compatibility still need manual validation.

## Known limitations

Chrome internal pages, the Web Store, PDFs, nested frames and closed shadow trees are unsupported targets. Ambiguity, changing content and hidden DOM text can affect recovery. Local storage has a quota. A replacement needs space for both the incoming notes and a recovery snapshot. Closing a tab or browser before a save finishes can lose pending edits. Alerts can arrive late after sleep or browser closure.

## Roadmap

The next checks cover stable Chrome permissions, screen readers and real-world site compatibility. No cross-device sync or collaboration is currently provided.

## Contributing

Fork the repository, clone your fork, install dependencies, create a topic branch, run verification and open a pull request. Use the issue templates for bugs and feature requests. See [Contributing](CONTRIBUTING.md).

## License

[MIT](LICENSE). Third-party dependencies retain their own licenses.

## Acknowledgements

Thanks to the maintainers of WXT, React, Tiptap, Lucide, DOMPurify, Zod, Vitest and Playwright. The WebSticky mark is supplied as [original SVG artwork](logo.svg).
