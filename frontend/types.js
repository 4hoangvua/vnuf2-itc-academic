// ====================================================================
// ĐỊNH NGHĨA KIỂU DỮ LIỆU TẬP TRUNG (JSDOC TYPE DEFINITIONS)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// File này cung cấp hợp đồng dữ liệu chuẩn (Type Contract) cho toàn bộ
// các module Frontend theo lược đồ Supabase PostgreSQL v2.2 (100% snake_case).
// ====================================================================

/**
 * @typedef {'admin' | 'member'} UserRole
 */

/**
 * @typedef {'male' | 'female'} MemberGender
 */

/**
 * @typedef {'active' | 'used' | 'expired' | 'revoked'} GiftStatus
 */

/**
 * @typedef {'pending' | 'approved' | 'rejected'} SubmissionStatus
 */

/**
 * @typedef {Object} MemberGift
 * @property {number|string|null} id - Mã định danh quà tặng đã nhận (PostgreSQL INT PK)
 * @property {string} mssv - Mã số sinh viên sở hữu quà tặng (FK members.mssv)
 * @property {string} gift_id - Mã phần quà trong danh mục (FK gifts_catalog.gift_id)
 * @property {string} gift_name - Tên phần quà (làm phẳng từ join gifts_catalog.gift_name)
 * @property {string} gift_type - Loại phần quà (làm phẳng từ join gifts_catalog.gift_type)
 * @property {number} bonus_value - Giá trị cộng thưởng (làm phẳng từ join gifts_catalog.bonus_value)
 * @property {string|null} campaign_id - Mã chiến dịch gắn liền (FK campaigns.campaign_id)
 * @property {string} claim_code - Mã nhận / sử dụng quà duy nhất
 * @property {GiftStatus} status - Trạng thái quà tặng ('active' | 'used' | 'expired' | 'revoked')
 * @property {string} claimed_at - Thời gian nhận quà (ISO 8601 TIMESTAMPTZ)
 * @property {string|null} [used_at] - Thời gian đã sử dụng quà (ISO 8601 TIMESTAMPTZ)
 * @property {number|string|null} [applied_session_id] - Mã buổi sinh hoạt đã áp dụng voucher (FK attendance_sessions.id)
 */

/**
 * @typedef {Object} Member
 * @property {string} mssv - Mã số sinh viên (PK, 8-20 ký tự)
 * @property {string} full_name - Họ và tên đầy đủ của sinh viên
 * @property {string} email - Địa chỉ Gmail sinh viên VNUF2
 * @property {string} [class_name] - Lớp sinh hoạt (vd: 'K68-CNTT')
 * @property {string} department - Ban trực thuộc (mặc định: 'Ban Học Thuật')
 * @property {UserRole} role - Vai trò trong hệ thống ('admin' | 'member')
 * @property {boolean} is_active - Trạng thái hoạt động tài khoản (true | false)
 * @property {MemberGender} gender - Giới tính thành viên ('male' | 'female')
 * @property {string} [joined_at] - Ngày gia nhập CLB (YYYY-MM-DD)
 * @property {string} [created_at] - Thời điểm tạo bản ghi (ISO 8601 TIMESTAMPTZ)
 * @property {number} coins_balance - Số dư Xu CLB hiện tại (làm phẳng từ member_wallets.coins_balance)
 * @property {MemberGift[]} member_gifts - Danh sách quà tặng & voucher của thành viên
 */

/**
 * @typedef {Object} CoinTransaction
 * @property {number|string} id - Mã định danh giao dịch Xu (PostgreSQL INT PK)
 * @property {string} mssv - Mã số sinh viên thực hiện giao dịch (FK members.mssv)
 * @property {number} amount - Số Xu thay đổi (dương: cộng thưởng, âm: tiêu Xu)
 * @property {string} transaction_type - Loại giao dịch (ATTENDANCE_CHECKIN, VOUCHER_REDEEM, WEEKLY_QUEST_REWARD, ADMIN_ADJUST, ...)
 * @property {string|null} [reference_id] - Mã tham chiếu nghiệp vụ liên quan (session_id, gift_id, ...)
 * @property {string} [note] - Ghi chú chi tiết giao dịch
 * @property {string} created_at - Thời điểm giao dịch (ISO 8601 TIMESTAMPTZ)
 */

