# Midnight Workspace

ID: `midnight-workspace` · Version: `1.1.0` · Nguồn: `demo01` · Cập nhật ngày 2026-10-13.

Phong cách dashboard SaaS tối: nền navy, card bo góc có viền mảnh, gradient tím/xanh/cyan, sidebar và trang đăng nhập hai cột. Tên do PluginCore đặt để nhận diện mẫu; tài liệu nguồn mô tả dashboard tham chiếu Nexora. Không có ảnh tham chiếu Nexora trong repo.

## Nội dung đã lưu

- `style.json`: metadata để làm dữ liệu danh mục sau này và SHA-256 của từng file nguồn.
- `reference/design.md`: toàn bộ quyết định thiết kế hiện có trong demo01.
- `reference/apps/web/src/`: bản sao trang đăng nhập, dashboard, CSS, cấu hình appearance Clerk và thư viện UI.
- `reference/apps/web/package.json`: phiên bản dependencies của bản tham chiếu.

Khi chọn mẫu trong CLI, các file giao diện được cài vào ứng dụng React + Vite + Clerk vừa tạo; bản tham chiếu vẫn được lưu trong `docs/ui-design`. Không chứa env, khóa API, node_modules hoặc build output. Cần cấu hình Clerk theo README của project được sinh ra.

## Quyết định thiết kế cần giữ

1. Dark mode mặc định. Đổi theme đăng nhập chỉ thay màu, giữ bố cục, kích thước, khoảng cách và bo góc form.
2. Đăng nhập và dashboard có layout riêng. Chỉnh dashboard không kéo theo thay đổi đăng nhập.
3. Trang đăng nhập: hai cột bằng nhau, phần câu chuyện/thương hiệu bên trái, form rộng tối đa 400px bên phải. Vỏ form bo 18px; input và nút chính tối thiểu 44px. Giữ các bước xác thực của Clerk.
4. Minh họa thời tiết bằng HTML/CSS, cao 240px và rộng tối đa 390px; trang trí, không dùng dữ liệu thời tiết. Tắt animation theo prefers-reduced-motion.
5. Dashboard: sidebar 236px, nội dung tối đa 1720px; toolbar tìm kiếm/tài khoản; bốn thẻ thống kê; biểu đồ doanh thu và hoạt động; bảng dự án và hiệu suất nhóm.
6. Card dùng góc 14px, viền 1px, gradient nhẹ. Card thống kê có tone purple/blue/cyan. Nút UI bo 8px; nút UI chung tối thiểu 36px, khác kích thước nút đăng nhập.
7. Font khai báo IBM Plex Sans, fallback system-ui; font chưa được tải riêng. Icon SVG nét 1.6; avatar mẫu bằng chữ viết tắt.
8. UI nhận props; tìm kiếm, lọc, API và auth ở trang sử dụng. Button, Card/CardHeader, StatCard và Table là các component dùng chung.
9. Giữ focus bàn phím, nhãn cho nút icon/tìm kiếm, caption và scope của bảng, mô tả biểu đồ, thông báo lỗi/status, empty state và reduced motion.

## Token màu

| Vai trò | Giá trị |
| --- | --- |
| Nền đăng nhập | #0b1220 |
| Nền workspace | #0a111d |
| Form Clerk | #131e31 |
| Input Clerk | #0d1728 |
| Chữ workspace / phụ | #f1f4fc / #a4b4d2 |
| Chữ Clerk / phụ | #edf2fc / #a4b3cb |
| Viền workspace / Clerk | #233044 / #30415d |
| Primary | #587cf5 |
| Revenue | #a576ff |
| Growth | #4cf4a3 |
| Mint / lỗi | #9ae8d1 / #ff9b9b |

CSS trong bản source là nguồn chính xác cho gradient, spacing, hover và responsive; bảng này tóm tắt các màu ngữ nghĩa.

## Responsive

- ≤1250px: sidebar 205px; hai khối phía dưới thành một cột.
- ≤980px: thống kê hai cột; biểu đồ và hoạt động xếp dọc.
- ≤720px: đăng nhập một cột, ẩn minh họa; sidebar thành drawer với backdrop; thống kê giữ hai cột; bảng cuộn ngang.
- ≤380px: giảm padding, ẩn một số chi tiết phụ. CSS có thêm điều chỉnh desktop ≥1550px.

## Hành vi và giới hạn

Tìm kiếm lọc dự án, hoạt động và thành viên; lọc dự án theo trạng thái; selector biểu đồ đổi dữ liệu mẫu. Các mục sidebar chủ yếu trỏ tới section trong cùng trang. Thống kê, bảng, hoạt động và badge là dữ liệu demo. Clerk cung cấp tài khoản/sign-out; Verify API session gọi GET /auth/me. Không suy diễn mẫu này thành backend dashboard hoặc các trang nghiệp vụ hoàn chỉnh.

Đã đọc source và tài liệu; chưa chạy kiểm tra trực quan trong trình duyệt. Bản snapshot giữ nguyên source, kể cả các chuỗi ký tự cần rà soát khi tái sử dụng.

## Lựa chọn sau repo create

Sau khi tạo project React + Vite + Clerk trong chế độ tương tác, CLI hiển thị “Choose UI design” gồm “Skip” và “Midnight Workspace — Night dashboard”. Chọn mẫu sẽ chép source UI vào ứng dụng web, lưu bản tham chiếu trong `docs/ui-design/midnight-workspace/` và ghi `mode: applied` trong `selection.json`. Repo config giữ nguyên; managed state ghi ownership của source và tài liệu để hỗ trợ update. Chế độ không tương tác không hỏi bước này. Chọn Exit hoặc gặp lỗi ở bước UI không xóa repo đã tạo.

Source hiện là React + Clerk. CLI chỉ đưa ra lựa chọn này cho project React + Vite + Clerk. `repo upgrade --ui-design midnight-workspace` áp dụng UI vào project tương thích đã tạo; `repo update` làm mới source được quản lý và báo conflict nếu user đã sửa.
