<p align="center"><img src="public/icon/128.png" width="80" alt="WebSticky logo"></p>

<h1 align="center">WebSticky</h1>

<p align="center"><strong>Leave a note right where you found the idea.</strong></p>

<p align="center">
  <a href="https://github.com/arpbiswas04-coder/WebSticky/releases/download/v1.7.1/WebSticky-v1.7.1-chrome.zip"><strong>Download WebSticky v1.7.1 for Chrome</strong></a><br>
  Free beta · Desktop Chrome 125 or later · No account required
</p>

<p align="center">
  <a href="#installation">Install</a> ·
  <a href="#upgrading">Upgrade</a> ·
  <a href="#first-note">First note</a> ·
  <a href="#features">Features</a> ·
  <a href="#privacy">Privacy & backups</a> ·
  <a href="#help">Help</a>
</p>

WebSticky lets you write in the margins of the web. Leave a question beside a paragraph, highlight a quote, or keep a checklist next to a tutorial. When you return to an enabled page, WebSticky looks for the places you marked.

![Field Journal hiking article with a highlighted trail direction and a WebSticky note about where to meet](docs/screenshots/highlight.png)

<a name="installation"></a>

## 1. Install WebSticky

This beta installs manually from GitHub. The screenshot below shows Chrome on Windows.

1. **[Download the Chrome ZIP](https://github.com/arpbiswas04-coder/WebSticky/releases/download/v1.7.1/WebSticky-v1.7.1-chrome.zip).** Choose `WebSticky-v1.7.1-chrome.zip` if you’re browsing the [release page](https://github.com/arpbiswas04-coder/WebSticky/releases/tag/v1.7.1). The **Source code** archives are for developers.

2. **Extract the ZIP.** On Windows, right-click it and choose **Extract All**. Pick a permanent folder such as `Documents\WebSticky`.

3. **Open Chrome’s extensions page.** Paste `chrome://extensions` into the address bar and press **Enter**.

4. **Turn on Developer mode** in the upper right. Click **Load unpacked** in the upper left.

   ![Chrome Extensions with Developer mode on and Load unpacked visible](docs/screenshots/chrome-install.png)

5. **Choose the extracted folder** that contains `manifest.json`. Click **Select Folder**. You should see a WebSticky card and a welcome tab.

6. **Pin WebSticky.** Click the puzzle-piece icon in Chrome’s toolbar, then click the pin beside WebSticky.

> **Keep the extracted folder in place.** Chrome loads WebSticky from it. You can delete the ZIP after installation.

<a name="upgrading"></a>

## 2. Upgrade without losing your notes

> **Back up first.** Open **WebSticky → Dashboard → Settings → Export JSON**. Save the backup outside your extension folder and leave the existing extension installed.

1. Download the [new Chrome ZIP](https://github.com/arpbiswas04-coder/WebSticky/releases/download/v1.7.1/WebSticky-v1.7.1-chrome.zip) and extract it into a temporary folder.

2. Copy the **contents** into the folder Chrome already uses. Replace matching files. Check that `manifest.json` sits directly inside the original folder.

3. Open `chrome://extensions` and click the **Reload** icon on the WebSticky card.

4. Refresh your open websites. Check that the card shows **1.7.1** and your notes appear in the dashboard.

If you loaded a different folder and see an empty dashboard, open **Settings → Import JSON**, select your backup and type **MERGE**. This adds missing notes and skips IDs that already exist.

<a name="first-note"></a>

## 3. Write your first note

Want to try it without granting website access? Choose **Try the practice page** in the welcome tab.

On a website of your choice, click the smiling WebSticky icon, select **Enable on this site** and approve access. If Chrome closes the popup, click the icon again.

- **Write anywhere.** Choose **Floating note**, click the page and start typing. Wait for **Saved** before closing the tab.
- **Attach a note.** Choose **Attach**, then click a heading, image or paragraph. Press **Esc** to cancel.
- **Mark a passage.** Select text and choose **Highlight** or **Add note**. Click the highlight later to change its color, add a comment or remove the highlight.

<a name="features"></a>

## 4. Find and organize your notes

Open **Dashboard → Websites** and pick a site. Click the arrow on a note to return to its original page and jump to the passage when available. The arrow beside the website address opens the most recently edited visible note.

![WebSticky dashboard with search, filters and color-coded notes](store/images/02-library.png)

| What you want to do | How WebSticky helps |
| --- | --- |
| Find a saved idea | Search titles, notes, highlighted text, websites or tags. Narrow results by color, date or collection. |
| Choose where a note belongs | Keep it on one page, use it across a website, or make it global. Browse notes in the side panel while you work. |
| Make a note your own | Choose colors, typefaces, text sizes and paper styles. Add links, lists and checkboxes. |
| Keep your page clear | Drag, resize, minimize or pin notes. Use presentation mode to hide them temporarily. |
| Remember to follow up | Set a date, your next site visit or a future browser start. Snooze or complete reminders as you go. |
| Tidy up | Select several notes to archive, export or move to Trash. Restore deleted notes from **Trash**. |

<details>
<summary>See the toolbar popup and side panel</summary>

| Toolbar popup | Side panel |
| --- | --- |
| ![Tools for the current website](docs/screenshots/popup-site.png) | ![Browse notes while reading](docs/screenshots/sidepanel-site.png) |

</details>

<a name="privacy"></a>

## 5. Privacy and backups

WebSticky saves notes in your **current browser profile**. There’s no automatic sync between computers. Export a JSON backup before uninstalling, changing profiles or moving to another device. Keep the backup somewhere private.

A website may be able to see notes displayed over it. For sensitive writing, turn on **Private mode** in Settings to keep notes in the side panel. You can also switch WebSticky off for individual sites.

[Read the privacy policy](PRIVACY.md) · [Download checksum](https://github.com/arpbiswas04-coder/WebSticky/releases/download/v1.7.1/WebSticky-v1.7.1-chrome.zip.sha256)

<a name="help"></a>

## 6. Quick fixes

<details>
<summary>Chrome says the manifest is missing</summary>

Open the extracted folder in File Explorer. If there’s another folder inside, open it until you see `manifest.json`. In **Load unpacked**, choose the folder containing that file. Chrome’s folder picker may hide individual files.

</details>

<details>
<summary>My notes aren’t showing on a website</summary>

Refresh the page and check that the site is enabled. Review visibility, private mode and website exclusions in Settings. Chrome internal pages, the Chrome Web Store, PDF viewers and some embedded content are unsupported.

</details>

<details>
<summary>The page changed and my note lost its place</summary>

Open **Dashboard → Detached**, find the note and choose **Reattach**. Pick the new location on the page. Your note stays available even if its original passage disappeared.

</details>

<details>
<summary>A reminder arrived late</summary>

Chrome may deliver reminders after the browser reopens or your computer wakes up. Check that notifications are enabled in WebSticky and allowed for Chrome by your operating system.

</details>

---

[Report a problem](https://github.com/arpbiswas04-coder/WebSticky/issues) · [Release history](https://github.com/arpbiswas04-coder/WebSticky/releases) · [MIT license](LICENSE)
