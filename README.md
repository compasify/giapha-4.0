<p align="center">
  <img src="public/logo.svg" alt="Gia Phả 365" width="96" height="96">
</p>

<h1 align="center">Gia Phả 365</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js" alt="Next.js">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react" alt="React">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript" alt="TypeScript">
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?style=for-the-badge&logo=tailwind-css" alt="Tailwind CSS">
  <img src="https://img.shields.io/badge/Tauri-2-FFC131?style=for-the-badge&logo=tauri" alt="Tauri 2">
  <img src="https://img.shields.io/badge/100%25_Mi%E1%BB%85n_Ph%C3%AD-MIT_OSS-22C55E?style=for-the-badge" alt="100% Free & Open Source">
</p>

<p align="center">
  <strong>Ứng dụng quản lý gia phả 100% miễn phí &amp; mã nguồn mở dành cho các gia đình Việt Nam</strong><br>
  Xây dựng, bảo tồn, in ấn và chia sẻ gia phả dòng họ với đầy đủ văn hóa Việt Nam, lịch Âm GMT+7 thuần offline và hỗ trợ chạy web hoặc desktop
</p>

<p align="center">
  🌐 Sử dụng Online tại <a href="https://licham365.com/gia-pha">https://licham365.com/gia-pha</a> — một sản phẩm của <strong>Lịch Âm 365</strong><br>
  📥 Tải bản Desktop (Windows / macOS / Linux) tại <a href="https://github.com/compasify/giapha-4.0/releases">GitHub Releases</a>
</p>

<p align="center">
  <a href="#so-sánh-tính-năng">So sánh</a> •
  <a href="#tính-năng">Tính năng</a> •
  <a href="CHANGELOG.md">Changelog</a> •
  <a href="#cài-đặt">Cài đặt</a> •
  <a href="#chạy-bằng-docker-compose">Docker</a> •
  <a href="#app-desktop-windows--macos--linux">Desktop App</a> •
  <a href="#hướng-dẫn-sử-dụng">Hướng dẫn</a> •
  <a href="#tech-stack">Tech Stack</a>
</p>

---

> 💚 **Cam kết 100% Miễn Phí & Mã Nguồn Mở:** Toàn bộ tính năng của Gia Phả 365 — từ không giới hạn số dòng họ, số thành viên, chế độ xem cây, in tranh phả đồ, xuất sách gia phả, đến ký ức âm thanh và lưu trữ dữ liệu — đều **miễn phí hoàn toàn**, không chia gói trả phí, không giới hạn, không gắn watermark.

> 🆕 **Mới trong `v0.2.0` (so với `v0.1.2`):** Bổ sung **10 nhóm tính năng lớn** (**8 màn hình mới**, **7 bảng SQLite mới**, **123 bài test pass**) — gồm **8 chế độ cây & Fan Chart 5 đời**, **6 nền di sản**, **In Tranh Phả Đồ A4–A0 & Sách Gia Phả A4/A5**, **Lịch Âm GMT+7 thuần offline**, **Lịch Giỗ `.ics` + Cầu Đương 5 năm + Thiệp Giỗ Zalo**, **Ký Ức Âm Thanh**, **Quỹ họ & Bảng tin**, **Bản đồ Mộ phần GPS**, **CSV / GEDCOM / JSON**, **Data Health Audit & Audit Log Khôi phục 1-click**. Xem chi tiết tại **[CHANGELOG.md](CHANGELOG.md)**.

---

## ⚖️ So sánh tính năng

✅ Đầy đủ · ◐ Một phần · ❌ Không có

