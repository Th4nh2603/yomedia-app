# Outlook Mail Local Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kết nối mailbox Microsoft 365 của người dùng Clerk, hiển thị Inbox/Sent/detail và gửi mới, Reply, Reply All, Forward khi cả web/API chạy local.

**Architecture:** Express BFF xử lý OAuth confidential client và mọi cuộc gọi Graph; React chỉ gọi API Yomedia. Token cache được mã hóa và phân vùng theo Clerk user. Mention/AI giữ tắt.

**Tech Stack:** React 19, Vite 8, Express 5, Clerk, Prisma 6/PostgreSQL, MSAL Node, Microsoft Graph v1.0.

**Spec:** `docs/superpowers/specs/2026-12-13-outlook-mail-design-v1.1.md`

## Global Constraints

- Không đọc bất cứ file `.env`, `.env.*`, `*.env`; không thay đổi phần việc hiện có của người dùng.
- Không commit, push, deploy khi chưa được người dùng giao việc đó.
- Không đưa Microsoft token/credential hoặc nội dung mail vào log, URL frontend, persistent browser storage.
- Mọi API nghiệp vụ xác thực Clerk và giới hạn theo kết nối của chính user; OAuth callback ràng buộc state, cookie, phiên khởi tạo.
- Graph delegated `Mail.Read`, `Mail.Send`; không xin `Mail.ReadWrite` hoặc application permissions.
- Bản đầu giữ `MAIL_MENTION_ENABLED=false`; không hiển thị @mention giả từ To/Cc.

## Review Focus

- OAuth callback xảy ra sau khi đổi Clerk account: từ chối confirm và xóa pending connection.
- Nhiều tab gọi đọc mail đồng thời: token cache không ghi đè phiên của tab khác.
- Graph send timeout sau khi đã nhận request: không tự gửi lại và báo kết quả chưa xác định.
- Trả lời/chuyển tiếp ID thư không thuộc mailbox: Graph `/me` từ chối, không cho chọn sender tùy ý.
- Kết nối Microsoft hết hạn hoặc bị rút quyền: báo cần reconnect, không coi là Inbox trống.

---

### Task 1: Kết nối Microsoft và lưu cache an toàn

**Files:** `apps/api/prisma/schema.prisma`, migration mới, `apps/api/src/config/env.ts`, `apps/api/src/modules/mail/{domain,application,infrastructure,http}/*`, `apps/api/src/composition.ts`, `apps/api/src/app.ts`, `apps/api/tests/mail-oauth.test.mjs`, `apps/api/package.json`.

**Interfaces:** `POST /api/mail/connect`, `GET /api/mail/callback`, `POST /api/mail/account/confirm`, `GET /api/mail/account`, `DELETE /api/mail/account`; trả account DTO hoặc mã reconnect.

- [ ] Thêm test callback sai state/cookie, hết hạn, replay, đổi Clerk session, token cache mã hóa và disconnect; chạy test để thấy fail.
- [ ] Thêm config chỉ yêu cầu Microsoft credential khi `MAIL_ENABLED=true`; schema connection/transaction với migration và key version.
- [ ] Cài MSAL Node, implement OAuth transaction + pending confirm, cache plugin mã hóa AES-GCM và khóa theo connection.
- [ ] Đăng ký route ở composition/app, xử lý lỗi không lộ token; chạy test, API build, architecture check.

### Task 2: Đọc Inbox, Sent và nội dung thư

**Files:** `apps/api/src/modules/mail/{application,infrastructure,http}/*`, `packages/shared/src/contracts/mail.ts`, `packages/shared/src/index.ts`, `apps/api/tests/mail-read.test.mjs`.

**Interfaces:** `GET /api/mail/inbox?cursor=`, `GET /api/mail/sent?cursor=`, `GET /api/mail/messages/:id`; DTO chỉ chứa ID, sender/recipients, subject, time, isRead, text body.

- [ ] Thêm test ownership, Graph paging cursor không thể trỏ host ngoài, HTML body không render, Graph 429/401; chạy test để thấy fail.
- [ ] Implement Graph v1.0 read adapter qua `/me`, `$select`, `Prefer: IdType="ImmutableId"`, opaque cursor có ràng buộc user/connection/folder.
- [ ] Chuẩn hóa DTO/lỗi, `Cache-Control: private, no-store`; chạy test, shared/API build.

### Task 3: Gửi, trả lời và chuyển tiếp

**Files:** `apps/api/src/modules/mail/{application,infrastructure,http}/*`, `packages/shared/src/contracts/mail.ts`, `apps/api/tests/mail-send.test.mjs`.

**Interfaces:** `POST /api/mail/send`, `POST /api/mail/messages/:id/reply`, `/reply-all`, `/forward`; idempotency key theo user/connection và trạng thái `accepted|unknown`.

- [ ] Thêm test validate người nhận/nội dung, double submit, timeout kết quả unknown, 202 Accepted; chạy test để thấy fail.
- [ ] Implement Graph v1.0 send actions bằng `Mail.Send`, rate/size limits và ledger metadata không chứa nội dung thư.
- [ ] Chạy test, shared/API build.

### Task 4: Trang Mail local

**Files:** `apps/web/src/features/mail/**`, `apps/web/src/routes/AppRoutes.tsx`, `apps/web/src/routes/paths.ts`, `apps/web/src/components/workspace/WorkspaceLayout.tsx` nếu cần icon, `apps/web/src/shared/api/http.ts` nếu cần API error transport.

**Interfaces:** Trang `#/mail` chỉ dùng API Yomedia; connect/confirm/disconnect, Inbox/Sent/detail, soạn/gửi/reply/reply-all/forward. Không có mention badge đang hoạt động.

- [ ] Thêm kiểm tra route, account switch/logout xóa state, lỗi và loading có thể truy cập.
- [ ] Implement trang Mail và composer xác nhận người nhận; dùng `credentials: include` cho connect và Clerk bearer cho API nghiệp vụ.
- [ ] Chạy web build và kiểm tra trong browser local với mock API hoặc tenant thật nếu có.

### Task 5: Tích hợp và kiểm tra

**Files:** `README.md`, tài liệu setup local không chứa secret, package lockfile tương ứng.

- [ ] Ghi rõ Entra Web redirect URI local, delegated scopes, điều kiện admin consent và lệnh setup mà không in credential.
- [ ] Chạy `pnpm check:architecture`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.
- [ ] Kiểm thử entry point local qua Clerk và Microsoft tenant; nếu không có credential, báo từng luồng chưa xác minh.
