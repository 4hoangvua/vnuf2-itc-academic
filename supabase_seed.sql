-- ====================================================================
-- SCRIPT DỮ LIỆU BAN ĐẦU (SEED DATA) CHUẨN XÁC 100% CHO SUPABASE (POSTGRESQL)
-- Dự án: Cổng Quản Lý Ban Học Thuật CLB Tin Học VNUF2
-- Khớp hoàn toàn kiểu dữ liệu và tên cột với supabase_schema.sql
-- ====================================================================

-- 1. BẢNG MEMBERS
INSERT INTO members (mssv, full_name, email, class_name, department, role, status, joined_at, gender, gift_data)
VALUES ('257480104007', 'Trần Đình Hoàng', 'hoangstricker@gmail.com', 'K70-HTTT', 'Ban học thuật', 'ADMIN', 'Active', '2026-10-18'::date, 'male', '{}'::jsonb)
ON CONFLICT (mssv) DO UPDATE SET full_name = EXCLUDED.full_name, email = EXCLUDED.email, role = EXCLUDED.role, status = EXCLUDED.status, gift_data = EXCLUDED.gift_data;

INSERT INTO members (mssv, full_name, email, class_name, department, role, status, joined_at, gender, gift_data)
VALUES ('2251120001', 'Nguyễn Văn Hoàng', 'hoangnv.vnuf2@gmail.com', 'K67-HTTT', 'Ban học thuật', 'ADMIN', 'Active', '2024-09-10'::date, 'male', '{}'::jsonb)
ON CONFLICT (mssv) DO UPDATE SET full_name = EXCLUDED.full_name, email = EXCLUDED.email, role = EXCLUDED.role, status = EXCLUDED.status, gift_data = EXCLUDED.gift_data;

INSERT INTO members (mssv, full_name, email, class_name, department, role, status, joined_at, gender, gift_data)
VALUES ('2251120002', 'Trần Thị Thu Trang', 'thutrang.cntt@gmail.com', 'K67-CNTT', 'Ban học thuật', 'MEMBER', 'Active', '2024-09-15'::date, 'female', '{"giftId":"BONUS_10PT","giftTitle":"Voucher Cộng +10 Điểm Học Thuật","claimCode":"ITC2010-7B1C2-888","claimedAt":"2026-10-20T08:00:00.000Z","used":false}'::jsonb)
ON CONFLICT (mssv) DO UPDATE SET full_name = EXCLUDED.full_name, email = EXCLUDED.email, role = EXCLUDED.role, status = EXCLUDED.status, gift_data = EXCLUDED.gift_data;

INSERT INTO members (mssv, full_name, email, class_name, department, role, status, joined_at, gender, gift_data)
VALUES ('2351120015', 'Lê Hoàng Minh', 'minhlh.k68@gmail.com', 'K68-CNTT', 'Ban học thuật', 'MEMBER', 'Active', '2025-10-01'::date, 'male', '{}'::jsonb)
ON CONFLICT (mssv) DO UPDATE SET full_name = EXCLUDED.full_name, email = EXCLUDED.email, role = EXCLUDED.role, status = EXCLUDED.status, gift_data = EXCLUDED.gift_data;

INSERT INTO members (mssv, full_name, email, class_name, department, role, status, joined_at, gender, gift_data)
VALUES ('2351120028', 'Phạm Phương Anh', 'phuonganh.cntt@gmail.com', 'K68-HTTT', 'Ban học thuật', 'MEMBER', 'Active', '2025-10-05'::date, 'female', '{"giftId":"DEADLINE_24H","giftTitle":"Thẻ Gia Hạn Deadline +24H","claimCode":"ITC2010-F3E8A-901","claimedAt":"2026-10-20T08:30:00.000Z","used":false}'::jsonb)
ON CONFLICT (mssv) DO UPDATE SET full_name = EXCLUDED.full_name, email = EXCLUDED.email, role = EXCLUDED.role, status = EXCLUDED.status, gift_data = EXCLUDED.gift_data;

INSERT INTO members (mssv, full_name, email, class_name, department, role, status, joined_at, gender, gift_data)
VALUES ('2451120033', 'Vũ Quốc Bảo', '', 'K69-CNTT', 'Ban học thuật', 'MEMBER', 'Active', '2026-10-10'::date, 'male', '{}'::jsonb)
ON CONFLICT (mssv) DO UPDATE SET full_name = EXCLUDED.full_name, email = EXCLUDED.email, role = EXCLUDED.role, status = EXCLUDED.status, gift_data = EXCLUDED.gift_data;

INSERT INTO members (mssv, full_name, email, class_name, department, role, status, joined_at, gender, gift_data)
VALUES ('2251120099', 'Đỗ Tiến Đạt', 'tiendat.old@gmail.com', 'K67-CNTT', 'Ban học thuật', 'MEMBER', 'Inactive', '2023-09-01'::date, 'male', '{}'::jsonb)
ON CONFLICT (mssv) DO UPDATE SET full_name = EXCLUDED.full_name, email = EXCLUDED.email, role = EXCLUDED.role, status = EXCLUDED.status, gift_data = EXCLUDED.gift_data;

