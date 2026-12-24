# QR Studio Pro

Phần mềm **Tạo mã QR, VietQR ngân hàng, Tạo hàng loạt & Quét mã QR** chuyên nghiệp — chạy được cả trên **Trình duyệt Web** và **Ứng dụng Desktop Windows (Electron)**, hoạt động **100% Offline**.

- **Tác giả:** NTQ TECH
- **Bản quyền:** © 2026 NTQ TECH. Bảo lưu mọi quyền.
- **Tuân thủ pháp luật:** Tuân thủ *Luật An ninh mạng 2018*, *Luật Giao dịch điện tử 2023*, *Nghị định 13/2023/NĐ-CP về Bảo vệ dữ liệu cá nhân* (xử lý 100% cục bộ, không thu thập dữ liệu, toàn quyền xóa dữ liệu, cảnh báo an toàn liên kết & VietQR) và ghi nhận đầy đủ giấy phép mã nguồn mở.

## Tính năng nổi bật

1. **Tạo mã QR đa định dạng**
   - Liên kết (URL), Văn bản, Wi-Fi, Danh bạ (vCard 3.0), Email, Số điện thoại, Tin nhắn SMS.
   - **VietQR chuẩn EMVCo / NAPAS 247**: hỗ trợ 40+ ngân hàng Việt Nam (Vietcombank, BIDV, VietinBank, Agribank, MB, Techcombank, ACB, VPBank, TPBank...), nhập số tiền nhanh, tự động bỏ dấu tiếng Việt cho nội dung chuyển khoản, kiểm tra CRC-16 chuẩn xác.
   - **Tùy biến giao diện chuyên sâu**: màu đơn / chuyển sắc (Gradient), nền trong suốt, 5 kiểu chấm QR, 3 kiểu mắt góc, chèn logo ở giữa (tự động nâng ECC lên mức H), khung viền & chữ chú thích.
   - Xuất ảnh **PNG độ phân giải cao** (lên tới 2048×2048px), **Vector SVG**, hoặc sao chép trực tiếp vào Clipboard.

2. **Tạo mã QR hàng loạt (Batch)**
   - Nhập từ **Excel (.xlsx, .xls)** hoặc **CSV**, kèm nút **Tải file mẫu Excel**.
   - Ánh xạ cột linh hoạt (Nội dung QR, Nhãn hiển thị, Tên file), hỗ trợ dán nhanh nhiều dòng và chỉnh sửa trực tiếp trên bảng.
   - Áp dụng đồng bộ kiểu dáng/logo/khung chữ cho toàn bộ danh sách.
   - Xuất **ZIP (PNG hoặc SVG)** và xuất **PDF in ấn khổ A4** (bố cục 2×3, 3×4, 4×5 mã/trang, hiển thị tiếng Việt sắc nét).

3. **Quét & Giải mã QR thông minh**
   - Quét trực tiếp bằng **Webcam / Camera** (chọn thiết bị, lật gương, quét liên tục, âm thanh thông báo, vẽ khung định vị mã QR).
   - Giải mã từ **file ảnh** (kéo thả, chọn nhiều ảnh cùng lúc) hoặc nhấn **Ctrl+V** để dán ảnh chụp màn hình từ Clipboard.
   - Tự động nhận diện và phân tích chi tiết: **VietQR** (tên ngân hàng, số tài khoản, số tiền, nội dung CK, kiểm tra CRC-16), **Wi-Fi**, **Danh bạ vCard** (tải file `.vcf`), **URL**, **Email**, **SĐT/SMS**.

4. **Lịch sử & Báo cáo**
   - Tự động lưu lịch sử tạo & quét mã (trên Web lưu ở `localStorage`, trên Desktop lưu bổ sung tệp JSON trong `userData`).
   - Tìm kiếm, lọc theo chế độ/phân loại, xem nhanh mã QR, mở lại để chỉnh sửa, và xuất danh sách ra **Excel (.xlsx)** hoặc **CSV (UTF-8 BOM)**.

## Lệnh chạy & phát triển

```powershell
# Chạy phiên bản Web (http://localhost:5173)
npm run dev

# Chạy phiên bản Desktop Windows (Electron + Vite)
npm run electron:dev

# Chạy kiểm thử tự động (Vitest)
npm test

# Build bản Web production (thư mục dist/)
npm run build

# Đóng gói bộ cài Windows (.exe NSIS & Portable) khi sẵn sàng
npm run electron:build
```

## Cấu hình nút "Tải bộ cài Windows (.exe)" trên phiên bản Web

- Khi chạy cục bộ (`npm run dev` hoặc `npm run preview`), nút **Tải bộ cài Windows (.exe)** trên phiên bản Web tự động tải trực tiếp từ thư mục `release/`.
- Khi triển khai bản Web lên Internet (Vercel / máy chủ riêng), tạo tệp `.env` từ [.env.example](.env.example) và điền đường dẫn tải trực tiếp (`VITE_SETUP_DOWNLOAD_URL`, `VITE_PORTABLE_DOWNLOAD_URL`).
- Trên ứng dụng Desktop Windows (Electron), nút tải bộ cài sẽ tự động ẩn.