/**
 * @typedef {Object} Campaign
 * @property {string} campaign_id - Mã định danh chiến dịch (PK, vd: 'OCT20', 'MAR08')
 * @property {string} title - Tiêu đề chiến dịch sự kiện
 * @property {string|null} [start_date] - Thời gian bắt đầu (ISO 8601 TIMESTAMPTZ)
 * @property {string|null} [end_date] - Thời gian kết thúc (ISO 8601 TIMESTAMPTZ)
 * @property {boolean} is_active - Trạng thái chiến dịch đang kích hoạt (true | false)
 * @property {Record<string, any>} config - Cấu hình chi tiết JSONB (mẫu email, liên kết, quy tắc, ...)
 * @property {string} [created_at] - Thời điểm tạo bản ghi (ISO 8601 TIMESTAMPTZ)
 */

/**
 * @typedef {'pin' | 'admin_manual' | 'qr'} CheckinMethod
 */

/**
 * @typedef {'pending' | 'approved' | 'rejected' | 'cancelled'} AbsenceStatus
 */

/**
 * @typedef {Object} SessionAttendee
 * @property {number|string} session_id - Mã định danh buổi sinh hoạt (FK attendance_sessions.id)
 * @property {string} mssv - Mã số sinh viên đã điểm danh
 * @property {string} checkin_at - Thời gian điểm danh (ISO 8601)
 * @property {CheckinMethod} method - Phương thức điểm danh ('pin' | 'admin_manual' | 'qr')
 * @property {string} [note] - Ghi chú điểm danh (nếu có)
 */

/**
 * @typedef {Object} AttendanceSession
 * @property {number|string} id - Mã định danh buổi sinh hoạt (PostgreSQL INT PK)
 * @property {string} title - Tên chuyên đề hoặc nội dung buổi sinh hoạt
 * @property {string} pin_code - Mã PIN 6 chữ số dùng để điểm danh
 * @property {boolean} is_open - Trạng thái đang mở điểm danh (true | false)
 * @property {string} session_date - Ngày giờ diễn ra (ISO 8601 TIMESTAMPTZ)
 * @property {string} [description] - Tóm tắt nội dung bài giảng
 * @property {string} [drive_folder_id] - ID thư mục Google Drive (VARCHAR(64)) lưu slide/tài liệu
 * @property {string} category_tag - Nhãn phân loại chuyên đề (MOS_IC3, WORD_RESEARCH, EXCEL_DATA, PROMPT_AI, GENERAL, ...)
 * @property {string} [location] - Địa điểm phòng học (vd: 'Phòng Lab 02 - Tầng 3 Nhà A3')
 * @property {string} [created_at] - Thời điểm tạo bản ghi (ISO 8601)
 * @property {SessionAttendee[]} [session_attendees] - Danh sách điểm danh quan hệ (join session_attendees)
 * @property {Task[]} [tasks] - Danh sách bài tập liên kết (join tasks)
 */

/**
 * @typedef {Object} AbsenceRequest
 * @property {number|string} id - Mã định danh đơn xin vắng (PostgreSQL INT PK)
 * @property {number|string} session_id - Mã buổi sinh hoạt xin vắng (FK attendance_sessions.id)
 * @property {string} mssv - Mã số sinh viên gửi đơn
 * @property {string} [student_name] - Họ tên sinh viên (làm phẳng từ join members.full_name)
 * @property {string} [student_email] - Email sinh viên (làm phẳng từ join members.email)
 * @property {string} reason - Lý do xin vắng
 * @property {string} [details] - Chi tiết lý do xin vắng
 * @property {string} [evidence_link] - Đường dẫn minh chứng (nếu có)
 * @property {AbsenceStatus} status - Trạng thái duyệt ('pending' | 'approved' | 'rejected' | 'cancelled')
 * @property {string} [feedback] - Nhận xét / lý do duyệt hoặc từ chối
 * @property {string} [reviewer_mssv] - MSSV quản trị viên đã duyệt
 * @property {string} submitted_at - Thời gian gửi đơn (ISO 8601)
 * @property {string} [reviewed_at] - Thời gian duyệt đơn (ISO 8601)
 */

/**
 * @typedef {Object} Task
 * @property {number|string} id - Mã định danh bài tập (PostgreSQL INT PK)
 * @property {number|string|null} [session_id] - Mã buổi sinh hoạt liên kết (FK attendance_sessions.id)
 * @property {string} title - Tiêu đề bài tập / nhiệm vụ
 * @property {string} [description] - Hướng dẫn làm bài & yêu cầu nộp
 * @property {string} assignee_type - Đối tượng nhận ('ALL' hoặc MSSV cụ thể)
 * @property {string} [deadline] - Hạn nộp bài (ISO 8601 TIMESTAMPTZ)
 * @property {string} [folder_id] - ID thư mục Google Drive lưu bài làm (VARCHAR(64))
 * @property {boolean} is_open - Trạng thái đang mở nhận bài (true | false)
 * @property {string} [created_at] - Thời điểm tạo bản ghi (ISO 8601)
 */

