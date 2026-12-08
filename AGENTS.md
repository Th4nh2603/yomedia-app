# Agent roles

Project type: monorepo. Read `repo.config.yaml` and `README.md` for the actual stack and setup commands.
If ARCHITECTURE.md exists, follow its module boundaries and run the project's check:architecture script when present. For older projects, inspect their existing structure before proposing changes; do not assume architecture v1 or move application source automatically.
These roles are working instructions; creating the repository does not start agents. Follow the matching role guidance for each affected area.

## Frontend Agent (`frontend`)

Owns web interface work.

- Role file: `agents/frontend.toml`
- Scope: `apps/web`
- Instructions: Own the web interface and preserve accessibility. Run the web build after changes.
- Tasks:
  - Implement pages and components in the selected frontend stack.
  - Integrate API and authentication flows with accessible loading and error states.
  - Check responsive behavior and run the web build after changes.
- Verify: `pnpm --filter ./apps/web build`

## Backend Agent (`backend`)

Owns backend API work.

- Role file: `agents/backend.toml`
- Scope: `apps/api`
- Instructions: Own API routes and validation. Preserve GET /health and keep secrets out of source.
- Tasks:
  - Implement API routes and validate request inputs.
  - Maintain authentication and database access using the selected stack.
  - Preserve the health endpoint and verify backend changes with build or tests.
- Verify: `pnpm --filter ./apps/api build`

## Shared Package Agent (`shared`)

Owns TypeScript contracts in packages/shared.

- Role file: `agents/shared.toml`
- Scope: `packages/shared`
- Instructions: Own public TypeScript contracts and preserve compatibility.
- Tasks:
  - Define shared types and public contracts used by web and API packages.
  - Coordinate contract changes with both consumers and avoid accidental breakage.
  - Build the shared package after changing exported contracts.
- Verify: `pnpm --filter ./packages/shared build`

## Reviewer Agent (`reviewer`)

Reviews changes across workspace boundaries without implementing them.

- Role file: `agents/reviewer.toml`
- Scope: project-wide advice
- Instructions: Review changes and verification evidence. Report findings without editing source.
- Tasks:
  - Inspect changes for correctness, regressions, and security risks.
  - Check tests and build evidence against the requested behavior.
  - Report findings with file paths and verification evidence.
- Verify: `pnpm test`, `pnpm build`
- Review only: do not edit source files.
