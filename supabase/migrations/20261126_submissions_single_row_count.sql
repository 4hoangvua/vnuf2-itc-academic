-- ====================================================================
-- MIGRATION: SUBMISSIONS SINGLE-ROW PER (TASK, MSSV) + SUBMISSION_COUNT
-- Dự án: Cổng Quản Lý Ban Học Thuật - CLB Tin Học VNUF2
-- Ngày: 2026-11-26 (Idempotent - An toàn khi chạy nhiều lần)
-- ====================================================================

-- 1. Thêm cột submission_count (mặc định 1)
ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS submission_count INT NOT NULL DEFAULT 1;

-- 2. Gộp các bản ghi trùng (task_id, mssv) hiện có:
--    Giữ lại 1 dòng mới nhất (submitted_at DESC, id DESC) và cộng dồn tổng số lần nộp vào submission_count
WITH ranked AS (
  SELECT
    id,
    task_id,
    mssv,
    COUNT(*) OVER (PARTITION BY task_id, mssv)::INT AS total_attempts,
    SUM(COALESCE(submission_count, 1)) OVER (PARTITION BY task_id, mssv)::INT AS summed_attempts,
    ROW_NUMBER() OVER (PARTITION BY task_id, mssv ORDER BY submitted_at DESC, id DESC) AS rn
  FROM public.submissions
),
updated_keepers AS (
  UPDATE public.submissions s
  SET submission_count = GREATEST(r.total_attempts, r.summed_attempts)
  FROM ranked r
  WHERE s.id = r.id AND r.rn = 1
  RETURNING s.id
)
DELETE FROM public.submissions s
USING ranked r
WHERE s.id = r.id AND r.rn > 1;

-- 3. Gắn ràng buộc UNIQUE(task_id, mssv) để mỗi SV chỉ có đúng 1 dòng / 1 bài tập
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'uq_submissions_task_mssv'
      AND conrelid = 'public.submissions'::regclass
  ) THEN
    ALTER TABLE public.submissions
      ADD CONSTRAINT uq_submissions_task_mssv UNIQUE (task_id, mssv);
  END IF;
END $$;

-- 4. Cập nhật trigger guard_submission_review cho phép tăng submission_count khi member nộp lại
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