-- 2. BẢNG ATTENDANCE_SESSIONS
INSERT INTO attendance_sessions (session_id, title, pin_code, status, attendees_json, session_date, description, document_url, category_tag, location)
VALUES ('MEET_20261015_190000', 'Sinh hoạt Chuyên đề 04: Kiến trúc Headless & Git Collaboration', '839201', 'Open', '["2251120001","2351120015"]'::jsonb, '2026-10-18T19:00:00Z'::timestamptz, 'Tìm hiểu cách tách biệt Frontend GitHub Pages và Google Apps Script API. Thực hành chia module cho nhóm 5 người.', 'https://github.com', 'GENERAL', 'Phòng Lab 02 - Tầng 3 Nhà A3')
ON CONFLICT (session_id) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status, pin_code = EXCLUDED.pin_code, attendees_json = EXCLUDED.attendees_json;

INSERT INTO attendance_sessions (session_id, title, pin_code, status, attendees_json, session_date, description, document_url, category_tag, location)
VALUES ('MEET_20261008_190000', 'Sinh hoạt Chuyên đề 03: Thuật toán quy hoạch động căn bản', '492019', 'Closed', '["2251120001","2251120002","2351120015","2351120028"]'::jsonb, '2026-08-10T12:30:00.000Z'::timestamptz, 'Phân tích các bài toán Knapsack, Dãy con tăng dài nhất (LIS) và các biến thể trong thi Olympic Tin học.', 'https://drive.google.com', 'OLYMPIC', 'Phòng Lab 01 - Tòa A3')
ON CONFLICT (session_id) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status, pin_code = EXCLUDED.pin_code, attendees_json = EXCLUDED.attendees_json;

INSERT INTO attendance_sessions (session_id, title, pin_code, status, attendees_json, session_date, description, document_url, category_tag, location)
VALUES ('MEET_20261022_190000', 'Chuyên đề 05: Kỹ năng Định dạng Luận văn & Khóa luận tốt nghiệp chuẩn VNUF2', '654321', 'Closed', '["2251120001","2351120015","2351120028","2451120033"]'::jsonb, '2026-10-18T19:00:00Z'::timestamptz, 'Hướng dẫn chuẩn hóa Heading, tạo Mục lục tự động, Danh mục hình ảnh/bảng biểu, đánh số trang La Mã/Ả Rập và trích dẫn tài liệu tham khảo theo chuẩn IEEE.', 'https://drive.google.com/vnuf2-word-template', 'WORD_DO_AN', 'Phòng 302 - Tòa Tri Thức')
ON CONFLICT (session_id) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status, pin_code = EXCLUDED.pin_code, attendees_json = EXCLUDED.attendees_json;

INSERT INTO attendance_sessions (session_id, title, pin_code, status, attendees_json, session_date, description, document_url, category_tag, location)
VALUES ('MEET_20261029_190000', 'Chuyên đề 06: Luyện thi Chuẩn đầu ra MOS Excel & Dashboard số liệu', '987123', 'Closed', '["2251120001","2351120015"]'::jsonb, '2026-10-18T19:00:00Z'::timestamptz, 'Phân tích các dạng câu hỏi thường gặp trong kỳ thi MOS Excel 2019: VLOOKUP, INDEX-MATCH, PivotTable, Data Validation và biểu đồ chuyên nghiệp.', 'https://drive.google.com/vnuf2-mos-excel', 'EXCEL_DATA', 'Phòng Lab 02 - Tòa A3')
ON CONFLICT (session_id) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status, pin_code = EXCLUDED.pin_code, attendees_json = EXCLUDED.attendees_json;

INSERT INTO attendance_sessions (session_id, title, pin_code, status, attendees_json, session_date, description, document_url, category_tag, location)
VALUES ('SESSION_GENERAL', 'Hoạt động & Nhiệm vụ chung của Ban', '', 'Open', '[]'::jsonb, '2026-10-18T19:00:00Z'::timestamptz, 'Các nhiệm vụ học thuật chung, bài khảo sát năng lực đầu vào và phân nhóm học tập chuyên đề.', 'https://github.com', 'GENERAL', 'Hội trường A2 / Online Google Meet')
ON CONFLICT (session_id) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status, pin_code = EXCLUDED.pin_code, attendees_json = EXCLUDED.attendees_json;

-- 3. BẢNG TASKS
INSERT INTO tasks (task_id, title, description, assignee_type, deadline, folder_id, status, session_id)
VALUES ('TASK_20261015_001', 'Thực hành Refactor Module Frontend với ES6 Modules', 'Chuyển đổi giao diện cũ sang mô hình module hóa độc lập, kiểm thử chức năng nộp bài và chạy thử nghiệm trên Live Server.', 'ALL', '2026-10-22T16:59:00.000Z'::timestamptz, 'MOCK_FOLDER_TASK_001', 'Open', 'MEET_20261015_190000')
ON CONFLICT (task_id) DO UPDATE SET title = EXCLUDED.title, deadline = EXCLUDED.deadline, status = EXCLUDED.status, description = EXCLUDED.description;

