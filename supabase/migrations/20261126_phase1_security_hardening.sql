-- ====================================================================
-- MIGRATION: PHASE 1 SECURITY HARDENING (RPC + COLUMN PRIVACY + TRIGGERS)
-- Dự án: Cổng Quản Lý Ban Học Thuật - CLB Tin Học VNUF2
-- Ngày: 2026-11-26 (Idempotent)
-- ====================================================================

-- 1. Gia cố adjust_member_coins: Xác thực caller qua auth.jwt()->>'role' + jwt_mssv() + jwt_is_admin()
CREATE OR REPLACE FUNCTION public.adjust_member_coins(
    p_mssv VARCHAR,
    p_amount INT,
    p_type VARCHAR DEFAULT 'COIN_ADJUST',
    p_ref_id VARCHAR DEFAULT NULL,
    p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_mssv VARCHAR := UPPER(TRIM(COALESCE(p_mssv, '')));
    v_caller_role TEXT := COALESCE(auth.jwt()->>'role', current_setting('request.jwt.claim.role', true), '');
    v_caller_mssv TEXT := public.jwt_mssv();
    v_is_admin BOOLEAN := public.jwt_is_admin();
    v_type VARCHAR := UPPER(TRIM(COALESCE(p_type, 'COIN_ADJUST')));
    v_session_id INT;
    v_current_balance INT := 0;
    v_new_balance INT := 0;
    v_tx_id INT;
BEGIN
    IF v_caller_role = 'authenticated' AND NOT v_is_admin THEN
        IF v_caller_mssv = '' OR v_mssv <> v_caller_mssv THEN
            RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN', 'message', 'Không được phép điều chỉnh Xu của thành viên khác');
        END IF;

        IF v_type = 'VOUCHER_REDEEM' AND p_amount < 0 THEN
            NULL;
        ELSIF v_type = 'ATTENDANCE_CHECKIN' AND p_amount = 10 THEN
            v_session_id := NULLIF(regexp_replace(COALESCE(p_ref_id, ''), '\D', '', 'g'), '')::INT;
            IF v_session_id IS NULL OR NOT EXISTS (
                SELECT 1 FROM public.session_attendees WHERE session_id = v_session_id AND mssv = v_mssv
            ) THEN
                RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN', 'message', 'Chưa ghi nhận điểm danh hợp lệ cho buổi học này');
            END IF;
            IF EXISTS (
                SELECT 1 FROM public.coin_transactions
                WHERE mssv = v_mssv AND transaction_type = 'ATTENDANCE_CHECKIN' AND reference_id = COALESCE(p_ref_id, '')
            ) THEN
                RETURN jsonb_build_object('success', false, 'error', 'ALREADY_REWARDED', 'message', 'Đã nhận thưởng Xu điểm danh buổi này trước đó');
            END IF;
        ELSIF v_type = 'WEEKLY_QUEST_REWARD' AND p_amount BETWEEN 1 AND 200 THEN
            IF EXISTS (
                SELECT 1 FROM public.coin_transactions
                WHERE mssv = v_mssv
                  AND transaction_type = 'WEEKLY_QUEST_REWARD'
                  AND COALESCE(reference_id, 'WEEKLY_QUESTS') = COALESCE(NULLIF(p_ref_id, ''), 'WEEKLY_QUESTS')
                  AND date_trunc('week', created_at) = date_trunc('week', now())
            ) THEN
                RETURN jsonb_build_object('success', false, 'error', 'ALREADY_REWARDED', 'message', 'Đã nhận thưởng nhiệm vụ tuần này rồi');
            END IF;
        ELSE
            RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN', 'message', 'Không đủ quyền điều chỉnh số dư Xu');
        END IF;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.members WHERE mssv = v_mssv) THEN
        RETURN jsonb_build_object('success', false, 'error', 'MEMBER_NOT_FOUND', 'message', 'Không tìm thấy MSSV: ' || v_mssv);
    END IF;

    INSERT INTO public.member_wallets (mssv, coins_balance, streak_days, last_active_date)
    VALUES (v_mssv, 0, 0, CURRENT_DATE)
    ON CONFLICT (mssv) DO NOTHING;

    SELECT coins_balance INTO v_current_balance
    FROM public.member_wallets
    WHERE mssv = v_mssv
    FOR UPDATE;

    v_new_balance := v_current_balance + p_amount;
    IF v_new_balance < 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'INSUFFICIENT_COINS', 'message', 'Số dư xu không đủ');
    END IF;

    UPDATE public.member_wallets
    SET coins_balance = v_new_balance, updated_at = now()
    WHERE mssv = v_mssv;

    INSERT INTO public.coin_transactions (mssv, amount, transaction_type, reference_id, note)
    VALUES (v_mssv, p_amount, v_type, p_ref_id, p_note)
    RETURNING id INTO v_tx_id;

    RETURN jsonb_build_object(
        'success', true,
        'mssv', v_mssv,
        'previous_balance', v_current_balance,
        'new_balance', v_new_balance,
        'amount', p_amount,
        'transaction_id', v_tx_id
    );
