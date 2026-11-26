-- ====================================================================
-- SUPABASE PRODUCTION ROW LEVEL SECURITY (RLS) POLICIES — SCHEMA V2.2
-- Dự án: Cổng Quản Lý Ban Học Thuật CLB Tin Học VNUF2
-- Phiên bản: 2.2 (Khớp 100% Schema v2.2 INT IDENTITY + BOOLEAN + ENUM + GAS Supabase JWT)
-- ====================================================================
-- Cơ chế JWT từ Google Apps Script (Service_Auth_Supabase.js):
--   Claims: { aud: 'authenticated', role: 'authenticated', sub: '<MSSV>',
--             mssv: '<MSSV>', user_role: 'admin' | 'member', iat, exp }
-- Script có tính idempotent (chạy lại nhiều lần an toàn).
-- ====================================================================

-- ====================================================================
-- 0. HÀM HỖ TRỢ ĐỌC JWT CLAIMS (STABLE HELPERS)
-- ====================================================================
CREATE OR REPLACE FUNCTION public.jwt_mssv()
RETURNS TEXT
LANGUAGE SQL
STABLE
AS $$
  SELECT UPPER(TRIM(COALESCE(
    NULLIF(auth.jwt()->>'mssv', ''),
    NULLIF(auth.jwt()->'app_metadata'->>'mssv', ''),
    CASE
      WHEN LOWER(COALESCE(auth.jwt()->>'email', '')) LIKE '%@bht.vnuf2.local'
      THEN SPLIT_PART(auth.jwt()->>'email', '@', 1)
      ELSE NULL
    END,
    ''
  )));
$$;

CREATE OR REPLACE FUNCTION public.jwt_is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT LOWER(TRIM(COALESCE(
    NULLIF(auth.jwt()->>'user_role', ''),
    NULLIF(auth.jwt()->'app_metadata'->>'user_role', ''),
    (SELECT role::text FROM public.members WHERE mssv = public.jwt_mssv() AND is_active = true LIMIT 1),
    ''
  ))) = 'admin';
$$;

-- ====================================================================
-- 1. THU HỒI QUYỀN GHI CỦA ROLE ANON & DỌN SẠCH POLICY CŨ
-- ====================================================================
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM anon;

-- Gỡ policy Dev Mode cũ
DROP POLICY IF EXISTS "Dev anon access campaigns" ON campaigns;
DROP POLICY IF EXISTS "Dev anon access gifts_catalog" ON gifts_catalog;
DROP POLICY IF EXISTS "Dev anon access members" ON members;
DROP POLICY IF EXISTS "Dev anon access attendance_sessions" ON attendance_sessions;
DROP POLICY IF EXISTS "Dev anon access session_attendees" ON session_attendees;
DROP POLICY IF EXISTS "Dev anon access member_wallets" ON member_wallets;
DROP POLICY IF EXISTS "Dev anon access coin_transactions" ON coin_transactions;
DROP POLICY IF EXISTS "Dev anon access member_gifts" ON member_gifts;
DROP POLICY IF EXISTS "Dev anon access tasks" ON tasks;
DROP POLICY IF EXISTS "Dev anon access submissions" ON submissions;
DROP POLICY IF EXISTS "Dev anon access documents" ON documents;
DROP POLICY IF EXISTS "Dev anon access quizzes" ON quizzes;
DROP POLICY IF EXISTS "Dev anon access quiz_results" ON quiz_results;
DROP POLICY IF EXISTS "Dev anon access absence_requests" ON absence_requests;
DROP POLICY IF EXISTS "Dev anon access realtime_quiz_rooms" ON realtime_quiz_rooms;
DROP POLICY IF EXISTS "Dev anon access realtime_quiz_answers" ON realtime_quiz_answers;
DROP POLICY IF EXISTS "Dev anon access system_configs" ON system_configs;