INSERT INTO tasks (task_id, title, description, assignee_type, deadline, folder_id, status, session_id)
VALUES ('TASK_20261008_002', 'Giải bộ 5 bài tập Quy hoạch động trên VNOJ', 'Cài đặt bằng C++ hoặc Python, viết báo cáo độ phức tạp thuật toán và nộp file nén mã nguồn.', 'ALL', '2026-10-14T16:59:00.000Z'::timestamptz, 'MOCK_FOLDER_TASK_002', 'Closed', 'MEET_20261008_190000')
ON CONFLICT (task_id) DO UPDATE SET title = EXCLUDED.title, deadline = EXCLUDED.deadline, status = EXCLUDED.status, description = EXCLUDED.description;

INSERT INTO tasks (task_id, title, description, assignee_type, deadline, folder_id, status, session_id)
VALUES ('TASK_20261022_001', 'Định dạng bài báo cáo mẫu 15 trang chuẩn quy cách VNUF2', 'Áp dụng Styles, tạo Multilevel List, ngắt Section Header/Footer khác nhau giữa các chương và xuất file PDF.', 'ALL', '2026-10-29T16:59:00.000Z'::timestamptz, 'MOCK_FOLDER_TASK_003', 'Closed', 'MEET_20261022_190000')
ON CONFLICT (task_id) DO UPDATE SET title = EXCLUDED.title, deadline = EXCLUDED.deadline, status = EXCLUDED.status, description = EXCLUDED.description;

INSERT INTO tasks (task_id, title, description, assignee_type, deadline, folder_id, status, session_id)
VALUES ('TASK_20261029_001', 'Hoàn thành bộ đề thực hành MOS Excel Exam 1', 'Thực hiện 7 Projects theo đúng thời gian chuẩn 50 phút và nộp file .xlsx kết quả.', 'ALL', '2026-11-05T16:59:00.000Z'::timestamptz, 'MOCK_FOLDER_TASK_004', 'Open', 'MEET_20261029_190000')
ON CONFLICT (task_id) DO UPDATE SET title = EXCLUDED.title, deadline = EXCLUDED.deadline, status = EXCLUDED.status, description = EXCLUDED.description;

INSERT INTO tasks (task_id, title, description, assignee_type, deadline, folder_id, status, session_id)
VALUES ('TASK_GENERAL_001', 'Cập nhật tài khoản GitHub & Đăng ký nhóm chuyên đề', 'Tạo tài khoản GitHub, fork repository Ban Học Thuật và nộp link GitHub cá nhân để cấp quyền thành viên.', 'ALL', '2026-11-01T16:59:00.000Z'::timestamptz, 'MOCK_FOLDER_GENERAL', 'Open', 'SESSION_GENERAL')
ON CONFLICT (task_id) DO UPDATE SET title = EXCLUDED.title, deadline = EXCLUDED.deadline, status = EXCLUDED.status, description = EXCLUDED.description;

-- 4. BẢNG DOCUMENTS
INSERT INTO documents (doc_id, title, category, drive_url, description)
VALUES ('DOC_WORD_001', 'Template Word Luận văn & Khóa luận Tốt nghiệp Chuẩn Thể thức VNUF2', 'Word & Khóa luận', 'https://drive.google.com', 'Mẫu chuẩn bìa, lời cảm ơn, mục lục tự động, canh lề 3-2-2-2 và font Times New Roman chuẩn Bộ GD&ĐT.')
ON CONFLICT (doc_id) DO UPDATE SET title = EXCLUDED.title, category = EXCLUDED.category, drive_url = EXCLUDED.drive_url;

INSERT INTO documents (doc_id, title, category, drive_url, description)
VALUES ('DOC_MOS_001', 'Bộ tài liệu Ôn thi Chuẩn đầu ra Tin học MOS Word & Excel 2019', 'Chuẩn đầu ra (MOS/IC3)', 'https://drive.google.com', 'Tổng hợp 5 bộ đề ôn sát thực tế, video hướng dẫn từng bước và bộ câu hỏi trắc nghiệm lý thuyết.')
ON CONFLICT (doc_id) DO UPDATE SET title = EXCLUDED.title, category = EXCLUDED.category, drive_url = EXCLUDED.drive_url;

INSERT INTO documents (doc_id, title, category, drive_url, description)
VALUES ('DOC_AI_001', 'Cẩm nang Prompt Engineering & Kỹ năng ứng dụng AI cho Sinh viên', 'Prompt AI & Tools', 'https://drive.google.com', 'Hướng dẫn viết prompt học tập, tóm tắt tài liệu tiếng Anh, tạo dàn ý nghiên cứu khoa học và viết code hỗ trợ.')
ON CONFLICT (doc_id) DO UPDATE SET title = EXCLUDED.title, category = EXCLUDED.category, drive_url = EXCLUDED.drive_url;

