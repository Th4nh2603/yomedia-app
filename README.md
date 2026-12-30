# yomedia-app

## Repository version

Run `pnpm version:show` to read the current monorepo version from the root
`package.json`. Record upcoming changes under **Unreleased** in
[CHANGELOG.md](CHANGELOG.md).

The workspace sidebar shows `major.minor.MMDDYYYY`, derived from the root
version and the `releaseDate` field (`YYYY-MM-DD`). The web build embeds this
label so it stays consistent across deployments of the same release.

For a release, update the root version using SemVer, update `releaseDate`, and move the relevant
changelog entries under that version. After committing both files, create an
annotated Git tag that matches the root version, for example
`git tag -a v0.1.0 -m "Release v0.1.0"`. Use `git tag --list "v*"` to list
release versions.

## Architecture

Read [Generated architecture v1](ARCHITECTURE.md) before adding features. Run `pnpm check:architecture` to check module boundaries.


## File workspace

1. Set Clerk keys in `apps/api/.env` and `apps/web/.env` using their example files. Set `VITE_API_ORIGIN` if the API is not at http://localhost:3001.
2. With Node.js 22, Docker Compose v2 and `ssh-keygen`, run `node scripts/setup-local-storage.mjs` from the root. It starts PostgreSQL, OpenSSH SFTP and ClamAV on loopback, waits for readiness and sets local credentials in `apps/api/.env`. Keep the ignored `.plugincore-storage/` directory and Compose volumes so the client key and host key survive restarts.
3. Run `pnpm db:migrate` on a fresh database to apply the versioned schema. Baseline any existing database created with `db:push` before applying migrations. Use a direct PostgreSQL connection or a session-mode pooler for the storage advisory lock.
4. Grant access with `pnpm --filter ./apps/api upload-access grant <clerk-user-id>`. Use `list` or `revoke <clerk-user-id>` with the same command to manage access. Revocation preserves existing data.
5. Run `pnpm dev`, sign in to the web app, then choose Banner File to open `/banner` (shown as `/#/banner` with HashRouter).

| Web route | Access | Screen |
| --- | --- | --- |
| `/` | Clerk session | Workspace and API session check |
| `/sign-in/*` | Public | Sign-in and Clerk flow steps. Set `VITE_CLERK_SIGN_IN_URL` to change the base path. |
| `/banner` | Clerk session and API file access grant | File workspace |
| `/reports`, `/settings` | Clerk session | Midnight Workspace screens when that design is applied |
| `/admin/reports` | Clerk session and Admin role | Upload activity across accounts |
| Other web paths | Public | Page not found |

### Browser video compression

Settings → Video applies to Banner File and Ad Demo drops. Direct SFTP Manager uploads keep the original bytes.
Auto tries FFmpeg.wasm two-pass encoding first, then Fast on failure. High Quality uses only FFmpeg.
Fast uses Mediabunny with WebCodecs on HTTPS or localhost, or MediaRecorder when WebCodecs is unavailable.
The local FFmpeg worker loads the single-threaded core and WASM from the frontend on demand.
Serve the generated .wasm asset with application/wasm. First use requires access to the frontend assets.
No video is sent to an encoder service. Upload and sync still require the API.

The default threshold is 4 decimal MB. Smaller videos pass through unless conversion is forced.
Input videos must be under 300 MB. Default output is 640×360 at 25 fps with 128 kbps stereo audio
at 44.1 kHz when present. Automatic bitrate reserves space for audio and container overhead.
A manual bitrate caps the target. The encoder retries oversized outputs up to three attempts.
Banner File targets MP4 (H.264/AAC). Ad Demo retains the original filename and container.
Existing browser settings retain their bitrate preferences. Use Reset to defaults and Save settings
to enable the new bitrate defaults. Include the frontend origin in the API's WEB_ORIGIN for uploads.

### Banner review

After processing one HTML and one JS file, Banner File saves the output and up to six accompanying videos to an account-specific IndexedDB queue. Each file must be nonempty and at most 25 MiB. Download remains independent. The queue retries every 30 seconds while the signed-in workspace is open and when connectivity returns. Reopen the same browser profile and account to resume. Clearing site data before synchronization loses pending files.

Run `pnpm --filter ./apps/api db:generate` and `pnpm --filter ./apps/api db:migrate` before deploying the API. Use the existing PostgreSQL session connection for advisory locks and run ClamAV. Set `BANNER_STAGING_DIR` to a persistent private directory shared by all API instances, outside any web or SFTP root. The local default is `.banner-staging` relative to the API working directory. Reserve disk space and configure the proxy to handle multipart uploads and SFTP timeouts. Active users can have up to 30 open batches each. Files stay local until the scanner and server acknowledge the batch.