END;
$$;

-- 2. Gia cố claim_member_gift: Member chỉ nhận quà cho chính mình
CREATE OR REPLACE FUNCTION public.claim_member_gift(
    p_mssv VARCHAR,
    p_gift_id VARCHAR,
    p_claim_code VARCHAR DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_mssv VARCHAR := UPPER(TRIM(COALESCE(p_mssv, '')));
    v_caller_role TEXT := COALESCE(auth.jwt()->>'role', current_setting('request.jwt.claim.role', true), '');
    v_caller_mssv TEXT := public.jwt_mssv();
    v_gift RECORD;
    v_code VARCHAR;
    v_new_id INT;
BEGIN
    IF v_caller_role = 'authenticated' AND NOT public.jwt_is_admin() THEN
        IF v_caller_mssv = '' OR v_mssv <> v_caller_mssv THEN
            RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN', 'message', 'Không được phép nhận quà thay thành viên khác');
        END IF;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.members WHERE mssv = v_mssv) THEN
        RETURN jsonb_build_object('success', false, 'error', 'MEMBER_NOT_FOUND', 'message', 'Không tìm thấy MSSV: ' || v_mssv);
    END IF;

    SELECT * INTO v_gift FROM public.gifts_catalog WHERE gift_id = p_gift_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'GIFT_NOT_FOUND', 'message', 'Mã quà tặng không tồn tại');
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.member_gifts
        WHERE mssv = v_mssv
          AND gift_id = p_gift_id
          AND campaign_id IS NOT DISTINCT FROM v_gift.campaign_id
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'ALREADY_CLAIMED', 'message', 'Thành viên đã nhận quà này trước đó');
    END IF;

    IF p_claim_code IS NULL OR TRIM(p_claim_code) = '' THEN
        v_code := 'GIFT-' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT || CLOCK_TIMESTAMP()::TEXT) FROM 1 FOR 8));
    ELSE
        v_code := UPPER(TRIM(p_claim_code));
    END IF;

    INSERT INTO public.member_gifts (mssv, gift_id, campaign_id, claim_code, status)
    VALUES (v_mssv, p_gift_id, v_gift.campaign_id, v_code, 'active')
    RETURNING id INTO v_new_id;

    RETURN jsonb_build_object(
        'success', true,
        'id', v_new_id,
        'mssv', v_mssv,
        'gift_id', p_gift_id,
        'gift_name', v_gift.gift_name,
        'claim_code', v_code,
        'status', 'active'
    );
END;
$$;