INSERT INTO documents (doc_id, title, category, drive_url, description)
VALUES ('DOC_EXCEL_001', 'Tuyển tập 50 hàm Excel nâng cao & Xây dựng Dashboard Quản lý', 'Excel & Dữ liệu', 'https://drive.google.com', 'Các hàm XLOOKUP, FILTER, UNIQUE, SORT, kỹ thuật xử lý dữ liệu khảo sát và vẽ biểu đồ động chuyên nghiệp.')
ON CONFLICT (doc_id) DO UPDATE SET title = EXCLUDED.title, category = EXCLUDED.category, drive_url = EXCLUDED.drive_url;

INSERT INTO documents (doc_id, title, category, drive_url, description)
VALUES ('DOC_OLYMPIC_001', 'Slide bài giảng: Lập trình C++ nâng cao & Cấu trúc dữ liệu STL', 'Olympic & Thuật toán', 'https://drive.google.com', 'Vector, map, set, priority_queue, quy hoạch động và các kỹ thuật tối ưu I/O trong thi đấu lập trình.')
ON CONFLICT (doc_id) DO UPDATE SET title = EXCLUDED.title, category = EXCLUDED.category, drive_url = EXCLUDED.drive_url;

INSERT INTO documents (doc_id, title, category, drive_url, description)
VALUES ('DOC_OLYMPIC_002', 'Bộ đề thi & Lời giải Olympic Tin học Sinh viên Toàn quốc 2021-2025', 'Olympic & Thuật toán', 'https://drive.google.com', 'Tuyển tập đề thi khối Chuyên tin và Không chuyên tin có kèm code mẫu C++ và test case chi tiết.')
ON CONFLICT (doc_id) DO UPDATE SET title = EXCLUDED.title, category = EXCLUDED.category, drive_url = EXCLUDED.drive_url;

-- 5. BẢNG QUIZZES
INSERT INTO quizzes (quiz_id, session_id, title, description, duration_minutes, status, questions_json, exam_question_limit)
VALUES ('QUIZ_20261015_01', 'MEET_20261015_190000', 'Trắc nghiệm 10 phút: Kiến trúc Headless & Git Collaboration', 'Củng cố kiến thức về mô hình Headless, tương tác Apps Script API và quy trình phối hợp Git nhóm.', 10, 'Open', '[{"id":1,"cauHoi":"Mô hình Headless Architecture trong ứng dụng web có đặc điểm cốt lõi nào sau đây?","luaChon":["Frontend và Backend tích hợp chặt chẽ trong cùng một file mã nguồn duy nhất","Tách biệt hoàn toàn tầng giao diện (Frontend) và tầng logic/dữ liệu (Backend) qua API","Không cần sử dụng CSS và HTML để render trang web","Chỉ chạy được trên môi trường máy chủ nội bộ (Localhost)"],"dapAnDung":1,"giaiThich":"Kiến trúc Headless tách rời hoàn toàn Frontend (ví dụ GitHub Pages) và Backend (Google Apps Script API), giao tiếp độc lập thông qua HTTP/JSON."},{"id":2,"cauHoi":"Để tải toàn bộ các commit mới từ remote repository về và tự động gộp vào nhánh hiện tại, ta dùng lệnh Git nào?","luaChon":["git fetch origin","git pull origin <branch>","git commit -am \"update\"","git merge --remote-only"],"dapAnDung":1,"giaiThich":"Lệnh git pull kết hợp giữa git fetch (tải metadata và object mới về) và git merge (gộp nhánh upstream vào nhánh đang checkout)."},{"id":3,"cauHoi":"Tại sao khi gửi request POST từ GitHub Pages sang Google Apps Script API cần dùng Content-Type: text/plain?","luaChon":["Để tránh kích hoạt Preflight CORS (OPTIONS request) mà Google Apps Script không hỗ trợ","Để dữ liệu được mã hóa bảo mật hơn định dạng JSON","Vì Google Apps Script không thể đọc dữ liệu dạng văn bản","Google Apps Script chỉ chấp nhận phương thức GET"],"dapAnDung":0,"giaiThich":"Khi dùng text/plain, trình duyệt coi đây là Simple Request nên không gửi OPTIONS preflight, khắc phục triệt để lỗi chặn CORS của Google Apps Script."},{"id":4,"cauHoi":"Lệnh Git nào sau đây giúp kiểm tra trạng thái các file đã thay đổi, đã stage hoặc untracked?","luaChon":["git log --oneline","git status","git branch -a","git show-branch"],"dapAnDung":1,"giaiThich":"git status cung cấp bức tranh toàn diện về thư mục làm việc (Working Tree) và khu vực chuẩn bị commit (Staging Area)."},{"id":5,"cauHoi":"Kỹ thuật ScriptLock (LockService) trong Google Apps Script được áp dụng nhằm mục đích gì?","luaChon":["Tăng tốc độ tải trang cho trình duyệt client","Ngăn ngừa xung đột ghi đồng thời (Race Condition) khi nhiều sinh viên nộp bài cùng lúc","Khóa quyền chỉnh sửa file của chủ sở hữu Google Drive","Tự động gửi email thông báo kết quả cho phụ huynh"],"dapAnDung":1,"giaiThich":"LockService.getScriptLock() tạo khóa mutex độc quyền để chỉ một phiên ghi dữ liệu vào Google Sheets tại một thời điểm, bảo vệ toàn vẹn dữ liệu."}]'::jsonb, 5)
ON CONFLICT (quiz_id) DO UPDATE SET title = EXCLUDED.title, questions_json = EXCLUDED.questions_json, status = EXCLUDED.status, duration_minutes = EXCLUDED.duration_minutes;

