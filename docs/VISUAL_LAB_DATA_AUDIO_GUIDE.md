# HƯỚNG DẪN CẤU TRÚC DATA & AUDIO PHÒNG LAB (`VISUAL_LAB_DATA_AUDIO_GUIDE`)
> Tài liệu tham chiếu nhanh cấu trúc bài học JSON, Audio Tour và đồng bộ DB (≤ 50 dòng).

## 1. Quy Ước Thư Mục & Đặt Tên File (Bắt Buộc Khớp `lesson_id`)
- **JSON bài học tĩnh:** `frontend/data/visual-lab/<lesson_id>.json` + khai báo trong `index.json` và `DEFAULT_VISUAL_LAB_CATALOG` (`frontend/services/visualLabLessons.js`).
- **Audio thuyết minh:** `frontend/assets/audio/<lesson_id>-tour.mp3` (ví dụ `web-00-request-lifecycle-tour.mp3`, `web-03-flexbox-responsive-tour.mp3`).
- **Script sinh Audio chuẩn:** `video_production/generate_web00_audio_tour.py` (1 bài) hoặc `generate_all_web_audio_tours.py` (hàng loạt).

## 2. Cấu Trúc JSON Bài Học 3 Chế Độ & Media Lazy-Load
```json
{
  "lesson_id": "web-00-request-lifecycle",
  "title": "Bài 1: ...",
  "total_coins": 30,
  "pdf_url": "https://drive.google.com/file/d/<FILE_ID>/view",
  "audio_tour": {
    "url": "./assets/audio/<lesson_id>-tour.mp3",
    "cues": [
      { "time_sec": 0.0, "caption": "Mở đầu", "mode": "learn", "step_index": 0 },
      { "time_sec": 22.49, "caption": "Mở Sổ tay", "mode": "learn", "step_index": 1, "detail_node_id": "node_dns", "detail_page_idx": 0 },
      { "time_sec": 39.96, "caption": "Đóng Sổ tay", "mode": "learn", "step_index": 2, "detail_open": false }
    ]
  },
  "modes": { "learn": { "scene": {}, "steps": [] }, "practice": { "steps": [] }, "design_lab": { "steps": [] } }
}
```
- **Hiệu năng:** `<audio preload="none">` và `<iframe loading="lazy">` chỉ tải khi bấm nút; modal PDF ẩn bằng `.hidden` để giữ cache lần mở sau.

## 3. Quy Chuẩn Sinh Audio (VieNeu-TTS v3 Turbo + FFmpeg)
- Bắt buộc gọi `tts.infer(text, voice="Ngọc Huyền", style="tu_nhien")` và ghi WAV bằng **`tts.sample_rate`** (`48000 Hz`, cấm ghi cứng `24000 Hz`).
- Chuẩn hóa tốc độ `atempo=1.15`, khoảng nghỉ `0.35s` giữa các cue, xuất MP3 mono **`-b:a 96k`** (`~500–900 KB`, `< 90s`).

## 4. Đồng Bộ GitHub Static ↔ Supabase DB (`lab_problems`)
- **Cây 3 tầng:** `Chuyên đề (Web/SQL) → Buổi học thật (attendance_sessions) → Các bài Lab (lab_problems.session_id)`.
- **Thứ tự & Sửa trực quan:** Admin gắn/sắp thứ tự (`sort_order`) và sửa trực quan lưu vào `lab_problems.starter_code.visual_lab_lesson`.
- **Live Override:** `ensureVisualLabLessonLoaded()` ưu tiên bản sửa từ Supabase, tự ghép lại `audio_tour` và `pdf_url` từ JSON tĩnh nếu bản DB chưa có.

## 5. Quy Trình Nghiệm Thu Trước Khi Đẩy Code
1. Chạy `npm run stamp:version` (cập nhật `?v=...` phá cache GitHub Pages).
2. Chạy `npm run verify` đạt **100% PASSED** (`test_core.mjs` + `test_audit_v22.mjs`).