-- 3. Gia cố record_session_checkin: Hỗ trợ p_session_id NULL (Quick PIN) & chặn member dùng admin_manual
CREATE OR REPLACE FUNCTION public.record_session_checkin(
    p_session_id INT DEFAULT NULL,
    p_mssv VARCHAR DEFAULT NULL,
    p_pin VARCHAR DEFAULT NULL,
    p_method checkin_method DEFAULT 'pin',
    p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_mssv VARCHAR := UPPER(TRIM(COALESCE(p_mssv, '')));
    v_caller_role TEXT := COALESCE(auth.jwt()->>'role', current_setting('request.jwt.claim.role', true), '');
    v_caller_mssv TEXT := public.jwt_mssv();
    v_is_admin BOOLEAN := public.jwt_is_admin();
    v_method checkin_method := COALESCE(p_method, 'pin');
    v_session RECORD;
BEGIN
    IF v_caller_role = 'authenticated' AND NOT v_is_admin THEN
        IF v_caller_mssv = '' OR v_mssv <> v_caller_mssv THEN
            RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN', 'message', 'Không được phép điểm danh hộ thành viên khác');
        END IF;
        IF v_method <> 'pin' THEN
            RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN', 'message', 'Thành viên chỉ được điểm danh bằng mã PIN');
        END IF;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.members WHERE mssv = v_mssv) THEN
        RETURN jsonb_build_object('success', false, 'error', 'MEMBER_NOT_FOUND', 'message', 'MSSV không tồn tại');
    END IF;

    IF p_session_id IS NOT NULL THEN
        SELECT * INTO v_session FROM public.attendance_sessions WHERE id = p_session_id;
    ELSE
        SELECT * INTO v_session
        FROM public.attendance_sessions
        WHERE is_open = true
          AND TRIM(COALESCE(pin_code, '')) <> ''
          AND TRIM(pin_code) = TRIM(COALESCE(p_pin, ''))
        ORDER BY session_date DESC
        LIMIT 1;
    END IF;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', CASE WHEN p_session_id IS NULL THEN 'INVALID_PIN' ELSE 'SESSION_NOT_FOUND' END, 'message', 'Mã PIN không đúng hoặc buổi sinh hoạt không tồn tại');
    END IF;

    IF NOT v_session.is_open AND v_method <> 'admin_manual' THEN
        RETURN jsonb_build_object('success', false, 'error', 'SESSION_CLOSED', 'message', 'Phiên điểm danh hiện đang đóng');
    END IF;

    IF v_method = 'pin' AND COALESCE(v_session.pin_code, '') <> '' THEN
        IF p_pin IS NULL OR TRIM(p_pin) <> TRIM(v_session.pin_code) THEN
            RETURN jsonb_build_object('success', false, 'error', 'INVALID_PIN', 'message', 'Mã PIN điểm danh không chính xác');
        END IF;
    END IF;

    IF EXISTS (SELECT 1 FROM public.session_attendees WHERE session_id = v_session.id AND mssv = v_mssv) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'ALREADY_CHECKED_IN',
            'session_id', v_session.id,
            'title', v_session.title,
            'message', 'Thành viên đã điểm danh buổi này rồi'
        );
    END IF;

    INSERT INTO public.session_attendees (session_id, mssv, method, note)
    VALUES (v_session.id, v_mssv, v_method, p_note);

    RETURN jsonb_build_object(
        'success', true,
        'session_id', v_session.id,
        'title', v_session.title,
        'mssv', v_mssv,
        'method', v_method,
        'message', 'Điểm danh thành công'
    );
END;
$$;

