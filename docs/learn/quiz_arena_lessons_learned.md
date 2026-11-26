# Ghi Chú Kỹ Thuật Đấu Trường Realtime (Tóm Tắt)
> Các quy chuẩn kiến trúc và bài học thiết kế đã được chuẩn hóa vào **`.agents/skills/arena-25d-design-system/SKILL.md`** và **`docs/PROGRESS_DUAL_DB_REALTIME_ARENA.md`**.

- **Luồng đáp án phân tán:** Member tự `upsert` vào `realtime_quiz_answers` (`UNIQUE(room_id, question_index, mssv)`), lưu tạm `localStorage` khi lỗi mạng, trigger DB ân hạn `+2s`.
- **Chấm điểm & Presence:** Host chấm chuẩn qua `resolveQuestionCorrectIndex()`, đánh dấu `Offline` khi member rớt mạng giữa trận để không kẹt tự động lật đáp án.
- **Hiệu năng & Free Tier:** Chỉ dùng animation GPU (`transform`, `opacity`), cập nhật đếm ngược trực tiếp bằng `.textContent`, throttle reaction `3.5s` và không gửi broadcast thừa.
