-- ====================================================================
-- SCRIPT KHỞI TẠO CƠ SỞ DỮ LIỆU & RLS POLICIES CHO SUPABASE (POSTGRESQL)
-- Dự án: Cổng Quản Lý Ban Học Thuật CLB Tin Học VNUF2 (vnuf2-itc-academic)
-- Phiên bản: 2.0 (Dual-Database & Realtime Integration)
-- ====================================================================

-- 0. TIỆN ÍCH MỞ RỘNG
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ====================================================================
-- 1. TẠO CÁC BẢNG DỮ LIỆU (TABLES)
-- ====================================================================

-- 1.1. BẢNG MEMBERS (Thành viên CLB & Ban Quản trị)
CREATE TABLE IF NOT EXISTS members (
    mssv VARCHAR(20) PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE,
    class_name VARCHAR(50),
    department VARCHAR(100) DEFAULT 'Ban học thuật',
    role VARCHAR(20) NOT NULL DEFAULT 'MEMBER' CHECK (role IN ('ADMIN', 'MEMBER')),
    status VARCHAR(20) NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
    joined_at DATE,
    gender VARCHAR(10) DEFAULT 'male' CHECK (gender IN ('male', 'female')),
    gift_data JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 1.2. BẢNG ATTENDANCE_SESSIONS (Buổi sinh hoạt chuyên đề & Điểm danh)
CREATE TABLE IF NOT EXISTS attendance_sessions (
    session_id VARCHAR(50) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    pin_code VARCHAR(10),
    status VARCHAR(20) NOT NULL DEFAULT 'Closed' CHECK (status IN ('Open', 'Closed')),
    attendees_json JSONB DEFAULT '[]'::jsonb,
    session_date TIMESTAMPTZ,
    description TEXT,
    document_url VARCHAR(500),
    category_tag VARCHAR(50) DEFAULT 'GENERAL',
    location VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 1.3. BẢNG TASKS (Bài tập & Nhiệm vụ thực hành)
CREATE TABLE IF NOT EXISTS tasks (
    task_id VARCHAR(50) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    assignee_type VARCHAR(50) DEFAULT 'ALL',
    deadline TIMESTAMPTZ,
    folder_id VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Closed')),
    session_id VARCHAR(50) REFERENCES attendance_sessions(session_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 1.4. BẢNG SUBMISSIONS (Lịch sử nộp bài tập Google Drive)
CREATE TABLE IF NOT EXISTS submissions (
    sub_id VARCHAR(50) PRIMARY KEY,
    task_id VARCHAR(50) NOT NULL REFERENCES tasks(task_id) ON DELETE RESTRICT,
    mssv VARCHAR(20) NOT NULL REFERENCES members(mssv) ON DELETE RESTRICT,
    student_name VARCHAR(100),
    student_email VARCHAR(150),
    file_name VARCHAR(255) NOT NULL,
    drive_link VARCHAR(500) NOT NULL,
    submitted_at TIMESTAMPTZ DEFAULT now(),
    review_status VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (review_status IN ('Pending', 'Approved', 'Rejected')),
    feedback TEXT
);

-- 1.5. BẢNG DOCUMENTS (Kho học liệu học thuật số)
CREATE TABLE IF NOT EXISTS documents (
    doc_id VARCHAR(50) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    drive_url VARCHAR(500) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 1.6. BẢNG QUIZZES (Bộ đề thi & Ngân hàng câu hỏi trắc nghiệm)
CREATE TABLE IF NOT EXISTS quizzes (
    quiz_id VARCHAR(50) PRIMARY KEY,
    session_id VARCHAR(50) REFERENCES attendance_sessions(session_id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    duration_minutes INT NOT NULL DEFAULT 10,
    status VARCHAR(20) NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Open', 'Closed')),
    created_at TIMESTAMPTZ DEFAULT now(),
    questions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    exam_question_limit INT DEFAULT 10
);

-- 1.7. BẢNG QUIZ_RESULTS (Kết quả bài thi & Bảng xếp hạng Leaderboard)
CREATE TABLE IF NOT EXISTS quiz_results (
    result_id VARCHAR(50) PRIMARY KEY,
    quiz_id VARCHAR(50) NOT NULL REFERENCES quizzes(quiz_id) ON DELETE CASCADE,
    session_id VARCHAR(50) REFERENCES attendance_sessions(session_id) ON DELETE SET NULL,
    mssv VARCHAR(20) NOT NULL REFERENCES members(mssv) ON DELETE CASCADE,
    student_name VARCHAR(100),
    score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    correct_count INT NOT NULL DEFAULT 0,
    total_count INT NOT NULL DEFAULT 0,
    answers_json JSONB DEFAULT '{}'::jsonb,
    submitted_at TIMESTAMPTZ DEFAULT now(),
    time_spent_seconds INT DEFAULT 0,
    is_official BOOLEAN DEFAULT TRUE
);

-- 1.8. BẢNG QUIZ_PROFILES (Hồ sơ Gamification, Chuỗi Streak, Xu CLB & Ngân hàng câu sai)
CREATE TABLE IF NOT EXISTS quiz_profiles (
    mssv VARCHAR(20) PRIMARY KEY REFERENCES members(mssv) ON DELETE CASCADE,
    streak_days INT NOT NULL DEFAULT 0,
    last_active_date DATE,
    total_answered INT NOT NULL DEFAULT 0,
    total_correct INT NOT NULL DEFAULT 0,
    badges_json JSONB DEFAULT '[]'::jsonb,
    wrong_ids_json JSONB DEFAULT '[]'::jsonb,
    bookmarked_ids_json JSONB DEFAULT '[]'::jsonb,
    coins INT NOT NULL DEFAULT 0,
    unlocked_privileges_json JSONB DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 1.9. BẢNG ABSENCE_REQUESTS (Đơn xin nghỉ sinh hoạt & Duyệt phép)
CREATE TABLE IF NOT EXISTS absence_requests (
    absence_id VARCHAR(50) PRIMARY KEY,
    session_id VARCHAR(50) NOT NULL REFERENCES attendance_sessions(session_id) ON DELETE CASCADE,
    mssv VARCHAR(20) NOT NULL REFERENCES members(mssv) ON DELETE RESTRICT,
    student_name VARCHAR(100),
    student_email VARCHAR(150),
    reason VARCHAR(255) NOT NULL,
    details TEXT,
    evidence_link VARCHAR(500),
    submitted_at TIMESTAMPTZ DEFAULT now(),
    approval_status VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (approval_status IN ('Pending', 'Approved', 'Rejected', 'Cancelled')),
    feedback TEXT,
    reviewer_mssv VARCHAR(20) REFERENCES members(mssv) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ
);

-- 1.10. BẢNG REALTIME_QUIZ_ROOMS (Đấu trường trắc nghiệm trực tiếp)
CREATE TABLE IF NOT EXISTS realtime_quiz_rooms (
    room_id VARCHAR(50) PRIMARY KEY,
    session_id VARCHAR(50) REFERENCES attendance_sessions(session_id) ON DELETE CASCADE,
    quiz_id VARCHAR(50) REFERENCES quizzes(quiz_id) ON DELETE CASCADE,
    host_mssv VARCHAR(20) REFERENCES members(mssv) ON DELETE SET NULL,
    current_question_index INT DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'Waiting' CHECK (status IN ('Waiting', 'In_Progress', 'Completed')),
    started_at TIMESTAMPTZ,
    participants_json JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 1.11. BẢNG SYSTEM_CONFIGS (Cấu hình chiến dịch & Tham số hệ thống)
CREATE TABLE IF NOT EXISTS system_configs (
    config_key VARCHAR(50) PRIMARY KEY,
    config_value JSONB NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ====================================================================
-- 2. TẠO CÁC CHỈ MỤC TỐI ƯU HÓA HIỆU NĂNG (INDEXES)
-- ====================================================================
CREATE INDEX IF NOT EXISTS idx_sessions_status ON attendance_sessions(status);
CREATE INDEX IF NOT EXISTS idx_tasks_session_id ON tasks(session_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_submissions_task_mssv ON submissions(task_id, mssv);
CREATE INDEX IF NOT EXISTS idx_quizzes_session_id ON quizzes(session_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_status ON quizzes(status);
CREATE INDEX IF NOT EXISTS idx_quiz_results_leaderboard ON quiz_results(quiz_id, is_official, score DESC, time_spent_seconds ASC);
CREATE INDEX IF NOT EXISTS idx_absence_session_mssv ON absence_requests(session_id, mssv);
CREATE INDEX IF NOT EXISTS idx_realtime_rooms_status ON realtime_quiz_rooms(status);

-- ====================================================================
-- 3. BẢO MẬT PHÂN QUYỀN CẤP DÒNG (ROW LEVEL SECURITY - RLS)
-- ====================================================================

-- Kích hoạt RLS cho toàn bộ 11 bảng
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE absence_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE realtime_quiz_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_configs ENABLE ROW LEVEL SECURITY;

-- 3.1. CHÍNH SÁCH ĐỌC CHO ANON KEY (SELECT POLICIES)
-- Thành viên và khách chỉ đọc dữ liệu danh mục công khai
CREATE POLICY "Anon can view attendance sessions" ON attendance_sessions
    FOR SELECT TO anon USING (true);

CREATE POLICY "Anon can view tasks" ON tasks
    FOR SELECT TO anon USING (true);

CREATE POLICY "Anon can view documents" ON documents
    FOR SELECT TO anon USING (true);

-- Giấu đề thi nháp (Draft), chỉ mở đề Open hoặc Closed
CREATE POLICY "Anon can view active quizzes" ON quizzes
    FOR SELECT TO anon USING (status IN ('Open', 'Closed'));

-- Chỉ xem bảng điểm thi chính thức trên Leaderboard
CREATE POLICY "Anon can view official quiz results" ON quiz_results
    FOR SELECT TO anon USING (is_official = true);

-- Xem trạng thái phòng đấu trường trực tiếp
CREATE POLICY "Anon can view realtime rooms" ON realtime_quiz_rooms
    FOR SELECT TO anon USING (true);

-- Đọc cấu hình sự kiện công khai
CREATE POLICY "Anon can view system configs" ON system_configs
    FOR SELECT TO anon USING (true);

-- 3.2. CẤP QUYỀN TRUY CẬP ĐỌC CÔNG KHAI (READ PRIVILEGES CHO ROLE ANON & AUTHENTICATED)
-- Bắt buộc trong PostgreSQL để PostgREST cho phép vai trò anon đọc dữ liệu trước khi áp dụng RLS
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon, authenticated;

-- 3.3. KHÓA CHẶT QUYỀN GHI ĐỐI VỚI ANON KEY (MUTATION GUARDS)
-- Toàn bộ quyền GHI (INSERT, UPDATE, DELETE) bắt buộc ủy quyền cho
-- Google Apps Script thông qua SUPABASE_SERVICE_ROLE_KEY.
CREATE POLICY "Deny anon insert to attendance_sessions" ON attendance_sessions FOR INSERT TO anon WITH CHECK (false);
CREATE POLICY "Deny anon update to attendance_sessions" ON attendance_sessions FOR UPDATE TO anon USING (false);
CREATE POLICY "Deny anon delete to attendance_sessions" ON attendance_sessions FOR DELETE TO anon USING (false);

CREATE POLICY "Deny anon insert to tasks" ON tasks FOR INSERT TO anon WITH CHECK (false);
CREATE POLICY "Deny anon update to tasks" ON tasks FOR UPDATE TO anon USING (false);

CREATE POLICY "Deny anon insert to submissions" ON submissions FOR INSERT TO anon WITH CHECK (false);
CREATE POLICY "Deny anon update to submissions" ON submissions FOR UPDATE TO anon USING (false);

CREATE POLICY "Deny anon insert to quiz_results" ON quiz_results FOR INSERT TO anon WITH CHECK (false);
CREATE POLICY "Deny anon update to quiz_results" ON quiz_results FOR UPDATE TO anon USING (false);

CREATE POLICY "Deny anon insert to absence_requests" ON absence_requests FOR INSERT TO anon WITH CHECK (false);
CREATE POLICY "Deny anon update to absence_requests" ON absence_requests FOR UPDATE TO anon USING (false);
