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
5. Run `pnpm dev`, sign in to the web app, then choose Upload files to open `/uploads`.

| Web route | Access | Screen |
| --- | --- | --- |
| `/` | Clerk session | Workspace and API session check |
| `/sign-in/*` | Public | Sign-in and Clerk flow steps. Set `VITE_CLERK_SIGN_IN_URL` to change the base path. |
| `/uploads` | Clerk session and API file access grant | File workspace |
| `/reports`, `/settings` | Clerk session | Midnight Workspace screens when that design is applied |
| `/admin/reports` | Clerk session and Admin role | Upload activity across accounts |
| Other web paths | Public | Page not found |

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

### Outlook Mail on localhost

The first Mail release reads Inbox and Sent and sends new messages, replies, reply-all and forwards. @mention detection and AI analysis are not enabled. Both the web app and API must run on the same computer for this localhost setup.

1. Register a single-tenant **Web** application in the company's Microsoft Entra tenant. Add `http://localhost:3001/api/mail/callback` as a redirect URI and delegated Microsoft Graph permissions `Mail.Read` and `Mail.Send`. Your tenant may require IT approval for consent or app registration.
2. Provide the API runtime with `MAIL_ENABLED=true`, `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_REDIRECT_URI=http://localhost:3001/api/mail/callback`, and a random 32-byte hex `MAIL_TOKEN_ENCRYPTION_KEY_HEX`. Keep these values on the API host only. Use the same hostname `localhost` for the web and API; avoid mixing `localhost` and `127.0.0.1` in this flow.
3. Apply the versioned schema with `pnpm db:migrate` and generate the Prisma client with `pnpm --filter ./apps/api db:generate`. Then start web and API with `pnpm dev`, sign in through Clerk, and open `#/mail`. On first use, select **Kết nối Microsoft** and complete the Microsoft consent flow.

Mail reads and sends through the local API. A Microsoft Graph `202 Accepted` response means the send request was accepted; it does not prove delivery. If the app reports an unknown result after a timeout, check Sent before trying again. Disconnect removes Yomedia's stored connection and token cache; it does not revoke consent in Microsoft Entra. Backend runtime logs and database backups must stay private because the backend handles work email and encrypted token cache. Do not expose the localhost API to the public internet.

With Mail enabled, the API binds to loopback only and rejects a LAN `HOST` value. It cleans up expired OAuth transactions at startup and every minute. Sending is limited to ten requests per minute per Clerk user on this single-process local backend. Reply confirmation displays `Reply-To` when the message specifies it.
