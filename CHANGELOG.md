# Changelog

## Unreleased

- Add local FFmpeg two-pass compression, automatic fallback and a Fast mode to Banner File and Ad Demo.

- Compress dropped Ad Demo videos using video preferences before SFTP upload, preserving filenames and formats.

- Allow admins to delete individual regular files in SFTP Manager and Ad Demo with confirmation and an activity log.

- Show the pending banner queue and its navigation badge only in Ad Demo.

- Restrict the Ad Demo page and navigation to admins and share the SFTP file table and breadcrumbs across both pages.

- Let admins browse SFTP beside Ad Demo and select an HTML file to populate its public source.

- Replace browser confirmation prompts with a shared accessible confirmation dialog for banner publication, SFTP editing, uploads and deletion.

- Open published SFTP banners in Ad Demo from the publication notice or review history, with the public folder and actual HTML filename prefilled.

- Increase contrast in the SFTP source editor and distinguish read-only, editing and unsaved states.

- Align SFTP folder names, files and the name column heading, with consistent row heights.

- Confirm banner rejection inline without asking for a reason. Keep prior review history.

- Move completed banner reviews to System Activity and add an admin-only SFTP activity tab with action and user filters.

- Remove the review list from Banner File while retaining local sync feedback and admin review in SFTP Manager.

- Drop files directly on the SFTP listing. Show the upload destination while dragging.

- Submit the same processed banner pair and videos as Download, even when additional input files are present.

- Queue processed banners offline and sync them for admin review. Track publication and rejection history after removing staged files.

- Update legacy YoMedia CreateJS and click script URLs in banner previews and exported HTML.

- Allow admins to drop files into the current SFTP directory with progress and overwrite confirmation.

- Show files and directories immediately when SFTP Manager opens.

- Rename the banner processing page to Banner File across navigation and page headings.

- Download one HTML and JavaScript pair with optional videos in a ZIP. Exclude standalone images and Base64 text. A single video downloads directly when there is no pair.

- Added Admin roles and a protected workspace for reviewing upload activity across accounts.

- Add an Ad Demo workspace page for generating YoMedia ad format demo links.

- Report JavaScript files that need no edits as informational results.
- Report successful, missing, extra, and failed images after file processing.
- Preserve banner script references in downloaded HTML.
- Include the YoMedia Tailwind script and center the animation container in processed HTML.
- Highlight added and modified lines in processed JavaScript and HTML source previews.
- Preview processed videos and download processed JavaScript, HTML, and video files together.
- Group file processing messages and actions above the banner previews.
- Show a dismissible notification after processing uploads.
- Preserve original uploads for videos smaller than 4 MB.

- Improved contrast and line spacing in the JavaScript preview dialog.
- Show processed HTML directly in the upload workspace and hide raw Base64 output.
- Replaced the legacy CreateJS script URL in uploaded HTML previews and enabled standalone HTML previews.
- Added personal file processing history for file selection, processing, and download requests.

## 0.1.0

- Added the authenticated file workspace with multi-file selection, thumbnails,
  and JavaScript previews.
- Added browser-side conversion from PNG to Base64-encoded WebP, embedding
  images in JavaScript, and rewriting selected SDK URLs.
- Added downloads for processed JavaScript and Base64 results.
