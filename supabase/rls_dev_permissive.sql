-- ====================================================================
-- SUPABASE DEV SANDBOX PERMISSIVE RLS (CHỈ DÙNG CHO MÔI TRƯỜNG THỬ NGHIỆM)
-- ⚠️ CẢNH BÁO: KHÔNG CHẠY FILE NÀY TRÊN PRODUCTION!
-- Trước khi Golive, bắt buộc chạy lại: supabase/02_rls_policies.sql
-- ====================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'campaigns', 'gifts_catalog', 'members', 'attendance_sessions',
    'session_attendees', 'member_wallets', 'coin_transactions', 'member_gifts',
    'tasks', 'submissions', 'documents', 'quizzes', 'quiz_results',
    'absence_requests', 'realtime_quiz_rooms', 'realtime_quiz_answers', 'system_configs',
    'lab_problems', 'lab_submissions', 'vlab_lesson_progress'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Dev anon access %s" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "Dev anon access %s" ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;
