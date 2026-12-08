# Generated architecture v1

Project: **yomedia-app** (monorepo).
Stack: frontend-framework: vite@8, workspace: pnpm-workspaces@10, frontend-library: react@19, backend-framework: express@5, shared-language: typescript@5, testing: vitest@4, database: postgresql@16, orm: prisma@6.
Capabilities: auth-clerk.

This document describes the scaffold generated for this project. New features follow the same dependency rules. It is application-owned guidance: update it as your architecture evolves. PluginCore does not automatically restructure existing application source.

## Cây thư mục có chú thích

Các đường dẫn dưới đây ứng với cấu hình đã chọn; thêm feature tại modules/ (backend) hoặc features/ (frontend).

```text
ARCHITECTURE.md # Hướng dẫn ranh giới module và nơi mở rộng tính năng
README.md # Cách cài đặt, cấu hình và chạy project
scripts/check-architecture.mjs # Kiểm tra import giữa các lớp; không thay thế build/test
apps/api/src/
  server.ts # Bootstrap, mở cổng và đóng tài nguyên khi dừng process
  app.ts # Ghép middleware/routes, không tự listen khi import
  composition.ts # Khởi tạo adapter và inject dependency vào service
  config/env.ts # Kiểm tra cấu hình trước khi khởi động
  db/index.ts # Tạo ORM client/pool và cung cấp cleanup
  modules/health/ # Health service và HTTP adapter, không truy vấn database
  modules/auth/ # HTTP adapter xác thực qua SDK Clerk
    http/ # Routes và xử lý request theo cơ chế auth đã chọn
    index.ts # Giao diện công khai của module
apps/web/src/
  App.tsx # Entrypoint chuyển giao render cho feature
  features/auth/ # Giao diện và thao tác xác thực
    index.ts # Chỉ xuất những thành phần được phép dùng từ bên ngoài
    ui/ # Thành phần trình bày của feature
    model/ # State và thao tác theo vòng đời component/request
    api/ # Gọi endpoint phục vụ feature
  shared/api/http.ts # HTTP transport dùng chung
packages/shared/ # Types/contracts dùng chung, không import source của ứng dụng
```

Run `pnpm check:architecture` from the repository root after installing dependencies. Run the application build and behavioral tests separately; import checks alone do not prove runtime correctness.

## Dependency rules

- HTTP adapters call application services. Services depend on domain contracts, with repositories/security implementations injected through factories.
- Domain contains plain types and business rules; no framework, database, environment or process I/O.
- Application must not import infrastructure or HTTP implementations. The composition root wires implementations to service ports.
- Features expose a public index; another feature must not deep-import their internals.
- Backend module indexes expose domain/application contracts only. The app wires HTTP adapters directly; application services may consume another module's public contract without importing its HTTP or ORM adapters.
- UI uses a feature model (hook/composable/provider), which calls its API module; transport helpers do not own business state.
- Shared contracts must not import application source, ORM models or credentials. Web never imports backend source.
- Add a repository only for a feature that actually needs persistence. Do not create generic base CRUD classes or empty layers.

## Backend

Root: `apps/api/src/`.

| Area | Responsibility |
| --- | --- |
| server.ts | Process startup, bootstrap, listen and shutdown |
| app.ts | App factory and middleware/route composition |
| composition.ts | Construct concrete dependencies and inject them |
| config/ | Read/validate runtime configuration |
| db/ | ORM connection and schema; not business logic |
| modules/<feature>/domain/ | Business types, errors and repository/security ports |
| modules/<feature>/application/ | Use cases receiving dependencies |
| modules/<feature>/infrastructure/ | ORM/security implementations |
| modules/<feature>/http/ | Input validation, routes, cookies and error mapping |
| modules/<feature>/index.ts | Public interface |

Health has no persistence layer. Custom auth uses injected repositories and password/token adapters; Clerk uses its SDK HTTP adapter without a fake local user service. Preserve existing HTTP contracts when adding features. The optional `src/mcp/` entrypoint remains separate from HTTP/DB; stdout is reserved for protocol messages.

To add a feature: define domain contracts, implement/test service using fakes, implement the needed adapters, wire them in composition, register routes in app and add HTTP tests. Keep error details and credentials out of public responses. Importing a service must not start a server or connect to the database.

## Frontend

Root: `apps/web/src/`.
App is the application entrypoint; features/<name>/ groups UI, model and API. Hooks/composables own state and actions. shared/api holds transport concerns. Reuse existing UI and styles rather than duplicating controls.

Do not put secrets in client environment variables or public runtime config. Authentication SDK providers remain framework adapters. Keep loading, error, sign-in and sign-out behavior when extracting components.

## Workspace boundaries

apps/web and apps/api communicate over HTTP. packages/shared contains only deliberately shared types/contracts. Neither application imports the other application's source. Keep pnpm workspace dependency declarations and build order consistent when introducing shared contracts.

## Validation and maintenance

Test services with fake ports, adapters against their contract, and the generated app with its actual framework build. For authentication test unsuccessful requests, session cookies, logout and bootstrap failures as well as successful login. For Nuxt test SSR across different users and proxy cookie forwarding. Configure secrets at runtime and run database schema commands explicitly.

The static checker examines TypeScript/JavaScript imports and Vue script blocks. It understands generated relative paths, workspace packages and Nuxt aliases. It reports unsupported internal alias/dynamic imports instead of assuming they are safe. Framework auto-imports and runtime side effects require build/runtime tests and review. Extend the checker deliberately when adding aliases or a new layer.