/**
 * @typedef {Object} Submission
 * @property {number|string} id - Mã định danh bài nộp (PostgreSQL INT PK)
 * @property {number|string} task_id - Mã bài tập liên kết (FK tasks.id)
 * @property {string} mssv - Mã số sinh viên người nộp
 * @property {string} [student_name] - Họ tên sinh viên (làm phẳng từ join members.full_name)
 * @property {string} [student_email] - Email sinh viên (làm phẳng từ join members.email)
 * @property {string} [task_title] - Tiêu đề bài tập (làm phẳng từ join tasks.title)
 * @property {string} file_name - Tên tệp tin nộp
 * @property {string} drive_file_id - ID tệp hoặc thư mục Google Drive lưu bài nộp
 * @property {string} submitted_at - Thời gian nộp bài (ISO 8601 TIMESTAMPTZ)
 * @property {SubmissionStatus} status - Trạng thái chấm ('pending' | 'approved' | 'rejected')
 * @property {string} [feedback] - Nhận xét, góp ý của Mentor / Quản trị viên
 */

/**
 * @typedef {Object} Document
 * @property {number|string} id - Mã định danh tài liệu học liệu (PostgreSQL INT PK)
 * @property {string} title - Tên tài liệu
 * @property {string} category - Phân loại học liệu (Slide, Word, Excel, MOS, Prompt AI, GENERAL, ...)
 * @property {string} drive_folder_id - ID thư mục Google Drive (VARCHAR(64))
 * @property {string} [description] - Tóm tắt nội dung học liệu
 * @property {string} [created_at] - Thời điểm tạo bản ghi (ISO 8601)
 */

/**
 * @typedef {Document} AcademicDocument
 */

/**
 * @typedef {'draft' | 'open' | 'closed'} QuizStatus
 */

/**
 * @typedef {Object} QuizQuestion
 * @property {number|string} id - Mã định danh câu hỏi trong bộ đề (JSONB)
 * @property {string} cauHoi - Nội dung câu hỏi trắc nghiệm
 * @property {string[]} luaChon - Danh sách các phương án lựa chọn
 * @property {number} [dapAnDung] - Chỉ số phương án đúng (ẩn khi sinh viên đang làm bài thi)
 * @property {string} [giaiThich] - Giải thích đáp án chi tiết
 */

/**
 * @typedef {Object} Quiz
 * @property {number|string} id - Mã định danh bộ đề trắc nghiệm (PostgreSQL INT PK)
 * @property {number|string|null} [session_id] - Mã buổi sinh hoạt liên kết (FK attendance_sessions.id)
 * @property {string} title - Tiêu đề bộ đề trắc nghiệm
 * @property {string} [description] - Mô tả nội dung đề thi
 * @property {number} duration_minutes - Thời lượng làm bài (phút)
 * @property {QuizStatus} status - Trạng thái đề thi ('draft' | 'open' | 'closed')
 * @property {QuizQuestion[]} questions_json - Danh sách câu hỏi JSONB ({ id, cauHoi, luaChon, dapAnDung, giaiThich })
 * @property {number} exam_question_limit - Số lượng câu hỏi giới hạn trong đề thi chính thức
 * @property {string} [created_at] - Thời điểm tạo bản ghi (ISO 8601)
 */

/**
 * @typedef {Object} QuizResult
 * @property {number|string} id - Mã định danh kết quả làm bài (PostgreSQL INT PK)
 * @property {number|string} quiz_id - Mã bộ đề trắc nghiệm (FK quizzes.id)
 * @property {number|string|null} [session_id] - Mã buổi sinh hoạt (từ view v_quiz_leaderboard hoặc join quizzes.session_id)
 * @property {string} mssv - Mã số sinh viên làm bài
 * @property {string} [student_name] - Họ tên sinh viên (từ view v_quiz_leaderboard hoặc join members.full_name)
 * @property {number} score - Điểm số đạt được (thang 0-100)
 * @property {number} correct_count - Số câu trả lời đúng
 * @property {number} total_count - Tổng số câu hỏi
 * @property {Record<string, any>} answers_json - Chi tiết phương án đã chọn theo từng câu hỏi (JSONB)
 * @property {number} time_spent_seconds - Tổng thời gian hoàn thành bài thi (giây)
 * @property {boolean} is_official - Phân biệt bài thi chính thức (true) hay luyện tập (false)
 * @property {string} submitted_at - Thời điểm nộp bài (ISO 8601 TIMESTAMPTZ)
 * @property {string} [quiz_title] - Tiêu đề bộ đề (từ view v_quiz_leaderboard hoặc join quizzes.title)
 */

