-- ====================================================================
-- MIGRATION: KIỂM SOÁT TÍNH XU PHÒNG LAB THEO TRẠNG THÁI & GIỜ BUỔI HỌC
-- Ban Học Thuật - CLB Tin Học VNUF2 (Supabase V2.2 SSOT)
-- Ngày: 2026-12-01 (Idempotent)
-- ====================================================================
-- Quy tắc:
--   Sinh viên vẫn được phép lưu tiến độ học trước ở nhà, nhưng chỉ được
--   cộng Xu vào ví khi buổi học gắn bài Lab đó đang mở (is_open = TRUE)
--   HOẶC đã tới thời điểm diễn ra buổi học (now() >= session_date).
-- ====================================================================

CREATE OR REPLACE FUNCTION public.sync_vlab_progress(
    p_lesson_id VARCHAR,
    p_step_id VARCHAR DEFAULT '',
    p_completed_step_ids JSONB DEFAULT '[]'::jsonb,
    p_award_coins INT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_caller_role TEXT := COALESCE(auth.jwt()->>'role', current_setting('request.jwt.claim.role', true), '');
    v_mssv VARCHAR := public.jwt_mssv();
    v_lesson_id VARCHAR := TRIM(COALESCE(p_lesson_id, ''));
    v_step_id VARCHAR := TRIM(COALESCE(p_step_id, ''));
    v_ref_id VARCHAR(160);
    v_awarded INT := 0;
    v_new_balance INT := NULL;
    v_merged_steps JSONB;
    v_earned_coins INT := 0;
    v_sess RECORD;
    v_coins_unlocked BOOLEAN := FALSE;
BEGIN
    IF v_caller_role <> 'authenticated' OR v_mssv = '' THEN
        RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED', 'message', 'Yêu cầu đăng nhập hợp lệ');
    END IF;

    IF v_lesson_id = '' THEN
        RETURN jsonb_build_object('success', false, 'error', 'INVALID_LESSON', 'message', 'Thiếu mã bài Lab');
    END IF;

    -- Kiểm tra trạng thái mở tính Xu từ buổi học gắn với bài Lab
    SELECT s.is_open, s.session_date
    INTO v_sess
    FROM public.lab_problems lp
    JOIN public.attendance_sessions s ON s.id = lp.session_id
    WHERE lp.lesson_code = v_lesson_id
    LIMIT 1;

    IF FOUND THEN
        v_coins_unlocked := COALESCE(v_sess.is_open, FALSE)
            OR (v_sess.session_date IS NOT NULL AND now() >= v_sess.session_date);
    ELSE
        v_coins_unlocked := FALSE;
    END IF;

    -- Hợp nhất danh sách step đã hoàn thành (idempotent, không mất bước cũ)
    SELECT COALESCE(
        jsonb_agg(DISTINCT elem),
        '[]'::jsonb
    )
    INTO v_merged_steps
    FROM (
        SELECT jsonb_array_elements_text(COALESCE(p_completed_step_ids, '[]'::jsonb)) AS elem
        UNION
        SELECT jsonb_array_elements_text(COALESCE(vp.completed_step_ids, '[]'::jsonb)) AS elem
        FROM public.vlab_lesson_progress vp
        WHERE vp.mssv = v_mssv AND vp.lesson_id = v_lesson_id
    ) combined
    WHERE elem <> '';

    -- Chỉ cộng Xu nếu buổi học đã mở hoặc đã tới giờ, và bước chưa từng nhận Xu
    IF v_coins_unlocked AND COALESCE(p_award_coins, 0) BETWEEN 1 AND 100 AND v_step_id <> '' THEN
        v_ref_id := 'VLAB:' || v_lesson_id || ':' || v_step_id;
        IF NOT EXISTS (
            SELECT 1 FROM public.coin_transactions
            WHERE mssv = v_mssv AND transaction_type = 'LAB_SOLVE' AND reference_id = v_ref_id
        ) THEN
            v_awarded := p_award_coins;
            INSERT INTO public.member_wallets (mssv, coins_balance, updated_at)
            VALUES (v_mssv, v_awarded, now())
            ON CONFLICT (mssv) DO UPDATE
            SET coins_balance = public.member_wallets.coins_balance + v_awarded,
                updated_at = now()
            RETURNING coins_balance INTO v_new_balance;

            INSERT INTO public.coin_transactions (mssv, amount, transaction_type, reference_id, note)
            VALUES (v_mssv, v_awarded, 'LAB_SOLVE', v_ref_id, 'Hoàn thành Lab ' || v_lesson_id || ' (' || v_step_id || ')');
        END IF;
    END IF;

    IF v_new_balance IS NULL THEN
        SELECT coins_balance INTO v_new_balance
        FROM public.member_wallets
        WHERE mssv = v_mssv;
    END IF;

    -- Cập nhật tổng Xu đã đạt của bài Lab dựa trên coin_transactions thực tế
    SELECT COALESCE(SUM(amount), 0)::INT
    INTO v_earned_coins
    FROM public.coin_transactions
    WHERE mssv = v_mssv
      AND transaction_type = 'LAB_SOLVE'
      AND reference_id LIKE ('VLAB:' || v_lesson_id || ':%');

    INSERT INTO public.vlab_lesson_progress (mssv, lesson_id, completed_step_ids, earned_coins, updated_at)
    VALUES (v_mssv, v_lesson_id, v_merged_steps, v_earned_coins, now())
    ON CONFLICT (mssv, lesson_id) DO UPDATE
    SET completed_step_ids = v_merged_steps,
        earned_coins = GREATEST(public.vlab_lesson_progress.earned_coins, v_earned_coins),
        updated_at = now();

    RETURN jsonb_build_object(
        'success', true,
        'lesson_id', v_lesson_id,
        'completed_step_ids', v_merged_steps,
        'earned_coins', v_earned_coins,
        'newly_awarded_coins', v_awarded,
        'coins_unlocked', v_coins_unlocked,
        'new_balance', v_new_balance
    );
END;
$$;

REVOKE ALL ON FUNCTION public.sync_vlab_progress(VARCHAR, VARCHAR, JSONB, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_vlab_progress(VARCHAR, VARCHAR, JSONB, INT) TO authenticated;
