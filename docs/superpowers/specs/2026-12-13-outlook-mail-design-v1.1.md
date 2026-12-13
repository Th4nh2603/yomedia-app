# Outlook Mail trong Yomedia — Design V1.1

- Ngày cập nhật: 13/12/2026
- Repository: [Th4nh2603/yomedia-app](https://github.com/Th4nh2603/yomedia-app), nhánh `main`.
- Trạng thái: code Mail local giai đoạn đầu đã triển khai; migration và kiểm thử với tenant Microsoft thực tế chưa thực hiện.
- Quyết định V1.1: thay thế phương án Graph trực tiếp từ trình duyệt của V1.0 bằng Microsoft Graph qua Backend Yomedia (Backend for Frontend — BFF). Phạm vi nghiệp vụ giai đoạn đầu không mở rộng.

## Quyết định triển khai local đầu tiên (13/12/2026)

- Chạy cả frontend và backend trên máy local; frontend `http://localhost:5173`, API `http://localhost:3001`. Dùng cùng hostname `localhost` ở cả hai phía. Đăng ký Entra Web redirect URI `http://localhost:3001/api/mail/callback`. Đây là môi trường sử dụng trên chính máy chạy API, chưa phải phát hành cho người dùng từ xa.
- Bản đầu triển khai kết nối, Inbox, Sent, đọc chi tiết, gửi mới, Reply, Reply All, Forward. `MAIL_MENTION_ENABLED=false`; module mention và AI để giai đoạn sau. Không ghi nhận tính năng @mention đã hoàn thành khi chỉ có đọc/gửi mail.
- Giải pháp ràng buộc OAuth callback: `POST /api/mail/connect` dùng Clerk bearer và `credentials: include`; API chỉ chấp nhận origin web local đã cấu hình, đặt cookie ngẫu nhiên `HttpOnly; SameSite=Lax; Path=/api/mail` (chỉ dùng `Secure` khi chạy HTTPS). Backend lưu hash cookie/state, PKCE và Clerk user/session ID trong transaction ngắn hạn dùng một lần. Callback GET từ Microsoft yêu cầu cookie + state khớp, kiểm tra tenant, rồi chỉ lưu kết nối ở trạng thái pending. Sau redirect cố định về `#/mail`, frontend gọi `POST /api/mail/account/confirm` bằng Clerk bearer; backend so user và session ID với transaction mới kích hoạt kết nối. Sai hoặc hết hạn thì hủy pending token/cache và giao dịch. Không đưa access token hay authorization code về frontend.
- Trước khi dùng ở môi trường khác local, cần thiết kế lại host, HTTPS, cookie/CORS và quy trình triển khai backend; không trỏ frontend trên SFTP về `localhost` của máy người dùng.

## 1. Mục tiêu

Người dùng đã đăng nhập Yomedia bằng Clerk có thể kết nối tài khoản Microsoft 365 công ty của chính mình, xem thư trong trang Mail, nhận biết thư mới có @mention mình khi mở lại trang Mail, và soạn/gửi, trả lời, trả lời tất cả, chuyển tiếp thư. Backend chịu trách nhiệm xác thực kết nối Microsoft, xử lý nghiệp vụ, quản lý token và giao tiếp Microsoft Graph. AI phân tích mail thuộc giai đoạn sau.

## 2. Phạm vi giai đoạn đầu

- Trang `Mail` trong workspace hiện tại: trạng thái chưa kết nối, kết nối/ngắt kết nối/đổi tài khoản Microsoft, Inbox, Sent, nội dung một thư và biểu mẫu soạn thư.
- Inbox và Sent có phân trang, người gửi hoặc người nhận, tiêu đề, thời gian và trạng thái chưa đọc khi thích hợp. Chỉ hiển thị trạng thái đọc từ Outlook, không tự thay đổi trạng thái đọc.
- Inbox có dấu @mention nếu tính năng được bật và Graph Beta khả dụng. Thư mention được làm nổi bật trong Yomedia. Khi mở trang Mail và định kỳ khi trang đang mở, kiểm tra và thông báo trong app về thư mention mới kể từ mốc đã kiểm tra; lần kết nối đầu tạo mốc, không báo hàng loạt thư cũ.
- Soạn/gửi thư mới, Reply, Reply All, Forward từ thư đang xem. Hiển thị đang gửi, lỗi và kết quả Graph chấp nhận. Mỗi thao tác gửi phải được người dùng xác nhận.
- Không có AI, thông báo khi đóng tab, background worker đồng bộ hộp thư, thay đổi category/màu, đánh dấu đã đọc, xóa thư, hộp thư dùng chung, quản lý thư nháp hoặc tệp đính kèm trong bản đầu.
- Thông báo giai đoạn đầu chỉ hoạt động tại trang Mail; thông báo trên mọi trang workspace là phạm vi mở rộng cần duyệt riêng.

## 3. Quyết định kiến trúc

### 3.1. Phương án đã chọn: Microsoft Graph qua Backend

Microsoft Entra Web Application (single tenant), OAuth Authorization Code Flow + PKCE, confidential client sử dụng `@azure/msal-node`. Backend giữ credential, token cache và thực hiện mọi thao tác Graph với delegated permissions của tài khoản đã kết nối.

```mermaid
flowchart TD
    U[Người dùng] --> W[React / Vite - Mail UI]
    W -->|Clerk Bearer token / HTTPS| H[Express - Mail HTTP API]
    H --> A[Mail Application Services]
    A --> D[Domain contracts / ports]
    H -->|OAuth redirect / callback| E[Microsoft Entra ID]
    A -->|Injected adapter| G[MSAL Node / Graph Adapter]
    A -->|Injected repository| P[PostgreSQL / Prisma]
    G -->|Delegated access token| M[Microsoft Graph]
    M --> O[Microsoft 365 / Outlook]
```

Trình duyệt vẫn điều hướng tới trang đăng nhập/consent của Microsoft trong luồng OAuth, nhưng không nhận Microsoft access token hoặc refresh token, không sử dụng MSAL Browser và không gọi Graph API trực tiếp. Clerk vẫn là cơ chế đăng nhập Yomedia, không thay thế bằng Microsoft.

### 3.2. Phương án không sử dụng

Graph trực tiếp từ trình duyệt (SPA + MSAL Browser) là mô hình OAuth hợp lệ, nhưng không được chọn cho Yomedia Mail V1.1 vì yêu cầu tập trung nghiệp vụ, quyền truy cập, nhật ký và tích hợp AI sau này. Không duy trì song song hai cơ chế kết nối.

### 3.3. Ranh giới trách nhiệm

| Frontend (`apps/web`) | Backend (`apps/api`) |
| --- | --- |
| Hiển thị, thao tác người dùng, state giao diện | Xác thực Clerk, kiểm tra quyền sở hữu kết nối |
| Khởi tạo kết nối và điều hướng OAuth | Tạo OAuth transaction, callback, đổi code lấy token |
| Gọi API Yomedia, điều phối refresh UI | MSAL token cache, silent acquisition, reconnect |
| Mail list/detail/composer, hiển thị notification | Graph adapter, validation, paging, mention detection |
| Xác nhận gửi, hiển thị kết quả | Gửi thư, chống gửi trùng, audit, xử lý lỗi |

Không gửi nội dung email sang dịch vụ AI hoặc lưu bản sao mailbox trong database giai đoạn đầu. Backend xử lý nội dung thư trong phạm vi request cần thiết.

## 4. Cách hoạt động

### 4.1. Kết nối Microsoft 365

1. Người dùng đăng nhập Yomedia qua Clerk và mở `#/mail` (HashRouter hiện tại).
2. Frontend gọi `POST /api/mail/connect` với Clerk bearer token. Backend xác thực phiên, tạo transaction ngắn hạn, dùng một lần: `state` ngẫu nhiên, PKCE verifier/challenge S256, nonce khi dùng ID token, Clerk user ID, session ID, thời điểm hết hạn, đích điều hướng cố định. Không đặt thông tin nhạy cảm trong `state` hoặc URL.
3. Backend trả authorization URL; trình duyệt điều hướng tới Microsoft Entra tenant công ty. Dùng account picker khi kết nối/đổi tài khoản.
4. Microsoft trả authorization code tới `GET /api/mail/callback` của Backend. Redirect URI phải là URL HTTPS thực của API, khớp chính xác cấu hình Entra, không chứa `#/mail`. Callback không giả định có Clerk Authorization header: xác minh transaction và liên kết với trình duyệt/phiên khởi tạo bằng cơ chế cookie HttpOnly, Secure, SameSite phù hợp (Lax cho callback GET cấp cao nhất); kiểm tra phiên Clerk gốc còn hợp lệ phía server. Từ chối state sai, hết hạn, đã dùng, thiếu binding, phiên không hợp lệ hoặc callback bị replay.
5. Backend dùng MSAL Node đổi code bằng PKCE và confidential credential, xác minh tenant, danh tính tài khoản từ SDK/token claims đã xác thực; không lấy user ID từ dữ liệu do frontend tự khai. Lưu kết nối ở trạng thái chờ xác nhận hoặc ràng buộc an toàn với đúng Clerk user/session; chỉ kích hoạt sau khi xác nhận đúng tài khoản đang đăng nhập. Không tự chuyển kết nối sang Clerk user khác. Xóa transaction khi hoàn tất hoặc hết hạn.
6. Backend chuyển hướng về URL frontend cố định `BASE_URL + #/mail`, không kèm code/token; frontend gọi `GET /api/mail/account` để xác nhận trạng thái. Bổ sung `/mail` vào allowlist redirect sau Clerk sign-in.
7. Mỗi API nghiệp vụ xác thực Clerk, lấy kết nối của chính user đó và dùng `acquireTokenSilent` với đúng MSAL account/scopes. Nếu cần tương tác lại, trả trạng thái reconnect; không tự đổi sang account khác.

Một Clerk user có tối đa một kết nối Microsoft hoạt động trong giai đoạn đầu. Không tự liên kết tài khoản chỉ vì trùng email; việc ràng buộc tài khoản công ty theo danh tính Clerk phải tuân theo chính sách IT. Khi đổi account, xác nhận tài khoản mới và chỉ thay thế kết nối cũ sau khi thành công; loại bỏ token cache/checkpoint không còn dùng. Clerk sign-out xóa ngay dữ liệu Mail trong browser và hủy request đang chạy; kết nối lưu ở server có thể được dùng lại khi chính Clerk user đăng nhập. Disconnect xóa kết nối và token cache cục bộ, không tuyên bố đã thu hồi consent hay đăng xuất toàn bộ Microsoft. Admin Yomedia không mặc nhiên có quyền đọc mailbox của user khác.

### 4.2. Quyền Microsoft Graph

- Single-tenant Entra Web Application, delegated `Mail.Read` và `Mail.Send`.
- Dùng OIDC scopes và `offline_access` theo yêu cầu thực tế của flow/MSAL để xác thực account và duy trì phiên delegated; không mở rộng quyền mailbox.
- Không dùng application permissions, client credentials flow để đọc mail, `Mail.ReadWrite`, quyền shared mailbox hoặc quyền truy cập mail toàn tenant.
- Tài khoản công ty tự consent nếu tenant cho phép; nếu bị chặn cần IT/admin phê duyệt. Không vượt qua Conditional Access, MFA hoặc tenant policy.

### 4.3. Đọc và gửi email

| Nghiệp vụ | Microsoft Graph v1.0 |
| --- | --- |
| Inbox | `GET /me/mailFolders/inbox/messages` |
| Sent | `GET /me/mailFolders/sentitems/messages` |
| Chi tiết | `GET /me/messages/{id}` |
| Gửi mới | `POST /me/sendMail` |
| Reply | `POST /me/messages/{id}/reply` |
| Reply All | `POST /me/messages/{id}/replyAll` |
| Forward | `POST /me/messages/{id}/forward` |

- Backend giới hạn trường dữ liệu bằng `$select`, sử dụng phân trang `@odata.nextLink`; frontend chỉ nhận opaque cursor đã được backend kiểm soát và ràng buộc với user/kết nối/folder. Không nhận Graph URL tùy ý từ client; adapter chỉ gọi HTTPS Graph host/path được cho phép.
- Dùng `Prefer: IdType="ImmutableId"` nhất quán cho message ID khi endpoint hỗ trợ. Không suy luận quyền sở hữu từ ID; luôn gọi `/me` bằng token của chủ kết nối.
- V1.1 ưu tiên body plain text (`Prefer: outlook.body-content-type="text"` khi được hỗ trợ), hiển thị dưới dạng text, không render HTML thô. Composer plain text. Nếu cần HTML sau này, phải sanitize và cách ly bằng sandbox, chặn ảnh từ xa mặc định; không mở rộng scope hiện tại.
- Backend kiểm tra payload, độ dài, người nhận, content type, giới hạn request và rate limit theo user. Reply/Reply All/Forward giữ nguyên ngữ nghĩa Graph; hiển thị người nhận dự kiến và yêu cầu xác nhận trước khi gửi. Không cho client chỉ định mailbox khác hoặc sender tùy ý.
- Graph `202 Accepted` chỉ nghĩa là yêu cầu được chấp nhận, chưa xác nhận thư đến người nhận. UI dùng thông báo đúng nghĩa.
- Mỗi lần gửi có request ID/idempotency key theo user và kết nối. Backend lưu trạng thái tối thiểu, chống submit đồng thời/cùng key; không lưu nội dung thư. Nếu timeout hoặc kết quả không xác định sau khi gửi Graph, trả trạng thái `unknown`, yêu cầu kiểm tra Sent trước khi người dùng quyết định gửi lại. Không tự retry thao tác gửi khi có nguy cơ gửi trùng; không cam kết exactly-once ở Graph.

### 4.4. Nhận diện @mention và thông báo

- Tách `MentionService` và Graph Beta adapter khỏi API mail v1.0; dùng `mentionsPreview/isMentioned` của Graph Beta. Kiểm thử query thực tế trong Inbox tenant công ty (ví dụ Microsoft công bố filter `MentionsPreview/IsMentioned eq true` trên list messages). Không suy đoán từ To/Cc, tên hoặc text body.
- Feature flag server `MAIL_MENTION_ENABLED=false` mặc định. Chỉ bật sau kiểm thử tenant và phê duyệt rủi ro production; Graph Beta không được Microsoft hỗ trợ cho production. Nếu không khả dụng, trả `unavailable`/`unknown`, không đánh đồng với không có mention; đọc/gửi Mail vẫn hoạt động.
- Frontend gọi API check ngay khi vào Mail, sau đó định kỳ (đề xuất 60 giây, cấu hình được), và khi tab đang mở trở lại foreground. Dừng khi rời Mail, tab ẩn hoặc Clerk logout; không chạy background job lúc đóng tab. Backend chịu trách nhiệm truy vấn, so sánh mốc và phân loại mention.
- Lưu checkpoint server theo Clerk user ID + tenant ID + Microsoft account ID, không dùng chung giữa các account. Lần đầu quét tới mốc xác định và không báo thư cũ. Các lần sau đọc đủ trang trong khoảng kiểm tra; dùng thời điểm nhận và Immutable ID, khoảng chồng lấn để hạn chế bỏ sót dữ liệu đến trễ, cùng ledger ID chống trùng. Không chỉ lấy trang Inbox đầu tiên hoặc dùng mốc thời gian đơn lẻ.
- Dùng khóa/transaction theo connection để ngăn nhiều request polling cập nhật mốc chồng chéo. Chỉ cập nhật checkpoint sau khi truy vấn đủ và lưu các notification mới thành công. Khi lỗi/mất mạng/token hết hạn hoặc phân trang chưa hoàn tất, giữ mốc cũ để retry; tôn trọng `Retry-After` khi Graph trả 429 và backoff có giới hạn.
- Backend lưu notification metadata tối thiểu (message ID, receivedAt, trạng thái pending/acknowledged), unique theo connection/message. API trả thông báo chưa xác nhận; frontend chống trùng trong phiên và gửi ACK sau khi hiển thị. Nếu response/ACK bị mất, có thể giao lại; không cam kết exactly-once tuyệt đối qua mạng. Kiểm thử nhiều tab, mất kết nối, nhiều trang và thư cùng timestamp. Không lưu subject/body trong ledger. Chính sách retention phải được phê duyệt trước production.

## 5. API Yomedia

Tất cả endpoint nghiệp vụ yêu cầu Clerk bearer token và kiểm tra ownership. OAuth callback sử dụng transaction binding riêng như mục 4.1. JSON response chỉ chứa DTO cần thiết, không trả Microsoft token. GET đọc dữ liệu không cập nhật trạng thái; thao tác thay đổi trạng thái dùng POST/DELETE.

| Method | Endpoint | Trách nhiệm |
| --- | --- | --- |
| POST | `/api/mail/connect` | Tạo OAuth transaction, trả authorization URL |
| GET | `/api/mail/callback` | Kiểm tra callback, exchange code, redirect an toàn |
| GET | `/api/mail/account` | Trạng thái/tài khoản đã kết nối |
| POST | `/api/mail/account/confirm` | Xác nhận kết nối chờ nếu áp dụng bước xác nhận |
| DELETE | `/api/mail/account` | Ngắt kết nối của user hiện tại |
| GET | `/api/mail/inbox` | Danh sách Inbox theo cursor |
| GET | `/api/mail/sent` | Danh sách Sent theo cursor |
| GET | `/api/mail/messages/:id` | Chi tiết thư |
| GET | `/api/mail/mentions` | Trạng thái và danh sách notification pending |
| POST | `/api/mail/mentions/check` | Kiểm tra mention và cập nhật checkpoint |
| POST | `/api/mail/mentions/ack` | Xác nhận notification đã hiển thị |
| POST | `/api/mail/send` | Gửi thư mới |
| POST | `/api/mail/messages/:id/reply` | Trả lời |
| POST | `/api/mail/messages/:id/reply-all` | Trả lời tất cả |
| POST | `/api/mail/messages/:id/forward` | Chuyển tiếp |

Chuẩn hóa mã lỗi: chưa xác thực (401), không có quyền (403), chưa kết nối/cần reconnect (mã nghiệp vụ riêng), dữ liệu không hợp lệ (400), thư không tồn tại (404), giới hạn tốc độ (429), Graph lỗi/tạm thời không khả dụng (502/503). Không trả raw Graph error chứa dữ liệu nhạy cảm. Response Mail dùng `Cache-Control: private, no-store`.

## 6. Kiến trúc thư mục và tiêu chuẩn PluginCore

Cấu trúc đề xuất theo `ARCHITECTURE.md` hiện tại; tên file có thể điều chỉnh khi triển khai, không tạo layer rỗng hoặc framework CRUD tổng quát.

```text
apps/web/src/
  features/mail/
    api/mailApi.ts
    model/useMail.ts
    model/useMailAccount.ts
    model/useMentionPolling.ts
    ui/MailWorkspace.tsx
    ui/MailConnect.tsx
    ui/MailList.tsx
    ui/MailDetail.tsx
    ui/MailComposer.tsx
    ui/MentionBadge.tsx
    index.ts
  routes/AppRoutes.tsx
  components/ui/                 # reuse
  components/workspace/          # reuse
apps/api/src/
  modules/mail/
    domain/                      # Types, ports, rules, errors
    application/                 # Connect, read, send, mention services
    infrastructure/              # MSAL, Graph, Prisma, encryption adapters
    http/                        # Routes, validation, error mapping
    index.ts                     # Public domain/application contracts
  composition.ts                 # Dependency injection
  app.ts                         # Register Mail HTTP routes
  config/env.ts                  # Runtime configuration
apps/api/prisma/
  schema.prisma
  migrations/                    # Versioned migrations
packages/shared/src/
  contracts/mail.ts              # API DTOs and validation; no token/ORM types
  index.ts
```

- Frontend UI -> model -> feature API -> shared HTTP transport; không import backend source, không gọi Graph/MSAL trực tiếp.
- Backend HTTP -> application -> domain ports; infrastructure implement ports và được inject tại composition root. Application không import HTTP, ORM hay Graph adapter cụ thể.
- Tái sử dụng `Button`, `Card`, `Table` khi phù hợp, `Alert`, `LoadingScreen`, `NotificationPopup`, `WorkspaceLayout` và style hiện có. Nếu cần component mới, báo cáo lý do component cũ không phù hợp. Cập nhật menu Mail ở mọi layout/navigation đang hoạt động, tránh menu không đồng nhất giữa Upload và các trang workspace.
- Không sửa PluginCore engine hoặc cấu hình capability toàn hệ thống chỉ để triển khai nghiệp vụ riêng của Yomedia App. Không thay đổi luồng Upload, Activity, Ad Demo, Admin, Clerk hoặc SFTP hiện có ngoài tích hợp cần thiết.

## 7. Database và bảo mật

### 7.1. Dữ liệu lưu trữ tối thiểu (schema logic đề xuất)

| Entity | Dữ liệu cần thiết |
| --- | --- |
| `MailConnection` | Clerk user ID (unique cho kết nối hiện tại), tenant ID, MSAL home account ID, account label tối thiểu, connection status, timestamp, encrypted token cache, key version |
| `MailOAuthTransaction` | Hash state, browser/session binding, Clerk user/session ID, PKCE verifier được bảo vệ, nonce khi cần, expiry, trạng thái dùng một lần |
| `MailMentionCheckpoint` | Connection ID, scan watermark, trạng thái khởi tạo |
| `MailMentionNotification` | Connection ID, Immutable message ID, receivedAt, pending/acknowledged; unique connection + message ID |
| `MailSendRequest` | Connection/user ID, idempotency key, action, payload fingerprint bảo vệ nếu cần, accepted/failed/unknown, timestamps |

Đây là thiết kế logic, không phải schema đã tồn tại. Dùng Prisma migration có version; index theo ownership, TTL/cleanup cho transaction hết hạn và retention cho notification/send metadata. Không lưu inbox/sent, body, subject, attachment hoặc raw Graph payload lâu dài. Audit tối thiểu: Clerk user ID, action, thời điểm, kết quả và correlation ID; không lưu người nhận/nội dung/token trừ khi có yêu cầu được phê duyệt riêng.

### 7.2. Bảo mật bắt buộc

- MSAL Node cache được serialize và mã hóa AES-256-GCM với nonce ngẫu nhiên, authentication tag, key version, binding với connection. Khóa mã hóa lưu ngoài database trong secret store/runtime secret; tách khỏi khóa mã hóa upload hiện có. Thiết kế rotation, backup và recovery. Dùng MSAL cache plugin, partition theo kết nối, khóa/transaction hoặc optimistic concurrency để tránh ghi đè cache khi refresh đồng thời; không dùng cache chung không phân vùng giữa user.
- Client secret hoặc certificate private key chỉ ở Backend. Không dùng biến `VITE_*`, không commit `.env`, không ghi secret/token/authorization code vào log, telemetry hay query URL trả về frontend. Redact query callback tại reverse proxy và application logger.
- Xác thực Clerk ở mọi API nghiệp vụ; role Admin Yomedia không thay thế ownership. Từ chối tenant khác; xử lý disconnect/reconnect/account switch an toàn, hủy kết quả request cũ khi connection/session đổi. Kiểm tra phiên gốc tại callback; không tin Clerk user ID do browser gửi.
- OAuth transaction ngắn hạn, dùng một lần, state + PKCE + browser/session binding; chống CSRF, replay và open redirect. Redirect về frontend origin/base path được cấu hình, không chấp nhận URL tùy ý.
- HTTPS production, CORS allowlist origin frontend thực tế, giới hạn body, timeout, rate limit; chỉ dùng cookie khi cần và bảo vệ CSRF cho thao tác dùng cookie. Không đưa email/token vào localStorage, sessionStorage, cache service worker, URL hoặc analytics.
- Render plain text an toàn; giữ nguyên iframe `sandbox="allow-scripts"` không có `allow-same-origin` của preview quảng cáo hiện có. Kiểm tra XSS, CSP phù hợp và không nới lỏng sandbox để tích hợp Mail.
- Cần IT công ty duyệt việc Backend Yomedia xử lý dữ liệu email và lưu token cache, vị trí hosting, quyền truy cập vận hành, retention, xử lý sự cố và rotation trước production. Không giả định việc user consent đồng nghĩa công ty đã cho phép xử lý dữ liệu.

## 8. Giao diện và khả năng sử dụng

```text
Mail  [Inbox] [Sent]                         [Soạn thư]
Microsoft: account@company   [Đổi] [Ngắt kết nối]
-------------------------------------------------------
● @  Người gửi  Tiêu đề thư mention          10:05
○    Người gửi  Tiêu đề thư khác              09:40
-------------------------------------------------------
Nội dung thư đang chọn
[Trả lời] [Trả lời tất cả] [Chuyển tiếp]
```

Nhãn `@mention` có văn bản cho trình đọc màn hình, không chỉ màu. Có trạng thái tải, rỗng, chưa kết nối, lỗi quyền, hết phiên, reconnect, mention không khả dụng, lỗi gửi, đang gửi, accepted và unknown. Giao diện đáp ứng màn hình hẹp; khi chuyển tài khoản hoặc đăng xuất phải xóa nội dung cũ ngay. Không lưu thư nháp lâu dài; không tự gửi khi chưa xác nhận.

## 9. Cấu hình và điều kiện triển khai

### Backend — `apps/api/.env.example`

```dotenv
MAIL_ENABLED=false
MAIL_MENTION_ENABLED=false
MICROSOFT_TENANT_ID=
MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
MICROSOFT_REDIRECT_URI=
MAIL_FRONTEND_RETURN_URL=
MAIL_TOKEN_ENCRYPTION_KEY_HEX=
MAIL_TOKEN_ENCRYPTION_KEY_VERSION=1
```

Tên biến là đề xuất; dùng certificate thay secret nếu chính sách IT yêu cầu. Validate cấu hình khi Mail bật; khi tắt, không yêu cầu Microsoft credential và không làm lỗi khởi động API hiện có. Khóa token 32 byte ngẫu nhiên, không dùng giá trị mẫu ở production.

### Frontend — `apps/web/.env.example`

```dotenv
VITE_MAIL_ENABLED=false
VITE_MAIL_POLL_INTERVAL_MS=60000
```

Frontend giữ `VITE_API_ORIGIN` hiện có. Không cần Microsoft tenant/client ID/secret/token ở frontend. Backend feature flag là nguồn kiểm soát thực sự; frontend flag chỉ điều khiển giao diện.

### Hạ tầng và CI/CD

- Thêm `@azure/msal-node` vào `apps/api`, không thêm MSAL Browser. Dùng HTTP adapter gọi Graph hoặc SDK server phù hợp; cập nhật lockfile và dependency theo repo.
- Entra redirect URI đăng ký loại Web, ví dụ `https://api.example.com/api/mail/callback` (chỉ là ví dụ, thay bằng URL API thực). URL frontend `#/mail` dùng sau callback, không đăng ký làm OAuth redirect URI.
- Workflow `.github/workflows/deploy-sftp.yml` hiện chỉ build/deploy frontend tĩnh. Giữ SFTP cho frontend; cần quy trình deploy Backend riêng phù hợp hosting thực tế, TLS, CORS/reverse proxy, secret runtime và PostgreSQL migration. Không đưa Express, token hoặc secret lên static SFTP web root.
- Trước khi bật Mail: triển khai API có Mail, chạy `pnpm db:migrate` theo quy trình backup/migration đã duyệt, kiểm tra callback thực tế, sau đó deploy frontend với API origin/feature flag đúng. Tắt flag để rollback chức năng nếu cần; không xóa database/migration tùy tiện.
- Bổ sung CI chạy architecture check, lint, typecheck, backend/shared/frontend tests và build; không coi việc deploy frontend thành công là xác nhận backend hoặc OAuth đã hoạt động.

## 10. Kiểm tra hoàn thành (Acceptance Criteria)

- [ ] `pnpm check:architecture`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` thành công; bổ sung test Mail vào scripts hiện có, không bỏ qua lỗi.
- [ ] Unit/integration test với fake Graph/MSAL/repository cho read/send/mention, ownership, token cache, OAuth state, PKCE, transaction expiry/replay, retry và paging.
- [ ] Clerk sign-in và truy cập trực tiếp `#/mail` hoạt động; logout/đổi Clerk account không rò dữ liệu, kể cả request đang chạy.
- [ ] Kết nối Microsoft tenant thật với redirect URI production, thử consent/MFA theo chính sách công ty; từ chối tenant sai, state sai, callback replay và phiên không hợp lệ.
- [ ] Kết nối, reconnect, disconnect, đổi Microsoft account; tài khoản khác và Admin Yomedia không thể truy cập mailbox người dùng.
- [ ] Inbox, Sent và detail có phân trang; hiển thị read/unread nhưng không thay đổi mailbox. HTML độc hại không thực thi, ảnh tracking không tự tải.
- [ ] Gửi mới, Reply, Reply All, Forward qua Graph v1.0; chỉ gửi sau xác nhận, không gửi trùng khi double click, timeout không tự gửi lại; 202 được hiển thị đúng nghĩa.
- [ ] Mention feature flag mặc định tắt. Khi được duyệt bật, test @mention thật và thư chỉ To/Cc; nhiều trang, cùng timestamp, nhiều tab, mở lại Mail, mất mạng và 429; không báo hàng loạt lần đầu; không advance checkpoint khi lỗi; ACK retry không làm mất notification.
- [ ] Graph Beta lỗi hoặc bị tắt không làm hỏng Inbox/Sent/Send. Không gắn nhãn sai và có trạng thái không khả dụng.
- [ ] Không có Microsoft token, secret, nội dung email trong browser persistent storage, log, analytics, audit payload hoặc database ngoài metadata cần thiết.
- [ ] Regression: Upload, Activity, Admin Reports, Ad Demo, Clerk và SFTP deployment vẫn hoạt động; reuse UI components đúng quy định.
- [ ] Backend production, database migration, encryption key/rotation, reverse proxy, tenant consent và chính sách IT được xác minh trước khi bật Mail.

Các test cần tenant Microsoft thật, quyền Entra và môi trường production phải báo rõ `chưa kiểm chứng` nếu thiếu điều kiện; không đánh dấu pass dựa trên mock test hoặc build thành công.

## 11. Thứ tự triển khai đề xuất

| Phase | Nội dung |
| --- | --- |
| 01 | Entra confidential client, Backend OAuth, schema/migration, token cache bảo mật, account connection |
| 02 | Graph v1.0 adapter, API Inbox/Sent/detail, Mail UI và routing |
| 03 | Send/Reply/Reply All/Forward, validation, idempotency, audit |
| 04 | Mention Beta adapter độc lập, checkpoint/notification, feature flag, test tenant |
| 05 | Security review, regression, backend deployment, migration, frontend SFTP deployment, nghiệm thu |
| Sau V1 | AI Mail Analysis, background sync hoặc chức năng khác sau khi duyệt thiết kế riêng |

Bảo mật và test được thực hiện trong từng phase; Phase 05 là bước tổng hợp nghiệm thu, không phải thời điểm mới bắt đầu bảo mật.

## 12. Giai đoạn sau: AI phân tích mail

Tạo tác vụ riêng cho AI trên backend. Trước khi triển khai cần chọn model/nhà cung cấp, mục đích phân tích, dữ liệu mail được phép chuyển tới dịch vụ AI, giới hạn dữ liệu, lưu trữ, quyền duyệt công ty và phòng chống prompt injection từ email. Không tự động thực thi chỉ dẫn trong mail hoặc gửi thư thay người dùng. Không đưa AI, worker đồng bộ nền hoặc quyền Graph bổ sung vào phạm vi giai đoạn đầu. Backend boundary hiện tại hỗ trợ mở rộng sau khi chính sách dữ liệu được duyệt.

## 13. Tài liệu tham chiếu và điều kiện chưa xác minh

- [Microsoft — Confidential client applications in MSAL Node](https://learn.microsoft.com/en-us/entra/msal/javascript/node/initialize-confidential-client-application)
- [Microsoft — Token caching in MSAL Node](https://learn.microsoft.com/en-us/entra/msal/javascript/node/caching)
- [Microsoft — OAuth redirect URI configuration](https://learn.microsoft.com/entra/identity-platform/how-to-add-redirect-uri)
- [Microsoft — Graph Beta list messages / mention filter](https://learn.microsoft.com/graph/api/user-list-messages?view=graph-rest-beta)
- [Microsoft — Graph v1.0 replyAll / Mail.Send](https://learn.microsoft.com/en-us/graph/api/message-replyall)
- [Yomedia — Architecture](https://github.com/Th4nh2603/yomedia-app/blob/main/ARCHITECTURE.md)
- [Yomedia — Frontend SFTP workflow](https://github.com/Th4nh2603/yomedia-app/blob/main/.github/workflows/deploy-sftp.yml)

V1.1 thay đổi quyết định kiến trúc và bổ sung đặc tả kỹ thuật, chưa phải báo cáo triển khai. Các giá trị polling 60 giây, plain-text composer/body, một kết nối hoạt động cho mỗi Clerk user, tên API/entity/config và thứ tự phase là mặc định thiết kế đề xuất, có thể điều chỉnh qua review. Tenant/client ID, credential, hostname Backend, callback URL, retention cụ thể, chính sách IT, khả năng Graph Beta và cơ chế deploy Backend thực tế chưa được xác minh. Không commit hoặc thay đổi source code trong lần cập nhật tài liệu này.
