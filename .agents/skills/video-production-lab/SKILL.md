---
name: video-production-lab
description: Quy trình chuẩn sản xuất video giới thiệu & Audio-Guided Tour đồng bộ mô phỏng cho Phòng Lab Trực Quan VNUF2 (VieNeu-TTS v3 Turbo + Playwright Screen Recorder + FFmpeg Merger). Dùng bất cứ khi nào người dùng yêu cầu quay video giới thiệu buổi học, tạo audio thuyết minh tự động chạy mô phỏng, hoặc đóng gói hướng dẫn Phòng Lab.
---

# QUY TRÌNH SẢN XUẤT VIDEO & AUDIO TOUR PHÒNG LAB (`video-production-lab`)

Pipeline tự động hóa 100% nằm trong `video_production/`, đảm bảo đồng bộ hình–tiếng chính xác theo từng giây (`time_sec`).

## 1. Quy chuẩn Sinh Giọng Đọc VieNeu-TTS v3 Turbo (Bắt buộc)
- **Mô hình & Tham số chuẩn:**
  - `tts = Vieneu(mode="v3turbo", device="cpu", backend="onnx", precision="int8")`
  - Gọi trực tiếp: `audio = tts.infer(text, voice="Ngọc Huyền", style="tu_nhien")`
  - **CẤM ghi cứng `24000 Hz`** hoặc truyền object `get_preset_voice(...)` (sẽ làm lệch cao độ thành giọng trầm/nam và rè). Luôn dùng đúng **`tts.sample_rate`** (`48000 Hz`) khi ghi WAV (`sf.write(raw_wav, audio, tts.sample_rate)`).
- **Chuẩn hóa âm thanh (nhanh, gọn, không méo tiếng):**
  - Dùng `ffmpeg` tăng tốc nhẹ **`atempo=1.15`**, tần số **`-ar 48000 -ac 1`**.
  - Nếu xuất **WAV** (để ghép video): lưu vào `video_production/cues_<tên>/`.
  - Nếu xuất **MP3** (cho Audio Tour trên Web): nối bằng `ffmpeg concat` (khoảng nghỉ `0.35s` giữa các cue) và nén **`-c:a libmp3lame -b:a 96k`** để giọng trong trẻo, không rè, dung lượng nhẹ (`< 1.2 MB` cho ~70–90 giây).
- **Quy tắc lời thoại:**
  - Tiếng Việt bình dân, dễ hiểu cho người không chuyên; viết rõ từ khó đọc (`"HTML5"`, `"CSS3"`, `"API"`, `"HTTP 200 OK"`, `"ngày 3 tháng 12"`).
  - Không nhắc nội dung thời vụ (sinh nhật...) trong lời thoại kỹ thuật.

## 2. Kịch bản Chuẩn các Bước Mô Phỏng (Audio-Guided Tour & Video)
Mỗi bài Phòng Lab khi làm **Audio Tour (`🎧 Nghe giới thiệu`)** hoặc **Video hướng dẫn** đi theo đúng trình tự sau:
1. **Mở đầu (`step_index: 0`):** Giới thiệu mục tiêu bài học bằng ngôn ngữ đời thường.
2. **Diễn giải từng bước `Học trực quan` (`mode: "learn"`):** Đi lần lượt qua các bước `step_index` 0 → cuối; không nhảy cóc.
3. **Mở Sổ tay chi tiết khối (`detail_node_id`):** Chọn 1 khối trọng tâm đang hiển thị, tự mở Sổ tay (`detail_page_idx: 0` — *1. Bản chất*), sau đó chuyển sang tab tiếp theo (`detail_page_idx: 1` — *2. Dòng chảy & Ví dụ*), rồi đóng Sổ tay (`detail_open: false`) trước khi sang bước kế tiếp.
4. **Tổng kết & Mời thực hành:** Ở bước cuối `Học trực quan`, nhắc sinh viên chuyển sang tab **Thực hành** (ghép code/chấm điểm nhận Xu) và tab **Thử nghiệm** (tự chỉnh thông số).
- *(Với Video MP4 đầy đủ, quay thêm thao tác thật ở tab **Thực hành** và tab **Thử nghiệm** theo các selector bên dưới).*

## 3. Tích hợp Audio-Guided Tour lên Web (0 KB lúc tải trang)
- **Đặt file MP3 tại GitHub Pages:** `frontend/assets/audio/<lesson_id>-tour.mp3` (tham khảo script chuẩn: `video_production/generate_web00_audio_tour.py`).
- **Khai báo trong `frontend/data/visual-lab/<lesson_id>.json`:**
  ```json
  "audio_tour": {
    "url": "./assets/audio/<lesson_id>-tour.mp3",
    "cues": [
      { "time_sec": 0.0, "caption": "Mô tả ngắn", "mode": "learn", "step_index": 0 },
      { "time_sec": 22.49, "caption": "Mở Sổ tay khối", "mode": "learn", "step_index": 1, "detail_node_id": "node_dns", "detail_page_idx": 0 },
      { "time_sec": 32.03, "caption": "Xem tab Dòng chảy", "mode": "learn", "step_index": 1, "detail_node_id": "node_dns", "detail_page_idx": 1 },
      { "time_sec": 39.96, "caption": "Đóng Sổ tay & sang bước 3", "mode": "learn", "step_index": 2, "detail_open": false }
    ]
  }
  ```
- Sau khi gắn `audio_tour`, chạy `npm run verify` để đảm bảo JSON hợp lệ 100%.

## 4. Quay Màn Hình & Ghép Video MP4 (Playwright + FFmpeg)
- **Môi trường quay:** Chạy server tĩnh cục bộ (`python -m http.server 3000`) và mở `http://localhost:3000/frontend/?dev=1&mock=true` ở viewport `1280×720` (hoặc `1920×1080`).
- **Đăng nhập nhanh chế độ Mock:** Điền MSSV `2351120015` vào `#input-login-mssv`, mật khẩu `123456` vào `#input-login-password`, bấm `#form-password-login button[type="submit"]`.
- **Selector chuẩn trong Phòng Lab:** Chuyển bài (`button[data-lesson-id='...']`), chuyển mode (`.js-dts-mode-btn[data-mode='...']`), chuyển bước (`.js-vlab-next-btn` hoặc `button[data-step-idx='...']`), mở sổ tay khối (`.js-scene-node[data-node-id='...']` + `ArrowRight` / `Escape`).
- **Đồng bộ & Xuất bản:** Đọc `duration_sec` từ `*_cues.json`, bù thời gian chờ `max(0, duration_sec - elapsed + delay)` để không đè cảnh; ghép FFmpeg (`adelay`, `amix=inputs=N:normalize=0`, `30 fps`, `1920×1080`, `libx264`, `yuv420p`, `aac 192k`) xuất ra `video_production/FINAL_<TÊN>_VIDEO.mp4` và dọn file tạm.
