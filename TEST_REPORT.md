# WebSticky 1.7.1 verification report

Local run on Windows with Node 24.14.0, npm 11.9.0 and Playwright Chromium. Test profiles contained fictional data. No publisher account or personal Chrome profile was used.

| Final check | Outcome |
| --- | --- |
| npm ci, npm audit, npm audit --omit=dev | Passed, zero known vulnerabilities reported |
| npm run typecheck and npm run lint | Passed |
| Unit suite | 16 passed |
| Integration suite | 42 passed |
| npm run verify | 58 total, zero failed or skipped, production build and browser workflow passed |
| npm run zip | Verified production build, audit, 25 archive entries, original-manifest smoke test passed |
| Store artwork | Three 1280×800 screenshots, one 440×280 tile |

## Evidence and scope

The browser workflow uses a disposable copy of the production build with a temporary loopback grant. It exercises creation, formatting, dragging, resizing, two-tab updates, reload and restart, website scope, blocked routes, withdrawal of stored authorization, settings, reminders, recovery and import conflicts. Fixtures exercise React, Angular and Vue, zoom, lazy loading, lost and ambiguous anchors. Native permission prompts are outside this fixture.

The second profile loads the extracted release ZIP without changing the manifest. It checks version, absence of initial host grants, demo note persistence, dashboard and settings. SHA-256 for the local candidate is `e2dfb14b20ecac7119ec2608830e1b4be131308e90fb907d2e0f8d5d2b9789b2` (713,192 bytes). Recheck the generated checksum for any rebuild.

The browser run also checked rejection of permission requests from the dashboard, popup enablement with a pre-granted test host, reloading the popup, both website jump controls, Back, selection controls, color preview and practice navigation. A separate same-path upgrade check used a disposable Chromium profile with a saved v1.7.0 demo note. Its title persisted in v1.7.1. Review settings and Skip to dashboard both worked.

One local run measured 70, 92 and 364 ms from import to 1, 10 and 50 ready editors. Opening a 1,000-note library across 20 sites took 61 ms with 60 cards mounted. Filtering to one result took 26 ms. These measurements include automation overhead.

The automated WCAG checks reported no violations in the tested dashboard, editor, settings, floating note, popup, side panel and onboarding states. A visual pass used the current and earlier browser captures of those surfaces plus the picker, annotation toolbar, list, dark theme, empty, detached and reminder states. Store images use a separate profile. Manual screen-reader, high zoom, live-site and native UI validation remain open.

## Defects found and corrected

A stricter HTML filter initially dropped checklist controls. The regression test failed, then passed with a dedicated link validator and checkbox-only input handling. A nullable sanitizer result was caught by TypeScript and now falls back to empty content. The original npm audit reported four high-severity entries through a shared build dependency. See [security review](SECURITY.md) for remediation.

## Outstanding

Follow [RELEASE.md](RELEASE.md) for manual checks. This local run excludes store review, native Chrome and Brave permission prompts, automatic popup reopening after native consent, independent security assessment and OS notification visibility. Tests do not guarantee compatibility with every page, accessibility setup or browser version.