/**
 * @typedef {Object} MemberWallet
 * @property {string} mssv - Mã số sinh viên (PK, FK members.mssv)
 * @property {number} coins_balance - Số dư Xu CLB hiện tại
 * @property {number} streak_days - Chuỗi ngày luyện tập liên tiếp
 * @property {string} [last_active_date] - Ngày hoạt động gần nhất (YYYY-MM-DD)
 * @property {number} total_answered - Tổng số câu hỏi đã trả lời
 * @property {number} total_correct - Tổng số câu hỏi trả lời đúng
 * @property {string[]} badges - Danh sách huy hiệu đạt được (TEXT[])
 * @property {string[]} wrong_q_ids - Danh sách khóa câu hỏi làm sai (TEXT[])
 * @property {string[]} bookmarked_q_ids - Danh sách khóa câu hỏi đã lưu bookmark (TEXT[])
 * @property {string} [updated_at] - Thời điểm cập nhật gần nhất (ISO 8601 TIMESTAMPTZ)
 */

/**
 * @typedef {MemberWallet} QuizProfile
 */

/**
 * @typedef {Object} UserSession
 * @property {string} mssv - MSSV người dùng hiện tại
 * @property {string} full_name - Họ tên người dùng
 * @property {string} email - Email người dùng
 * @property {string} [class_name] - Lớp sinh hoạt
 * @property {string} [department] - Ban trực thuộc
 * @property {UserRole} role - Vai trò ('admin' | 'member')
 * @property {boolean} is_active - Trạng thái hoạt động tài khoản
 * @property {MemberGender} gender - Giới tính thành viên ('male' | 'female')
 * @property {string} [joined_at] - Ngày tham gia CLB
 * @property {MemberGift[]} [member_gifts] - Danh sách quà tặng đã nhận
 */

/**
 * @typedef {Object} ApiResponse
 * @property {boolean} success - Kết quả gọi API (true/false)
 * @property {any} [data] - Dữ liệu trả về từ máy chủ
 * @property {string} [message] - Thông báo hiển thị cho người dùng
 * @property {string} [errorCode] - Mã lỗi chuẩn nếu thất bại
 */

/**
 * @typedef {'follow' | 'local' | 'free'} VisualLabSyncMode
 */

/**
 * @typedef {'predict' | 'investigate' | 'modify' | 'make'} PrimmStage
 */

/**
 * @typedef {'concept' | 'flow_block' | 'visual_web' | 'puzzle_block' | 'try_it_html' | 'challenge'} VisualLabStepType
 */

/**
 * @typedef {Object} VisualLabStep
 * @property {string} id - Mã định danh bước (vd: 'step-1')
 * @property {PrimmStage} primm_stage - Chặng CRA + PRIMM
 * @property {VisualLabStepType} type - Loại Block tương tác
 * @property {VisualLabSyncMode} default_sync_mode - Chế độ đồng bộ mặc định của bước
 * @property {string} title - Tiêu đề bước
 * @property {string} prompt - Hướng dẫn thao tác ngắn gọn
 * @property {number} [coins] - Số Xu thưởng khi hoàn thành bước
 * @property {Record<string, any>} config - Cấu hình dữ liệu riêng cho từng Block
 */

/**
 * @typedef {Object} VisualLabLesson
 * @property {string} lesson_id - Mã bài học duy nhất (vd: 'html-01-co-ban')
 * @property {string} title - Tiêu đề bài học
 * @property {string} topic - Chủ đề bài học ('html' | 'css' | 'sql' | ...)
 * @property {number} total_coins - Tổng số Xu tối đa của bài học
 * @property {VisualLabStep[]} steps - Danh sách các bước học tương tác
 */

/**
 * @typedef {Object} VisualLabProgress
 * @property {string} lesson_id - Mã bài học
 * @property {number} current_step_index - Chỉ số bước đang học
 * @property {string[]} completed_step_ids - Danh sách ID các bước đã hoàn thành
 * @property {number} earned_coins - Tổng Xu đã đạt trong bài học
 * @property {Record<string, any>} drafts - Bản nháp code / đáp án cục bộ theo step_id
 * @property {string} updated_at - Thời điểm cập nhật (ISO 8601)
 */

export {};