-- Gỡ policy Production cũ (nếu chạy lại script)
DROP POLICY IF EXISTS "Production read active campaigns" ON campaigns;
DROP POLICY IF EXISTS "Production admin all campaigns" ON campaigns;
DROP POLICY IF EXISTS "Production read gifts catalog" ON gifts_catalog;
DROP POLICY IF EXISTS "Production admin all gifts catalog" ON gifts_catalog;
DROP POLICY IF EXISTS "Production read members" ON members;
DROP POLICY IF EXISTS "Production admin all members" ON members;
DROP POLICY IF EXISTS "Production read attendance sessions" ON attendance_sessions;
DROP POLICY IF EXISTS "Production admin all attendance sessions" ON attendance_sessions;
DROP POLICY IF EXISTS "Production read session attendees" ON session_attendees;
DROP POLICY IF EXISTS "Production member insert own attendance" ON session_attendees;
DROP POLICY IF EXISTS "Production admin all session attendees" ON session_attendees;
DROP POLICY IF EXISTS "Production read member wallets" ON member_wallets;
DROP POLICY IF EXISTS "Production member update own wallet study" ON member_wallets;
DROP POLICY IF EXISTS "Production member insert own wallet" ON member_wallets;
DROP POLICY IF EXISTS "Production admin all member wallets" ON member_wallets;
DROP POLICY IF EXISTS "Production read coin transactions" ON coin_transactions;
DROP POLICY IF EXISTS "Production admin all coin transactions" ON coin_transactions;
DROP POLICY IF EXISTS "Production read member gifts" ON member_gifts;
DROP POLICY IF EXISTS "Production member insert own gift" ON member_gifts;
DROP POLICY IF EXISTS "Production member update own gift" ON member_gifts;
DROP POLICY IF EXISTS "Production admin all member gifts" ON member_gifts;
DROP POLICY IF EXISTS "Production read tasks" ON tasks;
DROP POLICY IF EXISTS "Production admin all tasks" ON tasks;
DROP POLICY IF EXISTS "Production read submissions" ON submissions;
DROP POLICY IF EXISTS "Production insert submission" ON submissions;
DROP POLICY IF EXISTS "Production member update own submission" ON submissions;
DROP POLICY IF EXISTS "Production admin all submissions" ON submissions;
DROP POLICY IF EXISTS "Production read documents" ON documents;
DROP POLICY IF EXISTS "Production admin all documents" ON documents;
DROP POLICY IF EXISTS "Production read quizzes" ON quizzes;
DROP POLICY IF EXISTS "Production admin all quizzes" ON quizzes;
DROP POLICY IF EXISTS "Production read quiz results" ON quiz_results;
DROP POLICY IF EXISTS "Production member insert quiz result" ON quiz_results;
DROP POLICY IF EXISTS "Production member update own quiz result" ON quiz_results;
DROP POLICY IF EXISTS "Production admin all quiz results" ON quiz_results;
DROP POLICY IF EXISTS "Production read absence requests" ON absence_requests;
DROP POLICY IF EXISTS "Production insert absence request" ON absence_requests;
DROP POLICY IF EXISTS "Production member cancel absence request" ON absence_requests;
DROP POLICY IF EXISTS "Production admin all absence requests" ON absence_requests;
DROP POLICY IF EXISTS "Production read realtime rooms" ON realtime_quiz_rooms;
DROP POLICY IF EXISTS "Production manage realtime rooms" ON realtime_quiz_rooms;
DROP POLICY IF EXISTS "Production admin all realtime rooms" ON realtime_quiz_rooms;
DROP POLICY IF EXISTS "Production read realtime answers" ON realtime_quiz_answers;
DROP POLICY IF EXISTS "Production member upsert realtime answers" ON realtime_quiz_answers;
DROP POLICY IF EXISTS "Production member update realtime answers" ON realtime_quiz_answers;
DROP POLICY IF EXISTS "Production admin all realtime answers" ON realtime_quiz_answers;
DROP POLICY IF EXISTS "Production read system configs" ON system_configs;
DROP POLICY IF EXISTS "Production admin all system configs" ON system_configs;

-- Kích hoạt RLS trên toàn bộ 16 bảng
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE gifts_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_attendees ENABLE ROW LEVEL SECURITY;
ALTER TABLE member_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE coin_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE member_gifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE absence_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE realtime_quiz_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE realtime_quiz_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_configs ENABLE ROW LEVEL SECURITY;

