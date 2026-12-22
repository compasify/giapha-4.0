# Changelog

Tất cả các thay đổi đáng chú ý của **Gia Phả 365 (`compasify/giapha-4.0`)** được ghi lại tại đây.

---

## [0.2.0] — 2026-12-21

Bản cập nhật lớn so với `v0.1.2` (`b146b23`), đồng bộ gói tính năng **Standalone / Offline** đầy đủ từ [Lịch Âm 365 (`licham365.com/gia-pha`)](https://licham365.com/gia-pha): **187 file thay đổi** (`+35.056 / -1.603` dòng), **8 màn hình ứng dụng mới**, **7 bảng SQLite mới**, **123/123 bài test Vitest**.

### ✨ Tính năng mới

#### 1. Cây gia phả & Trực quan hóa
- **8 chế độ hiển thị cây**: `list` (danh sách theo đời), `standard`, `compact`, `couple` (cặp vợ chồng), `heritage` (di sản), `mindmap`, `bubble` (D3 force-directed) và **`fan` (Fan Chart 5 đời đồng tâm bằng D3)**.
- **6 nền di sản & tùy biến giao diện cây**: Hoàng Kim, Sơn Son, Bạch Ngọc, Giấy Dó, Ngọc Bích, Hiện đại; kèm 5 kiểu thẻ, bo góc, nét nối (vuông góc / cong / thẳng), độ dày/màu đường nối và khoảng cách X/Y lưu vào `lineage.settings.tree_appearance`.
- **Data Health Audit (0–100) & Tính lại đời BFS 1-click**: phát hiện vòng lặp quan hệ, ngày sinh/mất/tuổi bất thường, ứng viên trùng lặp, nút cô lập, thiếu/lệch đời.

#### 2. In ấn Tranh Phả Đồ & Sách Gia Phả
- **Tranh Phả Đồ Poster Composer**: 6 mẫu khung di sản, khổ **A4–A0 & 60×90cm** (đứng/ngang, 150/300 DPI), tùy chỉnh câu đối hai bên & cuốn thư vòm, xem trước trực tiếp, xuất **PDF / PNG / SVG** và in trực tiếp.
- **Sách Gia Phả (`/book`)**: khổ **A4 / A5**, 3 mẫu bìa (**Hoàng Kim**, **Sơn Son**, **Giấy Dó**), lời tựa, mục lục tự động, chương theo từng đời kèm ảnh/monogram, phụ lục **Ngày Giỗ**, xuất **PDF** hoặc **TXT**.

#### 3. Lịch Âm Việt Nam Offline, Lịch Giỗ Thông Minh & Cầu Đương
- **Bộ chuyển đổi Âm ↔ Dương Việt Nam (GMT+7) & Can Chi thuần TypeScript**: hoạt động hoàn toàn offline, không phụ thuộc server ngoài.
- **Lịch Giỗ Thông Minh (`/events`)**: tự quy đổi ngày giỗ từ ngày mất âm lịch sang ngày dương hằng năm (Chính Kỵ & Tiên Thường T-1, xử lý tháng nhuận & ngày 30→29), đếm ngược và xuất **`.ics` 3 năm** chuẩn RFC 5545 kèm nhắc **T-7 & T-1**.
- **Lịch Cầu Đương 5 năm**: lập lịch luân phiên đăng cai giỗ họ theo Chi/Nhánh hoặc hộ gia đình (kèm dự bị), tùy chỉnh năm bắt đầu.
- **Thiệp Mời Giỗ Zalo PNG**: tạo thiệp mời định dạng PNG sắc nét (mẫu Hoàng Kim / Sơn Son) để gửi qua Zalo/Facebook.
- **Trang chi tiết sự kiện (`/events/[id]`)**: xem, sửa, xóa sự kiện và tạo nhanh thiệp mời.

#### 4. Ký Ức Âm Thanh & Thư viện Media
- **Ký Ức Âm Thanh**: ghi âm trực tiếp trên trình duyệt (`MediaRecorder` WebM/MP4/OGG) hoặc tải file audio lên, kèm **bản chép lời (transcript)**, tên người kể, ngày ghi và **3 mức quyền riêng tư** (`lineage_default`, `members_only`, `editors_only`).
- **Thư viện Ảnh & Âm thanh (`/gallery` & hồ sơ thành viên)**: lưu trữ cục bộ an toàn trong `/data/media/`, xem ảnh lightbox và phát audio mượt mà với **HTTP `206 Partial Content` Range streaming**.

#### 5. Cổng Dòng Họ, Bình luận, Chi/Nhánh & Khôi phục Lịch sử
- **Quỹ họ (`/portal`)**: sổ thu/chi 5 danh mục (`cong_duc`, `khuyen_hoc`, `tu_duong`, `gio_chap`, `khac`), tổng hợp số dư và **Bảng Vàng Công Đức**.
- **Bảng tin dòng họ (`/portal`)**: đăng bài theo 4 chủ đề (`hop_ho`, `tin_vui`, `cao_pho`, `thong_bao`), ghim bài quan trọng.
- **Bình luận & đính chính trên hồ sơ thành viên**: thảo luận phân luồng, trả lời, đánh dấu đã giải quyết.
- **Quản lý Chi / Nhánh**: tạo/sửa/xóa Chi/Nhánh gắn với thủy tổ chi trong cài đặt gia phả.
- **Audit Log & Khôi phục 1-click (Rollback)**: tự động lưu snapshot trước/sau khi thêm/sửa/xóa thành viên, hỗ trợ xem diff và khôi phục 1-click.

#### 6. Bản đồ Mộ phần & Từ đường
- **Bản đồ tương tác (`/map`)**: sử dụng **Leaflet + OpenStreetMap** (dynamic import không lỗi SSR) hiển thị **Từ đường** và **Mộ phần** các cụ.
- **Bóc tách tọa độ Google Maps**: dán URL Google Maps hoặc click trên bản đồ để ghim nhanh tọa độ GPS, lọc đã ghim / chưa ghim và mở chỉ đường 1 chạm.
- Cập nhật **CSP của Tauri Desktop** cho OpenStreetMap tiles và phát media cục bộ.

#### 7. Thống kê, Danh bạ, Tra danh xưng 3 miền & Xuất/Nhập dữ liệu
- **Thống kê dòng họ (`/stats`)**: nhân khẩu, thế hệ, giới tính, tuổi thọ, **12 Con Giáp**, cung hoàng đạo và phân bố họ.
- **Danh bạ thành viên (`/directory`)**: tìm kiếm theo tên/SĐT/email/địa chỉ, lọc theo đời/trạng thái/giới tính.
- **Tra danh xưng 3 miền (`/kinship`)**: chuẩn **Bắc · Trung · Nam**, tra cứu 2 chiều và lộ trình quan hệ chi tiết (đồng bộ tùy chọn mặc định trong `/settings`).
- **Xuất/Nhập đa định dạng (`/data`)**: **Excel CSV tiếng Việt** (UTF-8 BOM + file mẫu + xem trước), **GEDCOM 5.5.1** và **JSON sao lưu/khôi phục** (chế độ Gộp / Thay thế).

#### 8. Điều hướng, Dashboard & Cài đặt
- Tổ chức lại Sidebar phân nhóm 4 khu vực phủ đủ **13 màn hình ứng dụng**.
- **Dashboard (`/dashboard`)** thống kê tổng hợp trên **tất cả các dòng họ**, hiển thị lịch giỗ sắp tới và lưới 10 công cụ gia phả.
- **Trang Cài đặt (`/settings`)** thực tế: giao diện Sáng / Tối / Hệ thống, vùng miền xưng hô mặc định và lối tắt sao lưu.

### 🛠️ Cải thiện & Sửa lỗi (so với `0.1.2`)
- **Schema SQLite & Migration an toàn**: thêm 7 bảng (`branches`, `event_participants`, `genealogy_media`, `lineage_fund_entries`, `lineage_announcements`, `person_comments`, `lineage_audit_logs`) và bổ sung trường cho `lineages`, `events`, `persons`.
- **Khắc phục mất dữ liệu ở `DATA_MODE=local`**: lưu đầy đủ `origin_story`, `origin_location`, `privacy_level`, `settings`, `access_code_digest`, `flexible_dates_attributes`, `avatar`, `birth_order`, `burial_*`, `event_participants`.
- **Bổ sung `/api/local/*` cho toàn bộ tính năng mới** (`clone`, `merge`, `set/verify_access_code`, `branches`, `media`, `fund_entries`, `announcements`, `comments`, `audit_logs`, `health`, `anniversaries`, `data`, `utilities`).
- **Sửa `LunarCalendar` & `EventForm`**: vẽ sự kiện theo ngày thực tế (`flexible_dates`) thay vì `created_at`, hiển thị luôn ngày giỗ âm lịch trên lưới lịch và loại bỏ gọi mạng `/utilities/*` bị 404 khi offline.
- **Sửa `proxy.ts`**: bỏ qua chuyển hướng `/login` khi `LOCAL_AUTH_DISABLED=true` hoặc `DATA_MODE=local`.
- **Sửa `/api/proxy/[...path]`**: truyền nguyên vẹn `multipart/form-data`, dữ liệu nhị phân audio/image, `Range` header và tải file `.ics`/`.csv`/`.ged`.
- **Gỡ bỏ giới hạn gói miễn phí** trong `src/config/feature-limits.ts` (miễn phí 100%, không giới hạn số dòng họ/thành viên).
- **Chuyển `bfs-pathfinder.test.ts` sang Vitest** và bổ sung test cho DAL, API compute routes và domain engines (tổng **19 file / 123 tests pass**).
- Đồng bộ phiên bản **`0.2.0`** trên `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json` và `src-tauri/Cargo.toml`.

---

## [0.1.2] — 2026-02-27

- Đổi tên sản phẩm thành **Gia Phả 365**, bổ sung liên kết GitHub và mục "Use Everywhere".
- Tách logic chạy migration SQLite sang `src/instrumentation.node.ts` + `scripts/migrate-runner.cjs`.
- Cấu hình tự động cập nhật & ký phát hành app desktop Tauri 2.