The Ad Demo badge counts pending and partial batches. Admins can inspect source text and videos, select the current directory and publish, or confirm rejection inline without entering a reason. Uploads publish HTML last. Partial transfers keep their destination and resume with the remaining files. A server interruption after a remote write can require a fresh overwrite confirmation. Rejection and full publication close the batch before deleting temporary files. The API retries failed deletions on startup and every minute. PostgreSQL retains metadata, actions and decisions. Files already on SFTP are never removed by cleanup.

### Admin SFTP manager

After publication, **Mở trong Ad Demo** opens the exact banner from the Ad Demo review panel or review history. Only admins can open the Ad Demo page. It lists the latest 30 published batches across all owners. The Source field remains editable. The default connection maps its manager root to `https://media.yomedia.vn/`. For example, with a manager root of `/media`, the SFTP directory `/media/demo/example` maps to `https://media.yomedia.vn/demo/example`. Verify the public web mapping before deployment.

Set `SFTP_PUBLIC_BASES` in the API environment to a JSON object mapping connection IDs to public HTTPS base URLs, such as `{"env":"https://media.yomedia.vn","<connection-id>":"https://cdn.example.com/banners"}`. This replaces the default mapping. Unmapped connections are omitted. Ad Demo uses the published HTML filename for display banners. Video tag formats still require a separately hosted `make-vast.xml`.

Open **System Activity → Lịch sử duyệt** to inspect published and rejected batches. Expand a banner to see its files and review events. **System Activity → SFTP** shows connection, directory and file operations, filterable by action and the acting admin's Clerk ID. The Ad Demo review panel lists open and partially published batches.

Use `/admin/sftp` to manage connections and browse remote directories. All endpoints under
`/api/admin/sftp/connections` require an authenticated Clerk user with the database ADMIN role.
Admins can browse remote entries and edit existing UTF-8 .js and .html files up to 1 MiB.
The manager opens the configured root automatically and lists files and directories together.
Click a server name to switch connections or a directory name to browse it.
Admins can drop one or more non-empty files directly on the SFTP listing.
Uploads go to the open directory, one at a time, with a 25 MiB limit per file.
The UI asks before replacing a file. Replacements require POSIX rename support.
Uploads publish the supplied bytes directly, without a malware scan. Use trusted files.
Open the source, edit and confirm the overwrite. The editor displays plain text.
Saving compares the original version again before POSIX rename. Concurrent external changes
in the final check-to-rename interval are still possible. A replacement preserves basic permissions
but can change ownership and ACLs. Deleting a connection keeps audit events.

1. Run `pnpm --filter ./apps/api db:generate` and `pnpm db:migrate` against the intended database.
2. The API automatically lists **YoMedia Default (ENV)** when `SFTP_HOST`, `SFTP_USERNAME`,
   `SFTP_DIRECTORY`, `SFTP_HOST_FINGERPRINT` and exactly one of `SFTP_PASSWORD` or
   `SFTP_PRIVATE_KEY_PATH` are configured. It honors `SFTP_PORT` and `SFTP_ED25519_ONLY`.
   Set `SFTP_MANAGER_ROOT` to the absolute directory admins may browse. It defaults to
   `SFTP_DIRECTORY`. Choosing a folder in the manager only changes the current view.
   Upload storage continues using `SFTP_DIRECTORY`. The connection's test status resets
   on API restart. The following manager settings apply only to additional connections.
   Configure `apps/api/.env` using the SFTP_MANAGER settings in `.env.example`.
   Generate an independent 32-byte random key for `SFTP_MANAGER_KEY_V1_HEX` (64 hex characters).
   Keep it in secret storage and retain older key versions when rotating. Losing a key makes its credentials unreadable.
3. Set `SFTP_MANAGER_ALLOWED_HOSTS` to trusted, operator-controlled hostnames or IPv4 addresses separated by commas.
   Set `SFTP_MANAGER_ALLOWED_PORTS` to the allowed port numbers. An empty host list denies all user-entered destinations.
   Restart the API after changes.
4. Confine the SFTP account on the server to its intended directory. For browsing only, use
   read-only permissions. Saving requires write access to the containing directory and the
   OpenSSH POSIX rename extension. Enter the absolute path as
   seen by that account, without a trailing slash except for `/`. Verify the SHA256 host fingerprint independently.
   Use a password or an unencrypted SSH private key. Test the connection and save it.

The page shows the last explicit test of each saved connection. Each browse or test opens a fresh SSH session.
The upload storage configuration and GitHub deployment secrets are independent.

### Clerk profiles

After applying migrations, run `pnpm --filter ./apps/api db:generate` and
`pnpm --filter ./apps/api build`, then `pnpm --filter ./apps/api users:sync`.
On Windows, stop processes holding the Prisma engine DLL before regenerating the client.
The sync command reads all current Clerk users and can be rerun after an interruption.
It matches by Clerk ID only and leaves legacy local users, passwords and role grants untouched.
It does not infer deletions from missing records.