INSERT INTO quizzes (quiz_id, session_id, title, description, duration_minutes, status, questions_json, exam_question_limit)
VALUES ('QUIZ_20261022_01', 'MEET_20261022_190000', 'Trắc nghiệm: Quy chuẩn Soạn thảo Văn bản & Báo cáo VNUF2', 'Kiểm tra nắm vững thể thức văn bản: canh lề, kiểu heading, styles và mục lục tự động.', 10, 'Closed', '[{"id":1,"cauHoi":"Quy chuẩn lề trang cho báo cáo tiểu luận / khóa luận tốt nghiệp theo thể thức chuẩn là gì?","luaChon":["Trên 2cm, Dưới 2cm, Trái 3cm, Phải 2cm","Trên 2.5cm, Dưới 2.5cm, Trái 2.5cm, Phải 2.5cm","Trên 1.5cm, Dưới 1.5cm, Trái 2cm, Phải 1.5cm","Trên 3cm, Dưới 3cm, Trái 3cm, Phải 3cm"],"dapAnDung":0,"giaiThich":"Quy định chuẩn của Bộ GD&ĐT và VNUF2: Lề trên 20-25mm, dưới 20-25mm, trái 30-35mm (đóng gáy), phải 15-20mm."},{"id":2,"cauHoi":"Trong Microsoft Word, để tạo mục lục tự động chính xác, người soạn thảo bắt buộc phải sử dụng công cụ nào?","luaChon":["Chỉnh cỡ chữ to nhỏ thủ công và in đậm từng tiêu đề","Gán các cấp độ Styles (Heading 1, Heading 2, Heading 3...) chuẩn","Dùng dấu chấm (...) kéo dài sang số trang ở lề phải","Chèn bảng Table ẩn đường viền để căn chỉnh số trang"],"dapAnDung":1,"giaiThich":"Mục lục tự động (Table of Contents) quét dựa trên cây cấu trúc Heading Styles để lập danh mục và định vị số trang."}]'::jsonb, 2)
ON CONFLICT (quiz_id) DO UPDATE SET title = EXCLUDED.title, questions_json = EXCLUDED.questions_json, status = EXCLUDED.status, duration_minutes = EXCLUDED.duration_minutes;