-- ====================================================================
-- 2. BẢO VỆ DỮ LIỆU NHẠY CẢM (PRIVACY GUARDS: ẨN PIN_CODE & EMAIL)
-- PostgreSQL: Table-level SELECT phải bị REVOKE trước khi GRANT từng cột an toàn
-- ====================================================================
REVOKE SELECT ON attendance_sessions FROM anon, authenticated;
GRANT SELECT (id, title, is_open, session_date, description, drive_folder_id, category_tag, location, created_at) ON attendance_sessions TO anon, authenticated;

REVOKE SELECT ON members FROM anon;
GRANT SELECT (mssv, full_name, class_name, department, role, is_active, gender, joined_at, created_at) ON members TO anon;

CREATE OR REPLACE FUNCTION public.get_admin_session_pins()
RETURNS TABLE(id INT, pin_code VARCHAR)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_caller_role TEXT := COALESCE(auth.jwt()->>'role', current_setting('request.jwt.claim.role', true), '');
BEGIN
    IF v_caller_role = 'authenticated' AND NOT public.jwt_is_admin() THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT s.id, s.pin_code
    FROM public.attendance_sessions s;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_admin_session_pins() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_session_pins() TO authenticated, service_role;

-- View công khai buổi sinh hoạt v2.2 (không lộ pin_code)
CREATE OR REPLACE VIEW v_public_sessions AS
SELECT
    id,
    title,
    is_open,
    session_date,
    description,
    drive_folder_id,
    category_tag,
    location,
    created_at
FROM attendance_sessions;

-- View công khai thành viên v2.2 (không lộ email)
CREATE OR REPLACE VIEW v_public_members AS
SELECT
    mssv,
    full_name,
    class_name,
    department,
    role,
    is_active,
    gender,
    joined_at,
    created_at
FROM members;

GRANT SELECT ON v_public_sessions TO anon, authenticated;
GRANT SELECT ON v_public_members TO anon, authenticated;

