# WebSticky | Chrome Web Store submission draft

## Listing

**Name** WebSticky

**Suggested category** Productivity, or Tools if that is the closest dashboard category. Language is English.

**Short description**

Attach sticky notes and highlights to web pages, organize them locally and set reminders to revisit what matters.

**Detailed description**

Return to a page and pick up where you left off. WebSticky lets you write beside a paragraph, highlight a sentence or pin a checklist while you browse.

- Enable only the websites where you want to see notes.
- Place a floating note, attach one to an element or select text to highlight it.
- Choose the color, typeface and paper style. Use the side panel when you prefer to keep notes off the page.
- Find saved notes by website, tag, collection or text. Jump back to the original page from your dashboard.
- Set reminders for a time, your next visit or a future browser startup. Delivery may be delayed when Chrome is closed or asleep.
- Back up your notes as JSON or export a readable Markdown copy.

Notes stay in your Chrome profile. No account or cloud sync is required. Enabled sites can observe notes displayed on their pages. Use Private mode before opening sensitive sites. Keep a separate JSON backup before uninstalling.

Some browser pages, PDFs and embedded frames are unsupported. If a website changes substantially, you can reattach your note manually.

## Images

Use the [128 px icon](../public/icon/128.png), [practice page](images/01-annotate.png), [library](images/02-library.png), [dark theme](images/03-dark.png) and [small promotional tile](images/promo-440x280.png). These are captures of the bundled practice page and dashboard with fictional notes. The tile uses the project mark and bundled Poppins typeface. Run `npm run store:assets` after building to regenerate the images in a temporary Chromium profile.

## Privacy practices worksheet

**Single purpose** Save personal notes and highlights in context on websites the user enables, and help them return to those annotations.

**Remote code** No. Extension scripts, styles, icons and fonts are included in the package. Opening a link or source page navigates Chrome.

**Data handling** Notes, selected passages, surrounding text, page titles, URLs, site preferences and reminder metadata are processed locally. Website content, navigation context and user-entered text can be sensitive. No developer-operated collection endpoint, advertising, profiling or sale. The user can export files and may expose content on enabled websites. Review the current data-use questions against [PRIVACY.md](../PRIVACY.md) before certifying. The publisher must personally confirm disclosures and Limited Use compliance.

**Candidate policy URL after publication** [Public policy](https://github.com/arpbiswas04-coder/WebSticky/blob/main/PRIVACY.md). Check it signed out after the reviewed changes are pushed. [Support](https://github.com/arpbiswas04-coder/WebSticky/issues) is for non-sensitive reports. Supply a monitored publisher contact and private security channel.

## Reviewer instructions

No login, payment or test account. Use the first-run practice page or open the dashboard. On an ordinary HTTP(S) article, click Enable on this site and approve the site prompt. Add a note, reload and verify persistence. Select a sentence, highlight it and click the highlight to edit it. Open Settings, switch on Private and verify the website overlay disappears. Restore visibility, export JSON and choose MERGE to verify duplicate detection.

Use [permission explanations and submission checklist](../RELEASE.md). See Chrome's [listing instructions](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [image guidance](https://developer.chrome.com/docs/webstore/best-listing) and [privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy).
