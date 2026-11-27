-- ============================================================================
-- MIGRATION: LƯU CHI TIẾT ĐÁP ÁN TỪNG CÂU KHI CHỐT ĐIỂM ĐẤU TRƯỜNG
-- Ngày: 2026-11-27
-- Mục tiêu:
--   1. finalize_arena_room(p_room_id) tổng hợp thêm map { "<q_id>": choice_index }
--      từ realtime_quiz_answers vào quiz_results.answers_json để phục vụ
--      "Phân tích mức độ hiểu bài theo câu" của Admin.
--   2. Tính total_questions dựa theo số câu thực sự đã thi trong phòng Đấu trường
--      (nếu > 0) thay vì ép đủ toàn bộ ngân hàng luyện tập tự do.
--   3. Giữ nguyên chốt chặn JWT (chỉ Admin hoặc service_role).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.finalize_arena_room(p_room_id INT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_caller_role TEXT := COALESCE(auth.jwt()->>'role', current_setting('request.jwt.claim.role', true), '');
    v_room RECORD;
    v_questions JSONB := '[]'::jsonb;
    v_total_questions INT := 10;
    v_played_questions INT := 0;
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
        SELECT
            COALESCE(questions_json, '[]'::jsonb),
            GREATEST(1, COALESCE(NULLIF(exam_question_limit, 0), jsonb_array_length(questions_json), 10))
        INTO v_questions, v_total_questions
        FROM public.quizzes
        WHERE id = v_room.quiz_id;
    END IF;

    SELECT COUNT(DISTINCT question_index)::INT
    INTO v_played_questions
    FROM public.realtime_quiz_answers
    WHERE room_id = p_room_id;

    IF v_played_questions > 0 THEN
        v_total_questions := v_played_questions;
    END IF;

    v_max_speed := GREATEST(1, v_total_questions) * 1000;

    FOR v_row IN (
        SELECT
            a.mssv,
            SUM(a.points_earned)::INT AS arena_points,
            COUNT(*) FILTER (WHERE a.is_correct)::INT AS correct_count,
            GREATEST(1, ROUND(SUM(a.time_spent_ms) / 1000.0))::INT AS time_spent_seconds,
            ROW_NUMBER() OVER (ORDER BY SUM(a.points_earned) DESC, SUM(a.time_spent_ms) ASC, a.mssv ASC)::INT AS rank_num,
            COALESCE(
                jsonb_object_agg(
                    COALESCE(NULLIF((v_questions -> a.question_index) ->> 'id', ''), (a.question_index + 1)::TEXT),
                    a.choice_index
                ),
                '{}'::jsonb
            ) AS answers_map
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
                v_row.answers_map || jsonb_build_object('arena_points', v_row.arena_points, 'rank', v_row.rank_num, 'room_id', p_room_id),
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
        'leaderboard', v_leaderboard
    );
END;
$$;
