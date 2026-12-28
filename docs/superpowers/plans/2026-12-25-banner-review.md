# Banner review implementation plan

**Goal** — Queue processed banner files offline, synchronize private copies for admin review, then remove temporary bytes after rejection or successful publication while retaining history.

**Architecture** — React and IndexedDB own unsynchronized batches. Express and Prisma track immutable manifests, progress and review history. The API stores scanned bytes outside the web root. PostgreSQL advisory locks serialize decisions. The existing SFTP service publishes individual files.

1. [x] Define the shared manifest and review contracts. Add a Prisma migration for batches keyed by owner and client UUID. Generate the client and build shared.
2. [x] Exercise the Express routes with injected identities, isolated storage and fake SFTP. Check duplicate submissions, scanner failure, ownership, revoked roles, conflicts, partial retries, rejection, cleanup and history.
3. [x] Implement the review service, storage and HTTP adapters under apps/api/src/modules/banners. Register them in composition and app. Retry cleanup at startup and periodically. Run API tests.
4. [x] Reuse bannerDownload to persist exactly the processed assets. Mount the owner-scoped outbox in WorkspacePage, retry on reconnect and every 30 seconds, show personal status and pending count.
5. [x] Add admin review to SFTP Manager. Preview without executing submitted code. Confirm destination and individual overwrites. Retain partial progress and prevent publishing to a different destination on retry.
6. [x] Document persistent storage, scanner and migration requirements. Run pnpm test, build, lint and check:architecture. Report environment limitations.

## Verification

- Shared 10, API 15 and web 11 tests passed. Workspace build, lint and architecture checks passed.
- Local PostgreSQL migration applied. Prisma client generation reported EPERM replacing the Windows engine DLL. The generated model worked in two rolled-back PostgreSQL tests with ClamAV, advisory locking and private temporary storage.
- Headless Edge with simulated Clerk and API verified persistence across reload, owner separation and reconnect. HTTP tests simulated SFTP writes. No production publication was attempted.