-- RPC tra cứu nhanh thông tin đăng nhập (chỉ trả email đã che ho***@gmail.com)
CREATE OR REPLACE FUNCTION public.lookup_login_member(p_mssv TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_mssv TEXT := upper(btrim(coalesce(p_mssv, '')));
    v_row RECORD;
    v_email TEXT;
    v_at_pos INT;
    v_masked TEXT := '';
    v_has_email BOOLEAN := FALSE;
BEGIN
    IF v_mssv = '' THEN
        RETURN jsonb_build_object('found', false);
    END IF;

    SELECT mssv, full_name, is_active, email
    INTO v_row
    FROM public.members
    WHERE mssv = v_mssv
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('found', false);
    END IF;

    v_email := lower(btrim(coalesce(v_row.email, '')));
    v_at_pos := position('@' in v_email);

    IF v_email <> '' AND v_at_pos > 1 THEN
        v_has_email := TRUE;
        IF v_at_pos > 3 THEN
            v_masked := substring(v_email from 1 for 2) || '***' || substring(v_email from v_at_pos);
        ELSE
            v_masked := '***' || substring(v_email from v_at_pos);
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'found', true,
        'mssv', v_row.mssv,
        'full_name', coalesce(v_row.full_name, ''),
        'is_active', coalesce(v_row.is_active, true),
        'has_email', v_has_email,
        'email_masked', v_masked
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.lookup_login_member(TEXT) TO anon, authenticated;

-- ====================================================================
-- 3. CHỐNG GIAN LẬN SỐ DƯ XU (ANTI-TAMPER TRIGGER TRÊN MEMBER_WALLETS)
-- Thành viên chỉ được sửa dữ liệu học tập (wrong_q_ids, bookmarked_q_ids, streak),
-- TUYỆT ĐỐI KHÔNG tự sửa trực tiếp coins_balance (bắt buộc qua RPC adjust_member_coins).
-- ====================================================================
CREATE OR REPLACE FUNCTION public.guard_wallet_coins_balance()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user = 'authenticated' AND NOT public.jwt_is_admin() THEN
    IF TG_OP = 'INSERT' AND COALESCE(NEW.coins_balance, 0) <> 0 THEN
      RAISE EXCEPTION 'Direct coins_balance insert is forbidden; use adjust_member_coins RPC';
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.coins_balance IS DISTINCT FROM OLD.coins_balance THEN
      RAISE EXCEPTION 'Direct coins_balance mutation is forbidden; use adjust_member_coins RPC';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_wallet_coins_balance ON member_wallets;
CREATE TRIGGER trg_guard_wallet_coins_balance
BEFORE INSERT OR UPDATE ON member_wallets
FOR EACH ROW EXECUTE FUNCTION public.guard_wallet_coins_balance();

-- 3b. Chống tự duyệt bài nộp & tự nâng điểm trắc nghiệm
CREATE OR REPLACE FUNCTION public.guard_submission_review()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_caller_role TEXT := COALESCE(auth.jwt()->>'role', current_setting('request.jwt.claim.role', true), '');
BEGIN
    IF v_caller_role = 'authenticated' AND NOT public.jwt_is_admin() THEN
        IF TG_OP = 'INSERT' THEN
            NEW.status := 'pending';
            NEW.feedback := NULL;
            NEW.submission_count := GREATEST(1, COALESCE(NEW.submission_count, 1));
        ELSIF TG_OP = 'UPDATE' THEN
            IF (NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'pending')
               OR (NEW.feedback IS DISTINCT FROM OLD.feedback) THEN
                RAISE EXCEPTION 'Only admin can review submissions';
            END IF;
            IF NEW.drive_file_id IS DISTINCT FROM OLD.drive_file_id
               OR NEW.file_name IS DISTINCT FROM OLD.file_name
               OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at THEN
                NEW.status := 'pending';
                NEW.submission_count := GREATEST(COALESCE(OLD.submission_count, 1) + 1, COALESCE(NEW.submission_count, 1));
            ELSIF COALESCE(NEW.submission_count, 1) < COALESCE(OLD.submission_count, 1) THEN
                NEW.submission_count := OLD.submission_count;
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_submission_review ON submissions;
CREATE TRIGGER trg_guard_submission_review
BEFORE INSERT OR UPDATE ON submissions
FOR EACH ROW EXECUTE FUNCTION public.guard_submission_review();

CREATE OR REPLACE FUNCTION public.guard_quiz_results_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_caller_role TEXT := COALESCE(auth.jwt()->>'role', current_setting('request.jwt.claim.role', true), '');
BEGIN
    IF v_caller_role = 'authenticated' AND NOT public.jwt_is_admin() THEN
        IF NEW.score < 0 OR NEW.score > 100 OR NEW.total_count <= 0 OR NEW.correct_count < 0 OR NEW.correct_count > NEW.total_count THEN
            RAISE EXCEPTION 'Invalid quiz result bounds';
        END IF;
        IF TG_OP = 'UPDATE' AND OLD.is_official = true AND NEW.score > OLD.score THEN
            IF NEW.score > LEAST(100, OLD.score + 10) THEN
                RAISE EXCEPTION 'Official quiz score increment exceeds allowed bonus';
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_quiz_results_integrity ON quiz_results;
CREATE TRIGGER trg_guard_quiz_results_integrity
BEFORE INSERT OR UPDATE ON quiz_results
FOR EACH ROW EXECUTE FUNCTION public.guard_quiz_results_integrity();

-- ====================================================================
-- 4. CẤP QUYỀN CƠ BẢN CHO ROLE AUTHENTICATED (RLS SẼ LỌC TỪNG DÒNG)
-- ====================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_member_coins(VARCHAR, INT, VARCHAR, VARCHAR, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_member_gift(VARCHAR, VARCHAR, VARCHAR) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_session_checkin(INT, VARCHAR, VARCHAR, checkin_method, TEXT) TO authenticated, service_role;

-- ====================================================================
-- 5. CHÍNH SÁCH RLS CHUẨN V2.2 CHO TOÀN BỘ 16 BẢNG
-- ====================================================================

-- 5.1. CAMPAIGNS
CREATE POLICY "Production read active campaigns"
ON campaigns FOR SELECT TO anon, authenticated
USING (is_active = true OR public.jwt_is_admin());

CREATE POLICY "Production admin all campaigns"
ON campaigns FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.2. GIFTS_CATALOG
CREATE POLICY "Production read gifts catalog"
ON gifts_catalog FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Production admin all gifts catalog"
ON gifts_catalog FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.3. MEMBERS (v2.2: is_active BOOLEAN)
CREATE POLICY "Production read members"
ON members FOR SELECT TO anon, authenticated
USING (is_active = true OR public.jwt_is_admin() OR public.jwt_mssv() = mssv);

CREATE POLICY "Production admin all members"
ON members FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.4. ATTENDANCE_SESSIONS (v2.2: is_open BOOLEAN, drive_folder_id)
CREATE POLICY "Production read attendance sessions"
ON attendance_sessions FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Production admin all attendance sessions"
ON attendance_sessions FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.5. SESSION_ATTENDEES (Member điểm danh qua RPC record_session_checkin)
CREATE POLICY "Production read session attendees"
ON session_attendees FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Production member insert own attendance"
ON session_attendees FOR INSERT TO authenticated
WITH CHECK (public.jwt_mssv() = mssv);

CREATE POLICY "Production admin all session attendees"
ON session_attendees FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.6. MEMBER_WALLETS (Member chỉ sửa dữ liệu ôn luyện của chính mình, coins bị khóa bởi trigger)
CREATE POLICY "Production read member wallets"
ON member_wallets FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Production member insert own wallet"
ON member_wallets FOR INSERT TO authenticated
WITH CHECK (public.jwt_mssv() = mssv);

CREATE POLICY "Production member update own wallet study"
ON member_wallets FOR UPDATE TO authenticated
USING (public.jwt_mssv() = mssv)
WITH CHECK (public.jwt_mssv() = mssv);

CREATE POLICY "Production admin all member wallets"
ON member_wallets FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.7. COIN_TRANSACTIONS (Ghi độc quyền qua RPC adjust_member_coins SECURITY DEFINER)
CREATE POLICY "Production read coin transactions"
ON coin_transactions FOR SELECT TO authenticated
USING (public.jwt_mssv() = mssv OR public.jwt_is_admin());

CREATE POLICY "Production admin all coin transactions"
ON coin_transactions FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.8. MEMBER_GIFTS (v2.2: ENUM status 'active'|'used'|'expired'|'revoked')
CREATE POLICY "Production read member gifts"
ON member_gifts FOR SELECT TO authenticated
USING (public.jwt_mssv() = mssv OR public.jwt_is_admin());

CREATE POLICY "Production member insert own gift"
ON member_gifts FOR INSERT TO authenticated
WITH CHECK (public.jwt_mssv() = mssv);

CREATE POLICY "Production member update own gift"
ON member_gifts FOR UPDATE TO authenticated
USING (public.jwt_mssv() = mssv)
WITH CHECK (public.jwt_mssv() = mssv);

CREATE POLICY "Production admin all member gifts"
ON member_gifts FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.9. TASKS (v2.2: is_open BOOLEAN)
CREATE POLICY "Production read tasks"
ON tasks FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Production admin all tasks"
ON tasks FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.10. SUBMISSIONS
CREATE POLICY "Production read submissions"
ON submissions FOR SELECT TO authenticated
USING (public.jwt_mssv() = mssv OR public.jwt_is_admin());

CREATE POLICY "Production insert submission"
ON submissions FOR INSERT TO authenticated
WITH CHECK (public.jwt_mssv() = mssv);

CREATE POLICY "Production member update own submission"
ON submissions FOR UPDATE TO authenticated
USING (public.jwt_mssv() = mssv)
WITH CHECK (public.jwt_mssv() = mssv);

CREATE POLICY "Production admin all submissions"
ON submissions FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.11. DOCUMENTS
CREATE POLICY "Production read documents"
ON documents FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Production admin all documents"
ON documents FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.12. QUIZZES (v2.2: ENUM status 'draft'|'open'|'closed' viết thường)
CREATE POLICY "Production read quizzes"
ON quizzes FOR SELECT TO anon, authenticated
USING (status IN ('open', 'closed') OR public.jwt_is_admin());

CREATE POLICY "Production admin all quizzes"
ON quizzes FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.13. QUIZ_RESULTS
CREATE POLICY "Production read quiz results"
ON quiz_results FOR SELECT TO anon, authenticated
USING (is_official = true OR public.jwt_mssv() = mssv OR public.jwt_is_admin());

CREATE POLICY "Production member insert quiz result"
ON quiz_results FOR INSERT TO authenticated
WITH CHECK (public.jwt_mssv() = mssv);

CREATE POLICY "Production member update own quiz result"
ON quiz_results FOR UPDATE TO authenticated
USING (public.jwt_mssv() = mssv)
WITH CHECK (public.jwt_mssv() = mssv);

CREATE POLICY "Production admin all quiz results"
ON quiz_results FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.14. ABSENCE_REQUESTS (v2.2: ENUM status 'pending'|'approved'|'rejected'|'cancelled')
CREATE POLICY "Production read absence requests"
ON absence_requests FOR SELECT TO authenticated
USING (public.jwt_mssv() = mssv OR public.jwt_is_admin());

CREATE POLICY "Production insert absence request"
ON absence_requests FOR INSERT TO authenticated
WITH CHECK (public.jwt_mssv() = mssv);

CREATE POLICY "Production member cancel absence request"
ON absence_requests FOR UPDATE TO authenticated
USING (public.jwt_mssv() = mssv AND status = 'pending')
WITH CHECK (public.jwt_mssv() = mssv AND status = 'cancelled');

CREATE POLICY "Production admin all absence requests"
ON absence_requests FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.15. REALTIME_QUIZ_ROOMS
CREATE POLICY "Production read realtime rooms"
ON realtime_quiz_rooms FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Production admin all realtime rooms"
ON realtime_quiz_rooms FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.15b. REALTIME_QUIZ_ANSWERS (Member tự upsert trong hạn + 2s đệm; Admin toàn quyền)
CREATE POLICY "Production read realtime answers"
ON realtime_quiz_answers FOR SELECT TO anon, authenticated
USING (
  public.jwt_mssv() = mssv
  OR public.jwt_is_admin()
  OR EXISTS (
    SELECT 1 FROM realtime_quiz_rooms r
    WHERE r.id = room_id AND r.phase IN ('REVEAL', 'LEADERBOARD', 'PODIUM')
  )
);

CREATE POLICY "Production member upsert realtime answers"
ON realtime_quiz_answers FOR INSERT TO authenticated
WITH CHECK (
  public.jwt_mssv() = mssv
  AND EXISTS (
    SELECT 1 FROM realtime_quiz_rooms r
    WHERE r.id = room_id
      AND r.phase IN ('QUESTION', 'REVEAL')
      AND (r.question_ends_at IS NULL OR now() <= r.question_ends_at + INTERVAL '5 seconds')
  )
);

CREATE POLICY "Production member update realtime answers"
ON realtime_quiz_answers FOR UPDATE TO authenticated
USING (public.jwt_mssv() = mssv)
WITH CHECK (
  public.jwt_mssv() = mssv
  AND EXISTS (
    SELECT 1 FROM realtime_quiz_rooms r
    WHERE r.id = room_id
      AND r.phase IN ('QUESTION', 'REVEAL')
      AND (r.question_ends_at IS NULL OR now() <= r.question_ends_at + INTERVAL '5 seconds')
  )
);

CREATE POLICY "Production admin all realtime answers"
ON realtime_quiz_answers FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- 5.16. SYSTEM_CONFIGS
CREATE POLICY "Production read system configs"
ON system_configs FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Production admin all system configs"
ON system_configs FOR ALL TO authenticated
USING (public.jwt_is_admin())
WITH CHECK (public.jwt_is_admin());

-- ====================================================================
-- 6. TOÀN QUYỀN CHO SERVICE_ROLE (BACKEND SYSTEM & COLD BACKUP)
-- ====================================================================
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;

-- ====================================================================
-- 7. BẬT SUPABASE REALTIME POSTGRES_CHANGES CHO 7 BẢNG NÓNG
-- ====================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY[
      'attendance_sessions',
      'quizzes',
      'tasks',
      'session_attendees',
      'submissions',
      'absence_requests',
      'quiz_results'
    ] LOOP
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END $$;