| Tính năng | [Lịch Âm 365](https://licham365.com/gia-pha) | Gia Phả 365 | giapha-os | AncestorTree | Phả Tuệ | MyHeritage |
|-----------|:--------------------------------------------:|:-----------:|:---------:|:------------:|:-------:|:----------:|
| Giá | Miễn phí | Miễn phí | Miễn phí | Miễn phí | 1,99–4,99tr | $149–299/năm |
| Đa kiểu cây & Quạt | ✅ | ✅ | ◐ | ◐ | ◐ | ✅ |
| Đa cây & Gộp nhánh | ✅ | ✅ | ❌ | ❌ | ◐ | ✅ |
| In Phả Đồ A4–A0 | ✅ | ✅ | ◐ | ◐ | ◐ | ◐ |
| Sách gia phả A4/A5 | ✅ | ✅ | ❌ | ◐ | ✅ | ◐ |
| Lịch Âm & Giỗ `.ics` | ✅ | ✅ | ◐ | ◐ | ◐ | ❌ |
| Cầu Đương & Thiệp Giỗ | ✅ | ✅ | ❌ | ◐ | ❌ | ❌ |
| Xưng hô 3 miền | ✅ | ✅ | ✅ | ◐ | ◐ | ❌ |
| Ký ức Âm thanh | ✅ | ✅ | ❌ | ❌ | ❌ | ◐ |
| Quỹ họ & Bảng tin | ✅ | ✅ | ❌ | ◐ | ❌ | ❌ |
| Bản đồ Mộ phần GPS | ✅ | ✅ | ❌ | ❌ | ◐ | ◐ |
| CSV / GEDCOM / JSON | ✅ | ✅ | ◐ | ◐ | ◐ | ◐ |
| Kiểm lỗi dữ liệu | ✅ | ✅ | ❌ | ❌ | ◐ | ✅ |
| Audit Log & Khôi phục | ✅ | ✅ | ❌ | ❌ | ❌ | ◐ |
| Sao Hạn & Xông Đất | ✅ | ❌ | ❌ | ❌ | ◐ | ❌ |
| Email nhắc giỗ tự động | ✅ | ❌ | ❌ | ❌ | ◐ | ❌ |
| AI OCR, Tiểu sử, Chat | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Web Cloud có sẵn | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ |
| App Desktop Offline | ❌ | ✅ | ❌ | ❌ | ❌ | ◐ |
| Self-host & MIT OSS | ❌ | ✅ | ✅ | ✅ | ❌ | ❌ |

> **Chọn bản nào?** Dùng **[Lịch Âm 365](https://licham365.com/gia-pha)** (web cloud miễn phí) nếu muốn dùng ngay không cài đặt, đồng bộ đa thiết bị kèm **Lịch Âm, Sao Hạn, Xông Đất, AI OCR/Tiểu sử/Chat & email nhắc giỗ tự động**. Dùng **Gia Phả 365** (MIT OSS) nếu bạn cần chạy **offline / app desktop / tự host SQLite** toàn quyền dữ liệu.  
> *Dữ liệu đối thủ tham khảo từ thông tin công khai (2025–2026) và có thể thay đổi.*

---

## ✨ Tính năng

### 🌲 Cây gia phả tương tác — 8 chế độ hiển thị & 6 nền di sản

| Tính năng | Mô tả |
|-----------|-------|
| 🎨 **8 chế độ hiển thị cây** | `list` (Danh sách theo đời), `standard` (Tiêu chuẩn), `compact` (Rút gọn), `couple` (Cặp vợ chồng), `heritage` (Di sản truyền thống), `mindmap` (Sơ đồ tư duy), `bubble` (Bong bóng lực D3), và `fan` (**Fan Chart 5 đời** dạng quạt đồng tâm) |
| 🖼️ **6 nền di sản & tùy biến cây** | 6 phông nền nghệ thuật (**Hoàng Kim**, **Sơn Son**, **Bạch Ngọc**, **Giấy Dó**, **Ngọc Bích**, **Hiện đại**), cuốn thư vòm, 5 kiểu thẻ, tùy chỉnh bo góc, nét nối (vuông góc / cong / thẳng), độ dày, màu đường nối và khoảng cách X/Y |
| 🔍 Zoom, Pan & Minimap | Thu phóng, kéo thả mượt mà bằng chuột hoặc trackpad kèm bản đồ thu nhỏ |
| ✨ Highlight đường máu mủ | Click thành viên để nổi bật toàn bộ chuỗi tổ tiên — hậu duệ và lọc theo thế hệ |
| 🖱️ Drag & Drop đổi cha/mẹ | Kéo thả trực tiếp thẻ thành viên để tái cấu trúc cây an toàn (chặn vòng lặp) |
| 🩺 **Sức khỏe Dữ liệu (0–100)** | Data Health Audit tự động phát hiện vòng lặp, bất thường ngày sinh/mất/tuổi, trùng lặp, nút cô lập, thiếu/lệch đời + **Tính lại đời BFS 1-click** |

### 🖨️ In Tranh Phả Đồ Poster & Sách Gia Phả

| Tính năng | Mô tả |
|-----------|-------|
| 🏮 **Tranh Phả Đồ Poster** | 6 mẫu phả đồ di sản truyền thống, chọn khổ giấy **A4–A0 & 60×90cm** (đứng/ngang, 150/300 DPI), tùy chỉnh câu đối hai bên & cuốn thư vòm, xem trước trực tiếp, xuất **PDF / PNG / SVG** hoặc in ngay |
| 📖 **Sách Gia Phả A4 / A5** | Biên soạn sách gia phả hoàn chỉnh tại `/book` với 3 mẫu bìa (**Hoàng Kim**, **Sơn Son**, **Giấy Dó**), lời tựa, mục lục tự động, danh sách theo từng đời kèm ảnh đại diện/monogram, phụ lục **Ngày Giỗ**, xuất **PDF (in trực tiếp)** hoặc **TXT** |

### 📅 Lịch Âm Việt Nam Offline, Lịch Giỗ Thông Minh & Cầu Đương

| Tính năng | Mô tả |
|-----------|-------|
| 🌙 **Lịch Âm Việt Nam GMT+7 thuần offline** | Tính toán chuyển đổi Dương ↔ Âm lịch, Can Chi năm/tháng/ngày và tháng nhuận hoàn toàn cục bộ, không cần kết nối mạng |
| 🕯️ **Lịch Giỗ Thông Minh** | Tự động quy đổi ngày giỗ từ ngày mất âm lịch sang ngày dương hằng năm (gồm **Chính Kỵ** & **Tiên Thường T-1**, tự xử lý tháng nhuận & ngày 30→29), đếm ngược và **xuất file `.ics` 3 năm** có nhắc trước **T-7 & T-1** cho Google/Apple Calendar |
| 📜 **Lịch Cầu Đương 5 năm** | Lập lịch luân phiên đăng cai giỗ họ 5 năm theo Chi/Nhánh hoặc hộ gia đình (kèm người dự bị) |
| 💌 **Thiệp Mời Giỗ Zalo PNG** | Tạo nhanh thiệp mời giỗ định dạng ảnh PNG sắc nét (mẫu Hoàng Kim / Sơn Son), tùy chỉnh nội dung, thời gian, địa điểm để gửi qua Zalo/Facebook |
| 📋 **Sự kiện gia đình (19 loại)** | Ghi nhận đầy đủ sự kiện cá nhân, hôn nhân, giáo dục, di cư, tôn giáo, quân sự kèm lịch nhắc |

### 🎙️ Ký Ức Âm Thanh & Thư viện Ảnh/Âm thanh

| Tính năng | Mô tả |
|-----------|-------|
| 🎤 **Ký Ức Âm Thanh** | Ghi âm trực tiếp ngay trên trình duyệt bằng `MediaRecorder` (ghi/tạm dừng/tiếp tục/dừng) hoặc tải tệp âm thanh lên, lưu kèm **bản chép lời (transcript)** và **3 mức quyền riêng tư** |
| 🖼️ **Thư viện Ảnh & Âm thanh** | Quản lý tập trung tại `/gallery` và trên hồ sơ từng thành viên; lưu cục bộ an toàn, hỗ trợ phát audio mượt mà (HTTP Range `206 Partial Content`) và xem ảnh lightbox |

### 🏛️ Cổng Dòng Họ, Bình luận, Chi/Nhánh & Khôi phục Lịch sử

| Tính năng | Mô tả |
|-----------|-------|
| 💰 **Quỹ họ thu/chi** | Quản lý quỹ dòng họ tại `/portal` với 5 danh mục thu/chi, tổng hợp số dư và **Bảng Vàng Công Đức** |
| 📢 **Bảng tin dòng họ** | Đăng thông báo họp họ, giỗ chạp, khuyến học với tính năng ghim bài quan trọng |
| 💬 **Bình luận & đính chính** | Trao đổi phân luồng và gửi góp ý đính chính thông tin ngay trên hồ sơ từng thành viên, đánh dấu đã giải quyết |
| ⏪ **Lịch sử chỉnh sửa & Khôi phục 1-click** | Tự động ghi nhận Audit Log cho mọi thao tác thêm/sửa/xóa thành viên kèm xem trước thay đổi (diff) và **Khôi phục 1-click (Rollback)** |
| 🌿 **Quản lý Chi / Nhánh** | Phân chia và theo dõi các Chi/Nhánh trong dòng họ gắn với thủy tổ chi |

### 🗺️ Bản đồ Mộ phần & Từ đường

| Tính năng | Mô tả |
|-----------|-------|
| 📍 **Bản đồ tương tác** | Bản đồ **Leaflet + OpenStreetMap** tại `/map` hiển thị vị trí **Từ đường** và **Mộ phần** các cụ |
| 🔗 **Dán link Google Maps** | Hỗ trợ dán trực tiếp URL Google Maps (hoặc chọn trên bản đồ) để tự động bóc tách tọa độ GPS, ghim nhanh mộ phần và mở chỉ đường Google Maps 1 chạm |

### 📊 Thống kê, Danh bạ & Tra danh xưng 3 miền

| Tính năng | Mô tả |
|-----------|-------|
| 📈 **Thống kê dòng họ** | Biểu đồ trực quan tại `/stats`: tổng quan nhân khẩu, phân bố thế hệ, tỷ lệ giới tính, thống kê tuổi thọ, **12 Con Giáp**, cung hoàng đạo và phân bố họ |
| 📇 **Danh bạ thành viên** | Tra cứu nhanh số điện thoại, email, địa chỉ theo đời/trạng thái tại `/directory` kèm nút gọi/nhắn nhanh |
| 🗣️ **Tra danh xưng 3 miền** | Công cụ tra cứu xưng hô 2 chiều chuẩn **Bắc · Trung · Nam** tại `/kinship` và trực tiếp trên cây (giữ `Shift + Click` để đặt "Tôi"), hiển thị chi tiết lộ trình quan hệ |

### 📤 Xuất / Nhập Dữ liệu Đa Định Dạng & Đa Gia Phả

| Tính năng | Mô tả |
|-----------|-------|
| 📊 **Excel CSV tiếng Việt** | Xuất/nhập bảng tính tại `/data` với chuẩn **UTF-8 BOM** (mở thẳng không lỗi font trong Excel), tải file mẫu và xem trước dữ liệu kèm cảnh báo trước khi nhập |
| 💾 **GEDCOM 5.5.1** | Xuất và nhập tệp `.ged` chuẩn quốc tế để trao đổi dữ liệu với các phần mềm gia phả khác |
| 🔄 **JSON Sao lưu / Khôi phục** | Sao lưu toàn bộ gia phả ra file JSON và khôi phục an toàn (chế độ **Gộp** hoặc **Thay thế**) |
| 🔀 **Đa gia phả & Gộp / Tách** | Quản lý không giới hạn số gia phả, **Xem kết hợp** nhiều cây, **Gộp gia phả (Wizard 5 bước)** và **Tách nhánh** |
| 🔒 **Bảo mật & Chia sẻ** | Đặt mã bảo mật truy cập, chia sẻ link/mã QR, chuyển đổi chế độ công khai/riêng tư |

### ⌨️ Phím tắt & Điều hướng

| Phím tắt | Chức năng |
|----------|-----------|
| `Ctrl/Cmd + F` | Tìm kiếm thành viên |
| `+` / `-` | Zoom in / Zoom out |
| `0` | Reset về vị trí ban đầu |
| `F` | Focus vào thành viên đang chọn |
| `Escape` | Đóng panel / hủy chọn |
| `Shift + Click` | Chọn "Tôi" để tính xưng hô trên cây |

---

## 🚀 Cài đặt

### Yêu cầu hệ thống
- Node.js 18+ (khuyến nghị Node.js 20 LTS)

### Backend

Ứng dụng hỗ trợ **2 chế độ backend**, chuyển đổi qua biến môi trường `DATA_MODE`:

| Chế độ | `DATA_MODE` | Mô tả |
|--------|-------------|-------|
| **Next.js built-in (Offline)** | `local` | Backend tích hợp sẵn (**Prisma + SQLite** + lưu media cục bộ tại `/data/`), không cần server ngoài |
| **Rails API** | `api` | Kết nối đến backend Rails (`amlich-backend`) |

> **Mặc định:** `DATA_MODE=api`. Đặt `DATA_MODE=local` (và `LOCAL_AUTH_DISABLED=true` nếu dùng cá nhân không cần đăng nhập) để chạy hoàn toàn độc lập với SQLite tích hợp.

### Cài đặt nhanh

```bash
# Clone repository
git clone https://github.com/compasify/giapha-4.0.git
cd giapha-4.0
npm install
cp .env.example .env.local
```

Chỉnh `.env.local` theo chế độ backend muốn dùng, sau đó chạy:

```bash
# Nếu dùng DATA_MODE=local, khởi tạo/cập nhật schema SQLite:
npx prisma migrate deploy

# Khởi động môi trường dev
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000) để sử dụng.

### Biến môi trường

```env
# Chế độ data: "local" (Next.js built-in + SQLite) hoặc "api" (Rails backend)
DATA_MODE=local

# Chỉ cần khi DATA_MODE=local
DATABASE_URL=file:./data/family.db
LOCAL_AUTH_DISABLED=false
NEXT_PUBLIC_LOCAL_AUTH_DISABLED=false

# Chỉ cần khi DATA_MODE=api
NEXT_PUBLIC_API_URL=http://localhost:3001

# Chung
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME='Gia Phả 365'
```

### Kiểm thử & Build

```bash
npm test              # Chạy toàn bộ bộ test Vitest (DAL, thuật toán Âm lịch, Gia phả, Xưng hô, API)
npx tsc --noEmit      # Kiểm tra kiểu TypeScript
npm run build         # Build production Next.js
```

---

## 🐳 Chạy bằng Docker Compose

### Chế độ Local (SQLite, không cần backend ngoài)

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d
```

### Chế độ API (Rails backend)

```bash
docker compose up -d
```

Ứng dụng chạy tại [http://localhost:8006](http://localhost:8006).

---

## 🖥️ App Desktop (Windows / macOS / Linux)

📥 **[Tải bản cài đặt mới nhất tại GitHub Releases](https://github.com/compasify/giapha-4.0/releases)**

Ứng dụng hỗ trợ build thành **app desktop native** thông qua [Tauri 2](https://v2.tauri.app/), chạy hoàn toàn offline với cơ sở dữ liệu SQLite và thư mục lưu ảnh/âm thanh tích hợp trên máy người dùng.

### Yêu cầu
- [Rust](https://rustup.rs/) đã cài đặt
- Xem thêm [Tauri Prerequisites](https://v2.tauri.app/start/prerequisites/) cho từng hệ điều hành

### Chạy dev & Build

```bash
npm run tauri:dev     # Chạy chế độ phát triển desktop
npm run tauri:build   # Đóng gói bộ cài đặt native
```

File cài đặt sẽ được tạo tại `src-tauri/target/release/bundle/`:

| OS | Định dạng |
|-----|-----------|
| 🪟 Windows | `.msi`, `.exe` (NSIS) |
| 🍎 macOS | `.dmg` |
| 🐧 Linux | `.deb`, `.rpm` |

> App desktop tích hợp sẵn **auto-update** — tự kiểm tra và cập nhật phiên bản mới từ GitHub Releases.

---

## 📖 Hướng dẫn sử dụng

### Bắt đầu nhanh

1. Tạo gia phả mới tại `/lineage` (nhập tên dòng họ, nguồn gốc, địa phương, vị trí Từ đường)
2. Thêm thành viên đầu tiên (thường là ông/bà tổ) hoặc nhập nhanh danh sách có sẵn qua **Excel CSV / GEDCOM / JSON** tại `/data`
3. Chuyển đổi qua lại giữa **8 chế độ hiển thị cây** và **6 nền di sản** trực tiếp trên thanh công cụ cây gia phả
4. Bấm **Kiểm tra sức khỏe** để rà soát lỗi dữ liệu và **Tính lại đời BFS 1-click**
5. Xuất **Tranh Phả Đồ Poster** (A4–A0 / 60×90cm) hoặc mở `/book` để in **Sách Gia Phả A4/A5**

### Khai thác các công cụ dòng họ

- **Lịch Giỗ & Sự kiện (`/events`)**: Xem danh sách ngày giỗ sắp tới quy đổi sẵn từ ngày mất âm lịch, xuất lịch `.ics` 3 năm, lập **Lịch Cầu Đương 5 năm** và tạo **Thiệp Mời Giỗ Zalo PNG**.
- **Ký Ức Âm Thanh & Thư viện (`/gallery`)**: Ghi âm lời kể của ông bà ngay trên trình duyệt, thêm bản chép lời, phân quyền riêng tư và lưu ảnh tư liệu dòng họ.
- **Cổng Dòng Họ (`/portal`)**: Ghi chép Quỹ họ thu/chi, hiển thị Bảng Vàng Công Đức và đăng thông báo trên Bảng tin dòng họ.
- **Bản đồ Mộ phần & Từ đường (`/map`)**: Dán link Google Maps để lưu tọa độ mộ phần/từ đường và mở chỉ đường khi tảo mộ, lễ Tết.
- **Tra danh xưng (`/kinship`)**: Chọn 2 thành viên bất kỳ và chọn vùng miền (**Bắc · Trung · Nam**) để tra cách gọi 2 chiều chính xác; hoặc giữ `Shift + Click` vào một thành viên trên cây để đặt làm **"Tôi"**.
- **Lịch sử & Khôi phục**: Vào **Cài đặt gia phả** để xem nhật ký thay đổi và khôi phục 1-click bất kỳ chỉnh sửa hoặc thao tác xóa nhầm nào.

---

## 🏗️ Tech Stack

| Công nghệ | Chi tiết |
|-----------|----------|
| Framework | Next.js 16 (App Router) |
| UI Library | React 19 + Radix UI + Lucide Icons |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4 + `next-themes` |
| Local Database | Prisma 7 + SQLite (`better-sqlite3`) |
| Tree & Visualization | `family-chart`, D3.js (`d3-force`, `d3-shape`, `d3-zoom`) |
| Mapping | Leaflet + OpenStreetMap |
| Export & Print | jsPDF, html-to-image, Canvas API, RFC 5545 ICS |
| State & Forms | TanStack React Query, Zustand, React Hook Form + Zod |
| Testing | Vitest 4 |
| Desktop Runtime | Tauri 2 (Windows / macOS / Linux) |

---

## 📁 Cấu trúc thư mục

```
family-tree/
├── prisma/
│   ├── schema.prisma           # Schema SQLite (lineages, persons, branches, media, portal, audit logs...)
│   └── migrations/             # SQL migrations tự chạy khi khởi động local/desktop
├── public/
│   └── templates/gia-pha/      # 5 ảnh nền di sản cho cây & Tranh Phả Đồ Poster
├── src/
│   ├── app/
│   │   ├── (app)/              # 13 màn hình ứng dụng chính
│   │   │   ├── dashboard/      # Tổng quan dòng họ & lịch giỗ sắp tới
│   │   │   ├── lineage/        # Cây gia phả (8 chế độ), cài đặt, xem kết hợp, gộp gia phả
│   │   │   ├── person/         # Hồ sơ thành viên, ký ức âm thanh, ảnh, bình luận, GPS mộ phần
│   │   │   ├── directory/      # Danh bạ thành viên
│   │   │   ├── events/         # Lịch Giỗ Thông Minh, Cầu Đương 5 năm, Lịch Âm & Thiệp Mời Giỗ
│   │   │   ├── portal/         # Cổng Dòng Họ (Quỹ họ & Bảng tin)
│   │   │   ├── gallery/        # Thư viện Ảnh & Ký Ức Âm Thanh
│   │   │   ├── map/            # Bản đồ Mộ phần & Từ đường (Leaflet + OSM)
│   │   │   ├── book/           # In Sách Gia Phả A4/A5
│   │   │   ├── kinship/        # Tra danh xưng 3 miền Bắc · Trung · Nam
│   │   │   ├── stats/          # Thống kê dòng họ & 12 Con Giáp
│   │   │   ├── data/           # Xuất/Nhập Excel CSV, GEDCOM 5.5.1, JSON
│   │   │   └── settings/       # Giao diện & vùng miền xưng hô mặc định
│   │   └── api/
│   │       ├── local/          # Local SQLite API Routes & media streaming (HTTP 206)
│   │       └── proxy/          # Proxy thống nhất hỗ trợ cả local và Rails API
│   ├── components/
│   │   ├── tree/               # 8 chế độ cây, Fan Chart, Mindmap, Bubble, Poster Export, Health Audit
│   │   ├── person/             # Hồ sơ, Audio Recorder, Gallery, Bình luận, Google Maps GPS parser
│   │   ├── events/             # Lịch Âm, sự kiện, Thiệp Mời Giỗ PNG
│   │   ├── lineage/            # Chi/Nhánh, Từ đường, Audit Log Rollback
│   │   └── layout/             # Sidebar phân nhóm & Header
│   ├── lib/
│   │   ├── lunar/              # Thuật toán Lịch Âm GMT+7, Lịch Giỗ (.ics), Cầu Đương
│   │   ├── genealogy/          # Thống kê, Sách Gia Phả, CSV, GEDCOM, JSON, Health Checker
│   │   ├── xung-ho/            # Thuật toán tra danh xưng 3 miền Bắc · Trung · Nam
│   │   ├── tree/               # Cấu hình 8 chế độ cây & 6 nền di sản
│   │   ├── export/             # Composer Tranh Phả Đồ Poster, Sách PDF/HTML, Thiệp Mời Giỗ
│   │   ├── storage/            # Lưu trữ media cục bộ & Range reader
│   │   └── dal/                # Data Access Layer (Local Prisma/SQLite & API)
│   └── hooks/                  # Custom React hooks
├── src-tauri/                  # Cấu hình & mã nguồn app desktop Tauri 2
├── tests/                      # Bộ kiểm thử Vitest (DAL, libs, API routes)
└── package.json
```

---

## 🤝 Đóng góp

Pull requests luôn được hoan nghênh! Với các thay đổi lớn, hãy mở issue trước để cùng thảo luận.

1. Fork repo
2. Tạo branch: `git checkout -b feature/ten-tinh-nang`
3. Commit: `git commit -m 'feat: thêm tính năng X'`
4. Push: `git push origin feature/ten-tinh-nang`
5. Tạo Pull Request

---

## 📄 License

MIT License — xem file [LICENSE](LICENSE) để biết thêm chi tiết.

---

<p align="center">
  Made with ❤️ for Vietnamese families — 100% Free &amp; Open Source
</p>
