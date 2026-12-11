# Changelog

## Unreleased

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
