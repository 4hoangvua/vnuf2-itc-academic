# TỔNG HỢP TIẾN ĐỘ & KIẾN TRÚC ĐẤU TRƯỜNG REALTIME
> **Trạng thái hiện tại:** Hoàn tất kiến trúc Supabase V2.2 SSOT + Đấu trường Lớp học 2.5D VNUF2 + Gia cố mạng Wi-Fi yếu & Hạn mức Supabase Free.

## 1. Các Giai Đoạn Đã Hoàn Thành
| Giai đoạn | Trọng tâm đã hoàn thiện |
| :--- | :--- |
| **Phase 1: Supabase V2.2 SSOT** | Chuẩn hóa 100% `snake_case`, `INT` PK, `BOOLEAN`, `ENUM` chữ thường; gỡ bỏ `apiMappers.js`, tách 100% CRUD lên Supabase, giữ GAS làm Utility Gateway (OTP Gmail, Drive, Bulk Email). |
| **Phase 2: Đấu trường Realtime** | Phòng thi 2D/2.5D đồng bộ qua Supabase Broadcast & Presence, bảng điểm trực tiếp, âm thanh Web Audio thuần (`utils/sound.js`), chốt thưởng Xu `ARENA_REWARD`. |
| **Phase 3: Giảng đường 2.5D VNUF2** | Full-viewport `100vw×100vh`, Camera Pan/Zoom/Fit (`arenaCamera.js`), 3 dãy bàn + 2 lối đi + cây xanh VNUF2, MC Thầy Gấu & 5 linh vật đồng phục VNUF2, Màn chiếu mộc mạc không cắt chữ, Bục Podium 3 bậc có animation, Sidebar BXH tự mở 12s (0 re-render, ghim hạng > 50 SV). |
| **Phase 4: Wi-Fi Yếu & Supabase Free** | Member tự `upsert` `realtime_quiz_answers` kèm hàng đợi `localStorage` + retry, trigger `+2s` grace period, F5/reconnect nhảy đúng câu, RPC nguyên tử `finalize_arena_room`, throttle reaction `3.5s` & gộp broadcast chống vượt 100 msg/s. |
| **Phase 5: Gia Cố Bảo Mật & Kiến Trúc Modular** | Khóa RPC `SECURITY DEFINER` + ẩn `pin_code` + trigger `submissions`/`quiz_results` (`supabase/migrations/20261126_phase1_security_hardening.sql`), chuẩn hóa Cloudflare Pages (`_headers`, `stamp-version.mjs`), tách CSS 4 tầng + `memberArenaClient.js` + `memberNotifications.js` + `modules/actions/`. |
| **Phase 6: Phòng Lab Trực Quan (Visual Lab P1)** | Nhúng 2 cột theo buổi học (không đổi DB), Studio full-screen 3 mode (`Học trực quan · Thực hành · Thử nghiệm`), Persistent Isometric Engine (`scene_canvas` 1/2 chiều, song song, PK–FK), bài mẫu Web + SQL, Realtime Broadcast & vá `JwtSignerError` (`docs/VISUAL_LAB_GUIDE_AND_PROGRESS.md`). |

## 2. Bài Học Kỹ Thuật Cốt Lõi (Cấm Tái Phạm)
- **Không re-render toàn sân khấu theo timer 1 giây:** Đếm ngược đồng hồ câu hỏi và đếm ngược Sidebar BXH chỉ cập nhật `.textContent` cục bộ trên DOM.
- **Tối ưu Supabase Free Realtime:** Không phát broadcast phụ cho auto-open/close BXH (gộp `autoLeaderboardSec` vào `ARENA_ANSWER_REVEAL`), bắt buộc throttle reaction phía Member (`>= 3.5s`) và nén payload `leaderboard`.
- **Chấm điểm chuẩn phía Host:** Luôn dùng `resolveQuestionCorrectIndex()` hỗ trợ cả chỉ số `0..3` và ký tự `'A'..'D'`; giữ nhãn `Offline` cho thành viên rớt mạng giữa trận để không làm kẹt auto-reveal.
- **Quy chuẩn mở rộng:** Xem chi tiết tại `.agents/skills/arena-25d-design-system/SKILL.md`.

## 3. Hướng Phát Triển Kế Tiếp
1. **Client-side Code Lab (Đã lập kế hoạch):** Xem đặc tả chi tiết tại [PLAN_PHASE3_CODE_LAB.md](file:///d:/CLB/docs/PLAN_PHASE3_CODE_LAB.md) (Web Lab `iframe sandbox`, SQL Lab `sql.js`, Python Lab `Pyodide` Web Worker).
2. **Triển khai Cloudflare Pages (Sẵn sàng):** Xuất bản tĩnh thư mục `frontend/` với Build command `npm run build:cf`.
