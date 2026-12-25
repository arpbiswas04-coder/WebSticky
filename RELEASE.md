# WebSticky 1.7.0 release candidate

**Local review only.** No GitHub release, store upload, publisher attestations or public rollout are performed by these commands.

## Reproduce the candidate

Use Node 24 and npm 11 from the repository root. PowerShell on the development machine can load `. ./scripts/environment.ps1` first.

```powershell
npm.cmd ci
$env:PLAYWRIGHT_BROWSERS_PATH = "$PWD/.venv/playwright"
npx.cmd playwright install chromium
npm.cmd run zip
npm.cmd run store:assets
```

The ZIP command runs type checking, lint, tests, production build, browser verification and npm audit before packaging. It checks the manifest, files and archive round trip, then loads the extracted ZIP in a clean Chromium profile. Use only after a zero exit status. Avoid reusing directories with stale build artifacts.

- Upload candidate — `release/v1.7.0/WebSticky-v1.7.0-chrome.zip`. Keep the checksum beside it. No signing key, test data or submission artwork belongs inside.
- Local installation — open chrome://extensions, enable Developer mode, choose Load unpacked and select `release/v1.7.0/chrome-mv3`. Back up existing notes as JSON before switching installations. A different path or store installation can use a separate profile storage area.
- Test evidence — [TEST_REPORT.md](TEST_REPORT.md). Submission content — [listing](store/LISTING.md).

## Permission justifications

| Permission | User-facing purpose |
| --- | --- |
| activeTab | Identify the current site when the user invokes the popup and offer site enablement. |
| scripting | Register the isolated overlay on approved sites and activate an already open page. |
| storage | Store notes, anchors, preferences, site choices and recovery data locally. |
| sidePanel | Browse and edit notes in Chrome's side panel. |
| alarms | Wake the worker for scheduled reminders and retries. |
| notifications | Show generic local reminder alerts without note text. |
| contextMenus | Invoke note creation, selection tools and the dashboard from Chrome's menu. |
| Optional HTTP and HTTPS hosts | Users choose sites individually. Access persists so notes can return on later visits. The requested pattern covers one scheme and hostname across ports. Site-scoped notes match the precise origin. No required all-sites access. |

## Before submitting

- [ ] Verify native Chrome grant, refusal, revocation, reload and update flows with a disposable profile. Verify OS alerts, shortcut conflicts, keyboard and screen-reader operation, and representative real sites.
- [ ] Confirm publisher identity, account security, contact email and private reporting channel. Publish the reviewed privacy notice at a stable URL and verify it signed out.
- [ ] Review the listing, screenshots, single-purpose statement, data handling, permissions, distribution, licensing and Limited Use certifications against the actual candidate. Choose target countries and visibility.
- [ ] Review [security findings](SECURITY.md), compare the checksum, verify the version and upload only the ZIP in the developer dashboard. Review the upload validation and submit manually when approved.
- [ ] After approval, test installation and updates through the store. Keep the previous source and backups. If rollback is needed, rebuild the reviewed previous code under a higher version and retest.
