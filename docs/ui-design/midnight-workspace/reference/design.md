# Thiết kế giao diện

Tài liệu ghi lại các quyết định thiết kế đã thống nhất và giao diện đang triển khai trong `apps/web`.

## 1. Nguyên tắc

- Dark mode mặc định, nền xanh đen, chữ sáng, điểm nhấn xanh và tím.
- Card bo góc, viền mảnh, bóng nhẹ; khoảng cách rõ ràng giữa các nhóm nội dung.
- Giữ nguyên bố cục, kích thước, khoảng cách và bo góc của form đăng nhập khi thay đổi theme. Dark mode chỉ thay đổi màu sắc.
- Trang đăng nhập và workspace có bố cục riêng. Thay đổi dashboard không tự động thay đổi trang đăng nhập.
- Dùng component UI chung để duy trì kiểu dáng nhất quán; logic dữ liệu và xác thực nằm ở trang sử dụng.

## 2. Màu sắc và typography

| Vai trò | Màu |
| --- | --- |
| Nền trang đăng nhập | `#0b1220` |
| Nền workspace | `#0a111d` |
| Nền form Clerk | `#131e31` |
| Nền input Clerk | `#0d1728` |
| Chữ chính Clerk | `#edf2fc` |
| Chữ phụ Clerk | `#a4b3cb` |
| Chữ chính workspace | `#f1f4fc` |
| Chữ phụ workspace | `#a4b4d2` |
| Viền Clerk | `#30415d` |
| Viền workspace | `#233044` |
| Nút chính | `#587cf5` |
| Biểu đồ doanh thu | `#a576ff` |
| Tăng trưởng dashboard | `#4cf4a3` |
| Lỗi | `#ff9b9b` |
| Điểm nhấn mint | `#9ae8d1` |

Font khai báo: `"IBM Plex Sans", system-ui, sans-serif`; hiện dùng font hệ thống nếu IBM Plex Sans chưa được tải. Tiêu đề có letter-spacing âm nhẹ. Icon dùng SVG nét mảnh, avatar thành viên mẫu dùng chữ viết tắt.

## 3. Trang đăng nhập

### Bố cục

- Desktop: hai cột bằng nhau, chiều cao tối thiểu bằng viewport.
- Cột trái: thương hiệu `workspace`, lời chào “Good things start here.”, mô tả ngắn, animation thời tiết và dòng chữ cuối cột.
- Cột phải: lời chào “Welcome back.”, form đăng nhập Clerk, ghi chú bảo mật và dòng chữ cuối trang.
- Khối form rộng tối đa 400px. Vỏ form bo góc 18px; card bên trong padding 28px trên desktop, 24px trên mobile; input và nút chính cao tối thiểu 44px.
- Dùng component `SignIn` của Clerk để giữ các bước đăng nhập và xác thực của SDK. Header mặc định của form được ẩn vì đã có lời chào riêng phía trên.
- URL mặc định `/sign-in`, có thể cấu hình qua `VITE_CLERK_SIGN_IN_URL`.

### Animation thời tiết

- Thay thế hình minh họa card và biểu đồ cũ ở cột trái.
- Mặt trời vàng sáng nhẹ, vòng tia quay chậm, hai lớp mây trôi, giọt mưa mint và nét gió nhẹ.
- Dùng HTML/CSS, không cần ảnh raster hoặc thư viện animation.
- Khối minh họa cao 240px, rộng tối đa 390px; chỉ có vai trò trang trí, dùng `aria-hidden`.
- Tôn trọng `prefers-reduced-motion`: tắt animation và hiển thị cảnh tĩnh.
- Đây là animation trang trí, không lấy dữ liệu thời tiết thực tế.

### Mobile

- Ở chiều rộng tối đa 720px, chuyển thành một cột.
- Giữ phần thương hiệu và lời chào ở trên form; ẩn animation và dòng chữ cuối cột trái để giao diện gọn hơn.
- Giữ nguyên luồng đăng nhập và cấu trúc form.

## 4. Workspace dashboard

### Hướng thiết kế

Tham chiếu ảnh dashboard Nexora do người dùng cung cấp: nền tối, sidebar cố định theo chiều cuộn trên desktop, thanh công cụ phía trên, card gradient tím/xanh và các bảng có viền mảnh. Ảnh tham chiếu được dùng làm định hướng trực quan; hiện chưa được lưu thành asset trong repository.

### Thành phần

| Khu vực | Nội dung |
| --- | --- |
| Sidebar | Logo Nexora, Dashboard, Analytics, Projects, Tasks, Team, Messages, Reports, Integrations, Settings và card giới thiệu |
| Thanh công cụ | Tìm kiếm, liên kết hoạt động gần đây, tài khoản Clerk và nút Sign out |
| Đầu trang | Tiêu đề Dashboard, lời chào theo tài khoản và nhãn Demo data |
| Thống kê | Revenue, Active Users, Conversion Rate, AI Tasks; mỗi card có icon, số liệu, mức tăng và biểu đồ nhỏ |
| Revenue Overview | Biểu đồ SVG theo 12 tháng, đường doanh thu và đường kỳ trước, lựa chọn Monthly / Previous year |
| Recent Activity | Danh sách hoạt động và thời gian mẫu |
| Recent Projects | Bảng Project, Status, Progress, Team, Due Date; bộ lọc trạng thái |
| Team Performance | Thành viên, vai trò, thanh tiến độ, số nhiệm vụ và phần trăm tăng trưởng |
| Cuối trang | Trạng thái Clerk, thông báo dữ liệu mẫu, nút Verify API session và phản hồi kết quả |