INSERT INTO quizzes (quiz_id, session_id, title, description, duration_minutes, status, questions_json, exam_question_limit)
VALUES ('QUIZ_OOP_CPP_01', 'MEET_20261008_190000', 'Ngân Hàng Trắc Nghiệm: Lập Trình Hướng Đối Tượng OOP C++', 'Tuyển tập các câu hỏi cốt lõi về 4 tính chất OOP, hàm ảo (virtual), nạp chồng toán tử và giải phóng bộ nhớ trong C++.', 10, 'Open', '[{"id":1,"cauHoi":"Tính chất nào trong OOP giúp gom dữ liệu và hàm xử lý vào trong một lớp, đồng thời che giấu chi tiết nội bộ bằng private/protected?","luaChon":["Tính kế thừa (Inheritance)","Tính đóng gói (Encapsulation)","Tính đa hình (Polymorphism)","Tính trừu tượng (Abstraction)"],"dapAnDung":1,"giaiThich":"Đóng gói (Encapsulation) gom thuộc tính và phương thức vào class, hạn chế truy cập trực tiếp từ bên ngoài qua access modifiers để bảo toàn tính toàn vẹn dữ liệu."},{"id":2,"cauHoi":"Trong C++, từ khóa nào được sử dụng trước khai báo phương thức của lớp cơ sở để kích hoạt cơ chế liên kết động (Dynamic Binding / Late Binding)?","luaChon":["friend","virtual","static","explicit"],"dapAnDung":1,"giaiThich":"Từ khóa virtual cho phép hàm được ghi đè (override) tại các lớp con và trình biên dịch xác định hàm thực thi tại thời điểm runtime (đa hình động)."},{"id":3,"cauHoi":"Một hàm thuần ảo (Pure Virtual Function) trong C++ được khai báo với cú pháp kết thúc nào sau đây?","luaChon":["= null;","= default;","= 0;","= void;"],"dapAnDung":2,"giaiThich":"Cú pháp virtual void foo() = 0; biến hàm thành thuần ảo, và lớp chứa nó trở thành Lớp trừu tượng (Abstract Class) không thể khởi tạo đối tượng trực tiếp."},{"id":4,"cauHoi":"Đặc điểm nào sau đây là ĐÚNG đối với hàm tạo (Constructor) trong C++?","luaChon":["Có kiểu trả về là void","Phải có tên trùng khớp với tên của Lớp (Class) và không có kiểu trả về","Chỉ được phép khai báo duy nhất một hàm tạo trong một lớp","Được gọi thủ công bởi lập trình viên sau khi đối tượng đã tạo xong"],"dapAnDung":1,"giaiThich":"Constructor trùng tên với class, không khai báo kiểu trả về (kể cả void), tự động được hệ thống triệu gọi ngay khi đối tượng được cấp phát bộ nhớ."},{"id":5,"cauHoi":"Hàm hủy (Destructor) trong C++ có ký tự đặc biệt nào đứng ngay trước tên của lớp?","luaChon":["Dấu và (&)","Dấu sao (*)","Dấu ngã (~)","Dấu chấm than (!)"],"dapAnDung":2,"giaiThich":"Destructor có dấu ngã ~ trước tên class (ví dụ ~SinhVien()), không có tham số và không có kiểu trả về, tự động giải phóng tài nguyên khi đối tượng kết thúc vòng đời."},{"id":6,"cauHoi":"Cơ chế friend (hàm bạn / lớp bạn) trong C++ mang lại đặc quyền nào?","luaChon":["Tự động sao chép toàn bộ mã nguồn của lớp khác","Cho phép hàm hoặc lớp bên ngoài truy cập trực tiếp vào các thành viên private và protected của lớp khai báo nó","Ngăn chặn mọi lớp con kế thừa lại phương thức","Tăng gấp đôi tốc độ xử lý vòng lặp"],"dapAnDung":1,"giaiThich":"Khai báo friend cho phép hàm hoặc lớp ngoài truy cập dữ liệu private/protected của lớp, thường dùng khi nạp chồng toán tử nhập xuất (operator<<, operator>>)."},{"id":7,"cauHoi":"Trong biểu đồ lớp UML, quan hệ Composition (Hợp thành / Cấu thành chặt chẽ) được biểu diễn bằng ký hiệu nào?","luaChon":["Hình thoi rỗng (White diamond)","Hình thoi tô đặc màu đen (Solid black diamond)","Mũi tên nét đứt (Dashed arrow)","Đường thẳng không có mũi tên"],"dapAnDung":1,"giaiThich":"Composition (thoi đặc) thể hiện quan hệ has-a chặt chẽ, đối tượng con phụ thuộc hoàn toàn vào vòng đời của đối tượng cha (cha mất thì con bị hủy)."},{"id":8,"cauHoi":"Để ngăn ngừa rò rỉ bộ nhớ (Memory Leak) khi hủy đối tượng con thông qua con trỏ lớp cơ sở, hàm hủy của lớp cơ sở CẦN được khai báo là gì?","luaChon":["Hàm inline","Hàm static","Hàm virtual destructor","Hàm const"],"dapAnDung":2,"giaiThich":"Virtual destructor (virtual ~Base()) đảm bảo khi gọi delete con trỏ lớp cơ sở, hàm hủy của lớp con (Derived) sẽ được triệu gọi trước, sau đó mới đến hàm hủy lớp cha."}]'::jsonb, 8)
ON CONFLICT (quiz_id) DO UPDATE SET title = EXCLUDED.title, questions_json = EXCLUDED.questions_json, status = EXCLUDED.status, duration_minutes = EXCLUDED.duration_minutes;

-- 6. BẢNG QUIZ_PROFILES
INSERT INTO quiz_profiles (mssv, streak_days, last_active_date, total_answered, total_correct, badges_json, wrong_ids_json, bookmarked_ids_json, coins, unlocked_privileges_json)
VALUES ('2351120015', 5, '2026-10-19'::date, 48, 42, '["STREAK_3","ACCURACY_80","FAST_LEARNER"]'::jsonb, '["QUIZ_20261015_01_5","QUIZ_OOP_CPP_01_7"]'::jsonb, '["QUIZ_20261015_01_3","QUIZ_OOP_CPP_01_2"]'::jsonb, 0, '[]'::jsonb)
ON CONFLICT (mssv) DO UPDATE SET streak_days = EXCLUDED.streak_days, total_answered = EXCLUDED.total_answered, total_correct = EXCLUDED.total_correct, coins = EXCLUDED.coins;

INSERT INTO quiz_profiles (mssv, streak_days, last_active_date, total_answered, total_correct, badges_json, wrong_ids_json, bookmarked_ids_json, coins, unlocked_privileges_json)
VALUES ('2251120002', 12, '2026-10-19'::date, 85, 82, '["STREAK_7","STREAK_3","PERFECT_SCORE","ACCURACY_80"]'::jsonb, '[]'::jsonb, '["QUIZ_OOP_CPP_01_8"]'::jsonb, 0, '[]'::jsonb)
ON CONFLICT (mssv) DO UPDATE SET streak_days = EXCLUDED.streak_days, total_answered = EXCLUDED.total_answered, total_correct = EXCLUDED.total_correct, coins = EXCLUDED.coins;