Signed-in visits to `/api/session/role` or `/auth/me` refresh the current profile in the background
at most once every five minutes per session per API process after a successful refresh.
For event updates, configure a Clerk webhook to the public HTTPS API path
`/api/webhooks/clerk` for `user.created`, `user.updated`, `session.created` and `user.deleted`.
Set `CLERK_WEBHOOK_SIGNING_SECRET` in the API environment and restart the server.
Without that secret the endpoint returns 503. A verified deletion clears profile details
and retains the Clerk ID with DELETED status. User.role defaults to USER. Admin access
requires both ADMIN and ACTIVE on the matching Clerk profile. Profile sync preserves roles.
Before migrating older installations, sync all existing admin accounts using the profile
sync release. Migration stops if a role has no matching Clerk profile.

### Activity administration

Apply the database migrations with `pnpm db:migrate` before starting the updated API.
Use `pnpm --filter ./apps/api role-access grant-admin <clerk-user-id>` to grant
access to the admin activity report. Use `list-admins` to list assignments or
`revoke-admin <clerk-user-id>` to remove one. Verify the target Clerk user ID
before granting access. Upload storage access still uses `upload-access`.
The admin report supports filtering by Clerk user ID. The API logs successful
admin activity reads with the admin ID, filter and page.

Build the web app with `pnpm --filter ./apps/web build` and verify architecture with `pnpm check:architecture`. Test direct navigation and browser refresh with `pnpm --filter ./apps/web preview`. On your production host, serve assets from `apps/web/dist/` and rewrite frontend page requests to `index.html`, including `/upload.html`. Serve static assets first and return a 404 for missing assets. If the API shares the web origin, forward API requests such as `/api/*`, `/auth/*` and `/health` to the backend before applying the SPA fallback.

For external SFTP, set the SFTP variables manually in `apps/api/.env`. Use a private writable directory and obtain its SHA256 host fingerprint from the server administrator. Supply a trusted ClamAV service with a stream size limit of at least 25 MiB. Set `UPLOAD_KEY_HEX` to a securely generated 32-byte hex key for version 1. To rotate, keep that key, add a distinct key such as `UPLOAD_KEY_V2_HEX`, then set `UPLOAD_KEY_VERSION=2`. Retain earlier keys while matching files exist.

Run `pnpm --filter ./apps/api upload-reconcile` to preview up to 100 incomplete uploads or deletions idle for at least 30 minutes. Append `--apply` to select and reconcile the currently eligible records. The command checks row state again and skips records whose storage operation holds a lock. Failed cleanup can be retried after the waiting period. The Docker services can be stopped with `docker compose --project-directory . -f infra/compose.yaml -f infra/compose.storage.yaml stop`.

The workspace accepts one MP4, HTML or JavaScript file up to 25 MiB per upload. Each user can access only their own files while their grant is active. Downloads are attachments, including HTML and JavaScript. If a deletion fails, retry from the file list. Re-granting access for the same Clerk user ID restores access to that user's existing files.

Storage uses AES-256-GCM with a per-file nonce. A failed or uncertain storage write can leave a pending database record for later reconciliation. Keep uploaded content outside any public web root.

### Local infrastructure and existing installations

The generated Compose files are `infra/compose.yaml` (PostgreSQL) and `infra/compose.storage.yaml` (SFTP and ClamAV). Run Compose commands from the repository root and use that root as the project directory. To validate the configuration without starting services:

```sh
docker compose --project-directory . -f infra/compose.yaml -f infra/compose.storage.yaml config --quiet
```

For a local installation created with the previous layout:

1. From the original repository root, run `docker compose -f docker-compose.yml -f compose.storage.yaml config` and record the project name, services, volume names and bind mount sources. Keep the Compose files available for rollback. Preserve the repository directory name, any custom `COMPOSE_PROJECT_NAME`, the original volumes, the ignored `.plugincore-storage/` directory and `apps/api/.env`.
2. Move `docker-compose.yml` to `infra/compose.yaml` and `compose.storage.yaml` to `infra/compose.storage.yaml` as part of applying the scaffold changes. From the root, run the validation command above and rerun it with `config` in place of `config --quiet` to compare resource names and mount sources with step 1. If the original stack was started with `-p`, set `COMPOSE_PROJECT_NAME` to that same value before validation and setup.
3. Once the configuration matches, run `node scripts/setup-local-storage.mjs` from the root. Verify that a known file remains visible and downloadable. If you need to roll back, stop the services with the new Compose command and restart with the previous files, project name and original volumes. Avoid `down -v` during this procedure.
