---
name: sync-docs-compact
description: Quy trình chuẩn cho mọi Agent (kể cả model nhỏ) khi người dùng yêu cầu viết tài liệu, bổ sung cập nhật, cập nhật changelog hoặc đồng bộ docs sau khi xong tính năng. Ngắn gọn, mẫu điền sẵn, ít token.
---

# QUY TRÌNH VIẾT & CẬP NHẬT TÀI LIỆU SIÊU GỌN (LOW-TOKEN DOC SYNC)

## 1. Quy Tắc Văn Phong (Bắt buộc cho Model nhỏ)
- **Cấm văn xuôi dài dòng:** Không viết mở bài, giải thích dài, hay lặp lại nội dung đã có ở file khác.
- **Công thức 1 dòng:** `- **Tên hạng mục (\`tên_file\`):** Tác dụng / thay đổi chính (≤ 20 từ).`
- **Không phình dòng:** Luôn giữ mỗi file trong đúng ngưỡng dòng bên dưới; khi thêm mới vào `CHANGELOG.md`, **xóa bản cũ nhất** nếu quá 5 phiên bản.

## 2. Ma Trận: Sửa Code Gì → Cập Nhật File Nào?
Kiểm tra nhanh danh sách file vừa sửa (`git status -s` hoặc file đã chạm), chỉ mở & sửa đúng file tương ứng:

| Code vừa sửa | File `.md` cần cập nhật | Ngưỡng dòng | Nội dung ghi |
| :--- | :--- | :---: | :--- |
| Thêm/xóa file JS/CSS/Action hoặc đổi DB/RPC | `PROJECT_MAP.md` & `DATABASE_SCHEMA_ERD.md` | `40–85` / `≤ 60` | Chỉ ghi tên file/bảng/cột/RPC mới, 1 dòng/mục. |
| Hoàn thành tính năng mới hoặc bản vá quan trọng | `CHANGELOG.md` | `≤ 50` (max 5 bản) | Thêm 1 khối phiên bản trên cùng (3–4 gạch đầu dòng). |
| Thay đổi nút bấm / luồng thao tác của Admin | `huong-dan-admin.md` | `≤ 50` | Thêm/sửa đúng 1 gạch đầu dòng checklist ở mục liên quan. |
| Thêm quy chuẩn UI / hiệu năng / Realtime Đấu trường | `.agents/skills/arena-25d-design-system/SKILL.md` | `≤ 65` | Chỉ ghi quy tắc bất biến & giới hạn kỹ thuật. |
| Hoàn thành 1 giai đoạn lớn (Phase) | `docs/PROGRESS_DUAL_DB_REALTIME_ARENA.md` | `≤ 40` | Thêm 1 dòng vào bảng giai đoạn hoặc bài học cốt lõi. |

## 3. Mẫu Điền Sẵn Cho `CHANGELOG.md`
```markdown
## `<YYYYMMDD_vXX>` (<DD/MM/YYYY>) — <Tên tính năng ≤ 8 từ>
- **<Nhóm 1>:** <Thay đổi chính ≤ 20 từ>.
- **<Nhóm 2>:** <Thay đổi chính ≤ 20 từ>.
- **Kiểm thử:** `npm run verify` đạt `<X>/<X>` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).
```

## 4. Chốt Chặn Trước Khi Báo Xong
1. Đếm lại dòng `PROJECT_MAP.md` (bắt buộc trong **40–85 dòng**).
2. Chạy `npm run verify` đạt **100% PASSED**.
3. Trả lời người dùng tối đa 5–7 dòng liệt kê file đã cập nhật kèm link `file://`.