INSERT INTO quiz_profiles (mssv, streak_days, last_active_date, total_answered, total_correct, badges_json, wrong_ids_json, bookmarked_ids_json, coins, unlocked_privileges_json)
VALUES ('2451120033', 2, '2026-10-18'::date, 16, 12, '["FIRST_QUIZ"]'::jsonb, '["QUIZ_20261015_01_2"]'::jsonb, '["QUIZ_OOP_CPP_01_1"]'::jsonb, 0, '[]'::jsonb)
ON CONFLICT (mssv) DO UPDATE SET streak_days = EXCLUDED.streak_days, total_answered = EXCLUDED.total_answered, total_correct = EXCLUDED.total_correct, coins = EXCLUDED.coins;

-- 7. BẢNG SUBMISSIONS
INSERT INTO submissions (sub_id, task_id, mssv, student_name, student_email, file_name, drive_link, submitted_at, review_status, feedback)
VALUES ('SUB_20261015_193000', 'TASK_20261015_001', '2351120015', 'Lê Hoàng Minh', 'minhlh.k68@gmail.com', '[2351120015]_[Le_Hoang_Minh]_refactor_frontend.zip', 'https://drive.google.com/', '2026-10-18T19:00:00Z'::timestamptz, 'Pending', '')
ON CONFLICT (sub_id) DO UPDATE SET review_status = EXCLUDED.review_status, feedback = EXCLUDED.feedback;

INSERT INTO submissions (sub_id, task_id, mssv, student_name, student_email, file_name, drive_link, submitted_at, review_status, feedback)
VALUES ('SUB_20261010_142000', 'TASK_20261008_002', '2351120015', 'Lê Hoàng Minh', 'minhlh.k68@gmail.com', '[2351120015]_[Le_Hoang_Minh]_dp_vnoj.cpp', 'https://drive.google.com/', '2026-10-10T07:20:00.000Z'::timestamptz, 'Approved', '')
ON CONFLICT (sub_id) DO UPDATE SET review_status = EXCLUDED.review_status, feedback = EXCLUDED.feedback;

INSERT INTO submissions (sub_id, task_id, mssv, student_name, student_email, file_name, drive_link, submitted_at, review_status, feedback)
VALUES ('SUB_20261023_083000', 'TASK_20261022_001', '2351120015', 'Lê Hoàng Minh', 'minhlh.k68@gmail.com', '[2351120015]_[Le_Hoang_Minh]_BaoCao_VNUF2.docx', 'https://drive.google.com/', '2026-10-18T19:00:00Z'::timestamptz, 'Approved', '')
ON CONFLICT (sub_id) DO UPDATE SET review_status = EXCLUDED.review_status, feedback = EXCLUDED.feedback;

INSERT INTO submissions (sub_id, task_id, mssv, student_name, student_email, file_name, drive_link, submitted_at, review_status, feedback)
VALUES ('SUB_20261011_091000', 'TASK_20261008_002', '2351120028', 'Phạm Phương Anh', 'phuonganh.cntt@gmail.com', '[2351120028]_[Pham_Phuong_Anh]_bai_tap_qhd.pdf', 'https://drive.google.com/', '2026-11-10T02:10:00.000Z'::timestamptz, 'Approved', '')
ON CONFLICT (sub_id) DO UPDATE SET review_status = EXCLUDED.review_status, feedback = EXCLUDED.feedback;

INSERT INTO submissions (sub_id, task_id, mssv, student_name, student_email, file_name, drive_link, submitted_at, review_status, feedback)
VALUES ('SUB_20261016_100000', 'TASK_20261015_001', '2251120002', 'Trần Thị Thu Trang', 'thutrang.cntt@gmail.com', '[2251120002]_[Tran_Thi_Thu_Trang]_refactor_2010_GIFT.zip', 'https://drive.google.com/', '2026-10-18T19:00:00Z'::timestamptz, 'Approved', '')
ON CONFLICT (sub_id) DO UPDATE SET review_status = EXCLUDED.review_status, feedback = EXCLUDED.feedback;

INSERT INTO submissions (sub_id, task_id, mssv, student_name, student_email, file_name, drive_link, submitted_at, review_status, feedback)
VALUES ('SUB_20261016_110000', 'TASK_20261029_001', '2351120015', 'Lê Hoàng Minh', 'minhlh.k68@gmail.com', '[2351120015]_[Le_Hoang_Minh]_mos_excel_project1.xlsx', 'https://drive.google.com/', '2026-10-18T19:00:00Z'::timestamptz, 'Pending', '')
ON CONFLICT (sub_id) DO UPDATE SET review_status = EXCLUDED.review_status, feedback = EXCLUDED.feedback;

INSERT INTO submissions (sub_id, task_id, mssv, student_name, student_email, file_name, drive_link, submitted_at, review_status, feedback)
VALUES ('SUB_20261016_120000', 'TASK_20261015_001', '2351120028', 'Phạm Phương Anh', 'phuonganh.cntt@gmail.com', '[2351120028]_[Pham_Phuong_Anh]_es6_refactor_2010_GIFT.zip', 'https://drive.google.com/', '2026-10-18T19:00:00Z'::timestamptz, 'Pending', '')
ON CONFLICT (sub_id) DO UPDATE SET review_status = EXCLUDED.review_status, feedback = EXCLUDED.feedback;