### Tương tác hiện có

- Tìm kiếm lọc đồng thời dự án, hoạt động và thành viên; có nút xóa tìm kiếm và thông báo khi không có kết quả.
- Bộ lọc dự án gồm All statuses, In Progress, Review, Completed.
- Menu Tasks dẫn tới bảng dự án và chọn In Progress; Projects khôi phục All statuses.
- Các mục sidebar và View all dẫn tới khu vực tương ứng trong cùng trang; chưa phải các trang chức năng riêng.
- Lựa chọn biểu đồ thay đổi chuỗi số liệu mẫu.
- Tên và email người dùng lấy từ Clerk. Menu tài khoản dùng `UserButton`.
- Sign out dùng Clerk và chuyển về URL đăng nhập đã cấu hình.
- Verify API session gửi token Clerk tới `GET /auth/me`, có trạng thái đang kiểm tra, vô hiệu hóa nút khi chờ và hiển thị kết quả hoặc lỗi.

### Responsive

- Desktop: sidebar 236px; vùng nội dung tối đa 1720px; bốn card thống kê cùng hàng.
- Tối đa 1250px: sidebar 205px, hai khối phía dưới xếp thành một cột.
- Tối đa 980px: thống kê thành hai cột, biểu đồ và hoạt động xếp dọc.
- Tối đa 720px: sidebar thành menu trượt, mở bằng nút menu và đóng bằng backdrop hoặc chọn mục; nội dung thành một cột, thống kê vẫn hai cột.
- Bảng dự án có cuộn ngang trên màn hình nhỏ.

### Dữ liệu

Các thống kê, doanh thu, dự án, hoạt động và thành viên là dữ liệu mẫu phía frontend. Badge Messages cũng là giá trị mẫu. Chưa có API dashboard, thời gian thực hoặc tính năng trả phí. Tài khoản Clerk và thao tác kiểm tra phiên API dùng tích hợp hiện có.

## 5. Component UI dùng chung

Đường dẫn: `apps/web/src/components/ui/`. Mỗi component tự import `ui.css`; CSS có màu mặc định để sử dụng ngoài workspace. Import trực tiếp từ từng file.

| Component | Trách nhiệm và props chính |
| --- | --- |
| `Button` | Props HTML button, `onClick`, `disabled`, `aria-*`, React 19 `ref`; variant `primary`, `secondary`, `ghost`; mặc định `type="button"` |
| `Card` | Container section với children, className và các props section chuẩn |
| `CardHeader` | `title`, `subtitle` tùy chọn, `action` tùy chọn để truyền liên kết hoặc nút |
| `StatCard` | `title`, `value`, `icon`, `change`, `comparison`, `chart`; tone `purple`, `blue`, `cyan` |
| `Table<Row>` | `columns`, `data`, `getRowKey`, `caption`, `emptyMessage`; hỗ trợ render ô tùy chỉnh và cuộn ngang |

Mỗi cột của Table có `key`, `header`, `render(row)` và `className` tùy chọn. Key hàng phải ổn định và duy nhất. Bảng có caption hỗ trợ trình đọc màn hình và header dùng `scope="col"`.

Giữ logic tìm kiếm, lọc, API và Clerk ở workspace. Các component dùng chung chỉ nhận props và render UI. Chi tiết và ví dụ sử dụng: [UI README](apps/web/src/components/ui/README.md).

## 6. Accessibility

- Giữ focus rõ ràng khi dùng bàn phím.
- Nút icon và ô tìm kiếm có nhãn truy cập; nút menu có `aria-expanded`.
- Hình trang trí và icon không mang thông tin được ẩn khỏi trình đọc màn hình.
- Biểu đồ doanh thu có mô tả văn bản; thanh tiến độ có nhãn theo dự án hoặc thành viên.
- Lỗi API dùng `role="alert"`, kết quả API và tìm kiếm dùng `role="status"`.
- Giữ hỗ trợ giảm chuyển động và thông báo trạng thái rỗng.

## 7. Nơi chỉnh sửa và kiểm tra

| File | Phạm vi |
| --- | --- |
| `apps/web/src/App.tsx` | Trang đăng nhập và phân luồng theo trạng thái Clerk |
| `apps/web/src/index.css` | Style toàn cục, đăng nhập và animation thời tiết |
| `apps/web/src/main.tsx` | ClerkProvider và bảng màu Clerk |
| `apps/web/src/Workspace.tsx` | Dashboard, dữ liệu mẫu và logic tương tác |
| `apps/web/src/Workspace.css` | Layout và các style riêng của workspace |
| `apps/web/src/components/ui/` | Các component UI và style dùng chung |

Sau khi thay đổi frontend, chạy `pnpm --filter ./apps/web build`. Lần build sau khi tách component đã thành công. Chưa kiểm tra trực quan trên trình duyệt; build không xác nhận độ giống ảnh tham chiếu hoặc toàn bộ tương tác thực tế.