-- 4. Gia cố finalize_arena_room: Chỉ Admin hoặc service_role được chốt điểm
CREATE OR REPLACE FUNCTION public.finalize_arena_room(p_room_id INT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_caller_role TEXT := COALESCE(auth.jwt()->>'role', current_setting('request.jwt.claim.role', true), '');
    v_room RECORD;
    v_total_questions INT := 10;
    v_max_speed INT;
    v_saved_count INT := 0;
    v_row RECORD;
    v_earned INT;
    v_acc_score NUMERIC;
    v_spd_score NUMERIC;
    v_academic_score NUMERIC;
    v_leaderboard JSONB := '[]'::jsonb;
BEGIN
    IF v_caller_role = 'authenticated' AND NOT public.jwt_is_admin() THEN
        RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN', 'message', 'Chỉ Quản trị viên mới được chốt điểm Đấu trường');
    END IF;

    SELECT * INTO v_room FROM public.realtime_quiz_rooms WHERE id = p_room_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Không tìm thấy phòng Đấu trường');
    END IF;

    IF COALESCE(v_room.rewards_finalized, FALSE) THEN
        RETURN jsonb_build_object('success', true, 'already_finalized', true, 'saved_count', 0, 'message', 'Trận đấu đã được chốt điểm trước đó');
    END IF;

    IF v_room.quiz_id IS NOT NULL THEN
        SELECT GREATEST(1, COALESCE(NULLIF(exam_question_limit, 0), jsonb_array_length(questions_json), 10))
        INTO v_total_questions
        FROM public.quizzes
        WHERE id = v_room.quiz_id;
    END IF;

    v_max_speed := GREATEST(1, v_total_questions) * 1000;

    FOR v_row IN (
        SELECT
            a.mssv,
            SUM(a.points_earned)::INT AS arena_points,
            COUNT(*) FILTER (WHERE a.is_correct)::INT AS correct_count,
            GREATEST(1, ROUND(SUM(a.time_spent_ms) / 1000.0))::INT AS time_spent_seconds,
            ROW_NUMBER() OVER (ORDER BY SUM(a.points_earned) DESC, SUM(a.time_spent_ms) ASC, a.mssv ASC)::INT AS rank_num
        FROM public.realtime_quiz_answers a
        WHERE a.room_id = p_room_id
        GROUP BY a.mssv
        ORDER BY rank_num ASC
    ) LOOP
        v_acc_score := (v_row.correct_count::NUMERIC / GREATEST(1, v_total_questions)) * 80.0;
        v_spd_score := (LEAST(v_max_speed, v_row.arena_points)::NUMERIC / v_max_speed) * 20.0;
        v_academic_score := LEAST(100, GREATEST(0, ROUND((v_acc_score + v_spd_score) * 100) / 100.0));

        IF v_room.quiz_id IS NOT NULL THEN
            DELETE FROM public.quiz_results WHERE quiz_id = v_room.quiz_id AND mssv = v_row.mssv;
            INSERT INTO public.quiz_results (
                quiz_id, mssv, score, correct_count, total_count, answers_json, time_spent_seconds, is_official, submitted_at
            ) VALUES (
                v_room.quiz_id,
                v_row.mssv,
                v_academic_score,
                v_row.correct_count,
                v_total_questions,
                jsonb_build_object('arena_points', v_row.arena_points, 'rank', v_row.rank_num, 'room_id', p_room_id),
                v_row.time_spent_seconds,
                TRUE,
                now()
            );
        END IF;

        IF v_row.rank_num = 1 THEN v_earned := 100;
        ELSIF v_row.rank_num = 2 THEN v_earned := 70;
        ELSIF v_row.rank_num = 3 THEN v_earned := 50;
        ELSIF v_academic_score >= 50 THEN v_earned := 40;
        ELSE v_earned := 20;
        END IF;

        PERFORM public.adjust_member_coins(
            v_row.mssv,
            v_earned,
            'ARENA_REWARD',
            COALESCE(v_room.quiz_id::TEXT, p_room_id::TEXT),
            format('Thưởng Đấu trường hạng #%s (+%s xu)', v_row.rank_num, v_earned)
        );

        v_saved_count := v_saved_count + 1;
        v_leaderboard := v_leaderboard || jsonb_build_array(
            jsonb_build_object(
                'mssv', v_row.mssv,
                'rank', v_row.rank_num,
                'arena_points', v_row.arena_points,
                'score', v_academic_score,
                'correct_count', v_row.correct_count,
                'coins_earned', v_earned
            )
        );
    END LOOP;

    UPDATE public.realtime_quiz_rooms
    SET rewards_finalized = TRUE,
        status = 'completed',
        phase = 'PODIUM'
    WHERE id = p_room_id;

    RETURN jsonb_build_object(
        'success', true,
        'saved_count', v_saved_count,
        'leaderboard', v_leaderboard,
        'message', format('Đã chốt điểm và trao thưởng Xu cho %s thí sinh!', v_saved_count)
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.finalize_arena_room(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finalize_arena_room(INT) TO authenticated, service_role;

-- 5. Ẩn pin_code khỏi anon & authenticated (PostgreSQL yêu cầu REVOKE SELECT toàn bảng rồi GRANT từng cột an toàn)
REVOKE SELECT ON public.attendance_sessions FROM anon, authenticated;
GRANT SELECT (id, title, is_open, session_date, description, drive_folder_id, category_tag, location, created_at) ON public.attendance_sessions TO anon, authenticated;

REVOKE SELECT ON public.members FROM anon;
GRANT SELECT (mssv, full_name, class_name, department, role, is_active, gender, joined_at, created_at) ON public.members TO anon;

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

-- 6. Trigger chống tự sửa trạng thái bài nộp & điểm thi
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
        ELSIF TG_OP = 'UPDATE' THEN
            IF (NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'pending')
               OR (NEW.feedback IS DISTINCT FROM OLD.feedback) THEN
                RAISE EXCEPTION 'Only admin can review submissions';
            END IF;
            IF NEW.drive_file_id IS DISTINCT FROM OLD.drive_file_id THEN
                NEW.status := 'pending';
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_submission_review ON public.submissions;
CREATE TRIGGER trg_guard_submission_review
BEFORE INSERT OR UPDATE ON public.submissions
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

DROP TRIGGER IF EXISTS trg_guard_quiz_results_integrity ON public.quiz_results;
CREATE TRIGGER trg_guard_quiz_results_integrity
BEFORE INSERT OR UPDATE ON public.quiz_results
FOR EACH ROW EXECUTE FUNCTION public.guard_quiz_results_integrity();