INSERT INTO submissions (sub_id, task_id, mssv, student_name, student_email, file_name, drive_link, submitted_at, review_status, feedback)
VALUES ('SUB_20261016_130000', 'TASK_GENERAL_001', '2451120033', 'Vũ Quốc Bảo', 'baovq.k69@gmail.com', '[2451120033]_[Vu_Quoc_Bao]_github_profile.txt', 'https://drive.google.com/', '2026-10-18T19:00:00Z'::timestamptz, 'Approved', '')
ON CONFLICT (sub_id) DO UPDATE SET review_status = EXCLUDED.review_status, feedback = EXCLUDED.feedback;

INSERT INTO submissions (sub_id, task_id, mssv, student_name, student_email, file_name, drive_link, submitted_at, review_status, feedback)
VALUES ('SUB_20261016_140000', 'TASK_20261008_002', '2251120099', 'Đỗ Tiến Đạt', 'tiendat.old@gmail.com', '[2251120099]_[Do_Tien_Dat]_qhd_vnoj.cpp', 'https://drive.google.com/', '2026-10-18T19:00:00Z'::timestamptz, 'Rejected', '')
ON CONFLICT (sub_id) DO UPDATE SET review_status = EXCLUDED.review_status, feedback = EXCLUDED.feedback;

INSERT INTO submissions (sub_id, task_id, mssv, student_name, student_email, file_name, drive_link, submitted_at, review_status, feedback)
VALUES ('SUB_20261016_150000', 'TASK_20261022_001', '2451120033', 'Vũ Quốc Bảo', 'baovq.k69@gmail.com', '[2451120033]_[Vu_Quoc_Bao]_bao_cao_word.docx', 'https://drive.google.com/', '2026-10-18T19:00:00Z'::timestamptz, 'Pending', '')
ON CONFLICT (sub_id) DO UPDATE SET review_status = EXCLUDED.review_status, feedback = EXCLUDED.feedback;

-- 8. BẢNG QUIZ_RESULTS
INSERT INTO quiz_results (result_id, quiz_id, session_id, mssv, student_name, score, correct_count, total_count, answers_json, submitted_at, time_spent_seconds, is_official)
VALUES ('RES_2351120015_QUIZ_20261015_01', 'QUIZ_20261015_01', 'MEET_20261015_190000', '2351120015', 'Lê Hoàng Minh', 80, 4, 5, '{"1":1,"2":1,"3":0,"4":1,"5":0}'::jsonb, '2026-10-18T19:00:00Z'::timestamptz, 285, true)
ON CONFLICT (result_id) DO UPDATE SET score = EXCLUDED.score, correct_count = EXCLUDED.correct_count, is_official = EXCLUDED.is_official;

INSERT INTO quiz_results (result_id, quiz_id, session_id, mssv, student_name, score, correct_count, total_count, answers_json, submitted_at, time_spent_seconds, is_official)
VALUES ('RES_2251120002_QUIZ_20261015_01', 'QUIZ_20261015_01', 'MEET_20261015_190000', '2251120002', 'Trần Thị Thu Trang', 100, 5, 5, '{"1":1,"2":1,"3":0,"4":1,"5":1}'::jsonb, '2026-10-18T19:00:00Z'::timestamptz, 210, true)
ON CONFLICT (result_id) DO UPDATE SET score = EXCLUDED.score, correct_count = EXCLUDED.correct_count, is_official = EXCLUDED.is_official;

INSERT INTO quiz_results (result_id, quiz_id, session_id, mssv, student_name, score, correct_count, total_count, answers_json, submitted_at, time_spent_seconds, is_official)
VALUES ('RES_2351120028_QUIZ_20261015_01', 'QUIZ_20261015_01', 'MEET_20261015_190000', '2351120028', 'Phạm Phương Anh', 60, 3, 5, '{"1":1,"2":0,"3":0,"4":1,"5":0}'::jsonb, '2026-10-18T19:00:00Z'::timestamptz, 340, true)
ON CONFLICT (result_id) DO UPDATE SET score = EXCLUDED.score, correct_count = EXCLUDED.correct_count, is_official = EXCLUDED.is_official;

-- 9. BẢNG SYSTEM_CONFIGS (Chiến dịch & Cấu hình)
INSERT INTO system_configs (config_key, config_value)
VALUES ('campaign_undefined', '{"status":"Inactive","config":{}}'::jsonb)
ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value, updated_at = now();

INSERT INTO system_configs (config_key, config_value)
VALUES ('campaign_undefined', '{"status":"Inactive","config":{}}'::jsonb)
ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value, updated_at = now();

INSERT INTO system_configs (config_key, config_value)
VALUES ('campaign_undefined', '{"status":"Inactive","config":{}}'::jsonb)
ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value, updated_at = now();

INSERT INTO system_configs (config_key, config_value)
VALUES ('campaign_undefined', '{"status":"Inactive","config":{}}'::jsonb)
ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value, updated_at = now();

