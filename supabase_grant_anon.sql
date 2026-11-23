-- ====================================================================
-- SCRIPT CẤP QUYỀN ĐỌC DỮ LIỆU CÔNG KHAI CHO ANON KEY (SUPABASE)
-- Dự án: Cổng Quản Lý Ban Học Thuật CLB Tin Học VNUF2
-- 
-- Cách dùng: Copy toàn bộ nội dung file này, mở Supabase Dashboard ->
-- "SQL Editor" -> Dán vào và bấm "RUN".
-- ====================================================================

-- 1. Cấp quyền truy cập Schema và Table cho vai trò 'anon' và 'authenticated'
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon, authenticated;

-- 2. Kích hoạt Supabase Realtime Replication (cho Đấu trường & Bảng điểm trực tiếp)
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE attendance_sessions, quizzes, quiz_results, realtime_quiz_rooms;
  EXCEPTION
    WHEN duplicate_object THEN
      RAISE NOTICE 'Bảng đã có trong publication supabase_realtime';
    WHEN undefined_object THEN
      RAISE NOTICE 'Publication supabase_realtime chưa tồn tại, bỏ qua';
  END;
END $$;

-- 3. Thông báo hoàn tất
SELECT 'ĐÃ CẤP QUYỀN SELECT THÀNH CÔNG CHO ANON VÀ AUTHENTICATED ROLE!' AS status;
