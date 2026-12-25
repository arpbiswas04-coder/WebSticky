# WebSticky privacy policy

WebSticky stores your notes, tags, collection names, reminders, settings and enabled sites in this Chrome profile. It does not use analytics, advertising, remote processing, account services or cloud sync. It does not sell or send your notes or history to a server. Opening links and original pages navigates Chrome to those destinations.

When you create an annotation, local data can include the page title, a cleaned URL, selected text, nearby text, headings, accessible names, selected element and ancestor attributes (including list item identifiers), resource paths and layout. Matching examines page text on enabled pages. The script avoids standard form controls and does not read password or payment field values. URLs and ordinary page text may still contain personal information. Avoid annotating banking, checkout, health or sign-in pages.

On-page content is shared with the website environment. The shadow root is not a security boundary. A site could inspect, alter or record displayed notes or typing. Use Settings → Private before visiting sensitive sites. This suppresses overlays and leaves extension views available. Disable access completely in Chrome extension details. Exclusions alone suppress display without revoking browser permissions.

Local storage and downloaded backups are not encrypted by WebSticky. Protect the browser profile and backup files. Archived and trashed notes remain recoverable. Settings → Reset local data clears extension records. Uninstalling normally removes extension storage. Delete exported files separately. Reminder notifications use a generic message. Delivery and retry times are stored locally with the reminder and included in JSON backups.

## Browser permissions and portability

activeTab lets the popup identify the current page. Optional HTTP and HTTPS host access allows automatic restoration on approved hosts. scripting registers the overlay. storage saves local records. sidePanel and contextMenus provide Chrome controls. alarms and notifications schedule reminders. No all-sites grant is required at installation.

Settings exports JSON containing notes, including archived and trashed data, or a readable Markdown copy. Selected records can also be exported from the dashboard. JSON imports do not grant website permissions. Clearing storage does not revoke Chrome site permissions or erase exported files.

Replacement imports keep one local snapshot of the previous notes, including archived and trashed items. Emptying Trash leaves that snapshot intact. Discard it in Settings to remove that copy. Unreadable records may be kept separately for manual recovery. Reset local data clears both the snapshot and isolated records. Draft exports and raw recovery files can contain private text. Keep them in a safe location.

## Sensitive pages and access changes

WebSticky pauses overlays on recognized sign-in, checkout, banking and payment routes and URLs with certain credential parameters. These checks are heuristic. A site may use an unrecognized path. Enable only sites you trust. The worker checks both your saved site choice and current Chrome access. Website grants apply to a scheme and hostname across ports. Use Chrome extension settings to revoke access, then reload open pages.
