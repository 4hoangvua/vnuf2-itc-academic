---
name: arena-25d-design-system
description: Quy chuẩn thiết kế Đấu trường Giảng đường 2.5D VNUF2 (GPU-only animations, reduced motion, bảng màu Forest/Sage/Amber, state machine linh vật & MC, overlay tự đóng).
---

# Quy Chuẩn Thiết Kế Đấu Trường Giảng Đường 2.5D (VNUF2)

Tài liệu này là tiên đề thiết kế khi mở rộng giao diện, hiệu ứng và linh vật cho Đấu trường Thời gian thực (`arenaClassroomTemplates.js`, `styles.css`).

## 1. Bảng Màu Học Thuật VNUF2
- **Forest Green (Chủ đạo):** `#0f6256` (áo polo sinh viên VNUF2, điểm nhấn học thuật).
- **Sage / Emerald (Tích cực / Đúng):** `#10b981` / `#059669`.
- **VNUF2 Campus Amber-Orange (Mái nhà & Vinh danh):** `#f59e0b` / `#ea580c`.
- **Deep Navy (Bảng đen / Đêm hội trường):** `#0a1931` / `#0f294a`.
- **Sky Cyan (Tương tác & Focus):** `#0ea5e9` / `#38bdf8`.

## 2. Hiệu Ứng GPU Nhẹ & Khả Năng Tiếp Cận
- **GPU-only:** Mọi `@keyframes` chỉ được animate `transform` (ưu tiên `translate3d`, `scale`, `scaleX`, `rotateX`) và `opacity`. Cấm animate `top`, `left`, `width`, `height`, `margin`, `box-shadow` trong keyframe lặp. Áp dụng tương tự cho hiệu ứng BXH (`.bht-arena-lb-climbed`, `.bht-arena-rank-up`, `.bht-arena-delta-pts`).
- **Reduced Motion:** Bắt buộc có `@media (prefers-reduced-motion: reduce)` tắt toàn bộ animation/transition không thiết yếu cho thiết bị yếu hoặc người dùng nhạy cảm chuyển động.
- **Nền kỹ thuật & Mobile `< 768px` (`is-smooth-mode`):** Nền `.bht-arena-shell` dùng dot-grid tĩnh thích ứng Light/Dark (tắt phức tạp hóa dưới `.is-smooth-mode`). Mobile khóa pan/zoom sang lưới 2D cố định, tắt `perspective`/`preserve-3d`/`backdrop-filter`, BXH nổi `z-index: 45`, khung đáy REVEAL gọn 1 dòng; PC hỗ trợ nút `2.5D / 2D Mượt` lưu `localStorage`.
- **Chống giật form đáp án & Typography câu hỏi:** Giữ nguyên lưới 2×2 và thanh đáy 1 dòng cố định (`min-h-[36px]`) suốt `QUESTION` và `REVEAL` (không đổi `font-weight` hay `line-clamp-3`); tiêu đề câu hỏi & đáp án dùng sans-serif tự động co giãn cỡ chữ theo độ dài.

## 3. State Machine Linh Vật & MC Thầy Gấu
- **Linh vật sinh viên (`renderMascotSvg`):** 5 linh vật (`owl`, `lion`, `fox`, `panda`, `rocket`) mặc đồng phục VNUF2 (polo xanh lá `#0f6256` / sơ mi trắng cổ bẻ, huy hiệu lá).
  - `idle`: Trạng thái chờ / bình thường.
  - `thinking`: Đã khóa đáp án trong pha `QUESTION`, chờ công bố.
  - `correct`: Trả lời đúng trong pha `REVEAL` (kèm `.bht-arena-score-float` bay lên).
  - `wrong`: Trả lời sai trong pha `REVEAL`.
- **MC Thầy Gấu (`renderPandaTeacherSvg`):**
  - `idle`: Phòng chờ (`LOBBY`).
  - `announce`: Công bố thời gian / hô giờ (cầm đồng hồ bấm giờ & loa).
  - `asking`: Đang hỏi (`QUESTION`).
  - `reveal`: Công bố đáp án (`REVEAL`).
  - `explain`: Giải thích đáp án (đeo kính + que chỉ bảng).
  - `celebrate`: Bảng xếp hạng / Vinh danh (`LEADERBOARD`, `PODIUM`).

## 4. Quy Chuẩn Sidebar BXH Tự Mở (10–15s), Màn Chiếu Mộc Mạc & Bục Trao Giải
- **Không dùng Popup/Toast BXH giữa màn hình gây che khuất & giật lag:** Sau khi chốt đáp án (`REVEAL`), tự động mở chính **Sidebar Bảng Xếp Hạng bên phải** (`setArenaLeaderboardOpen(role, true)`) trong 10–15s (mặc định 12s) rồi tự đóng.
- **0 re-render mỗi giây:** Chỉ cập nhật text đếm ngược trên `[data-arena-lb-countdown]` bằng `.textContent` cục bộ, tuyệt đối không re-render toàn sân khấu mỗi giây.
- **Tối ưu lớp đông (> 50 SV):** Luôn ghim thẻ **"Vị trí của bạn"** (`#rank / total`, điểm, khoảng cách với hạng trên) ngay đầu Sidebar BXH; hiển thị Top 20 + nhóm lân cận (`rank-1`, `rank`, `rank+1`) khi vượt quá 50 người để giữ DOM nhẹ và Member luôn biết hạng của mình.
- **Màn hình máy chiếu giảng đường mộc mạc (`.bht-projector-screen`):** Nền sáng trắng ngà/kem (`#fafaf5`), chữ mực đậm tương phản cao, **cấm `truncate`** cắt mất chữ câu hỏi/đáp án dài; đáp án sai không hạ mờ dưới mức dễ đọc.
- **Bục Trao Giải 3 Bậc (Podium Ceremony):** Hiển thị Top 2 – Top 1 – Top 3 với animation trồi lên tuần tự (`transform: translate3d` + `opacity`), tự cập nhật đúng người khi thứ hạng thay đổi.

## 5. Quy Chuẩn Bảo Vệ Hạn Mức Supabase Free Realtime
- **Giới hạn tham chiếu Free Tier:** 200 concurrent connections, 100 messages/second, 2,000,000 messages/month.
- **Gộp Broadcast, cấm gửi thừa:** Không gửi thêm event `SHOW/CLOSE` riêng cho Auto-Leaderboard — truyền `autoLeaderboardSec: 12` ngay trong payload `ARENA_ANSWER_REVEAL` để máy Member tự mở/đóng Sidebar BXH cục bộ.
- **Throttle tương tác Member (Giơ tay / Vỗ tay):** Mỗi Member hồi chiêu **5 giây** (có đếm ngược trên nút) và âm thanh toàn phòng chống dội **1.2 giây** (`playArenaReactionSound`).
- **Không reload nền khi đang thi Đấu trường:** `submitArenaAnswer` và `syncArenaRoomState` bị loại khỏi `broadcastDataSync()`; `triggerSync` bỏ qua khi `realtimeArenaState.isConnected === true`.
- **Throttle hành động MC Admin & Debounce Presence:** Hành động nhắc nhở/hô giờ có cooldown **3 giây**; không gọi `channel.track()` theo timer, chỉ gọi khi đổi ghế ngồi; luôn gọi `removeChannel()` khi rời phòng để giải phóng connection.
- **Nén payload Broadcast:** Mảng `leaderboard` chỉ gửi các trường tối thiểu (`mssv`, `name`, `avatar`, `score`, `streak`, `rank`).
