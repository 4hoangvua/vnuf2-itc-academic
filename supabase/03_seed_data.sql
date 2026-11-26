-- ====================================================================
-- SUPABASE SEED DATA V2.2 (INT PRIMARY KEYS, BOOLEANS, ENUMS, DRIVE IDS)
-- Dự án: Cổng Quản Lý Ban Học Thuật - CLB Tin Học VNUF2
-- ====================================================================

-- 0a. CAMPAIGNS
INSERT INTO campaigns (campaign_id, title, start_date, end_date, is_active, config)
VALUES
  ('OCT20', 'Hộp Quà 20/10 · Tôn Vinh Nữ Sinh VNUF2', '2026-10-20T00:00:00.000Z', '2026-10-21T23:59:59.000Z', false, '{"subtitle":"Dành riêng cho bóng hồng công nghệ VNUF2","targetAudience":"female","icon":"🌸","badgeText":"20/10 • Ngày Phụ Nữ Việt Nam","themeClass":"from-rose-500/10 via-pink-500/5 to-teal-500/10 border-pink-400/30 text-rose-600 dark:text-rose-300","btnGradient":"from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500","greeting":"Thân chúc bạn ngày 20/10 ngập tràn niềm vui & rực rỡ! 💐","bannerDesc":"Ban Học thuật CLB Tin học VNUF2 chúc bạn luôn xinh đẹp, tự tin, đam mê công nghệ và gặt hái thật nhiều thành tựu xuất sắc. Ban gửi tặng bạn một hộp quà học thuật đặc biệt nhân ngày hôm nay!"}'::jsonb),
  ('TET', 'Lì Xì Học Thuật Khai Xuân VNUF2', '2027-02-06T00:00:00.000Z', '2027-02-15T23:59:59.000Z', false, '{"subtitle":"Khai xuân như ý · Lộc mã vinh quy","targetAudience":"all","icon":"🧧","badgeText":"Tết Nguyên Đán • Lì Xì Khai Xuân","themeClass":"from-red-500/15 via-amber-500/10 to-yellow-500/10 border-red-400/40 text-red-600 dark:text-amber-400","btnGradient":"from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500","greeting":"Khai xuân như ý, code mượt không bug, GPA xuất sắc và gặt hái nhiều thành công rực rỡ! 🧧","bannerDesc":"Ban Học Thuật chúc mừng năm mới! Ban gửi tặng toàn thể thành viên bao lì xì học thuật lấy may đầu xuân."}'::jsonb),
  ('MARCH8', 'Hộp Quà 8/3 · Ngày Quốc Tế Phụ Nữ', '2027-03-08T00:00:00.000Z', '2027-03-09T23:59:59.000Z', false, '{"subtitle":"Tôn vinh bóng hồng công nghệ Ban Học Thuật","targetAudience":"female","icon":"🌷","badgeText":"8/3 • Ngày Quốc Tế Phụ Nữ","themeClass":"from-purple-500/10 via-pink-500/5 to-rose-500/10 border-purple-400/30 text-purple-600 dark:text-purple-300","btnGradient":"from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500","greeting":"Chúc bạn ngày 8/3 rạng rỡ, tự tin, hạnh phúc và gặt hái thật nhiều thành tựu lập trình! 🌷"}'::jsonb),
  ('ANNIVERSARY', 'Quà Tri Ân Sinh Nhật CLB Tin Học VNUF2', '2027-05-15T00:00:00.000Z', '2027-05-20T23:59:59.000Z', false, '{"subtitle":"Tự hào truyền thống học thuật & sáng tạo","targetAudience":"all","icon":"🎂","badgeText":"Sinh Nhật CLB Tin Học VNUF2","themeClass":"from-teal-500/10 via-cyan-500/5 to-blue-500/10 border-teal-400/30 text-teal-600 dark:text-teal-300"}'::jsonb)
ON CONFLICT (campaign_id) DO NOTHING;

-- 0b. GIFTS CATALOG
INSERT INTO gifts_catalog (gift_id, campaign_id, gift_name, gift_type, bonus_value, description, icon)
VALUES
  ('DEADLINE_24H', 'OCT20', 'Thẻ Gia Hạn Deadline (+24h)', 'DEADLINE', 24, 'Đặc quyền cộng thêm 24 giờ cho một bài tập thực hành bất kỳ mà không bị tính nộp muộn.', 'fa-solid fa-clock-rotate-left'),
  ('BONUS_10PT', 'OCT20', 'Thẻ Điểm Thưởng Học Thuật (+10 điểm)', 'BONUS_POINTS', 10, 'Cộng trực tiếp 10 điểm vào điểm số của một bài tập thực hành hoặc bài trắc nghiệm Quiz bất kỳ.', 'fa-solid fa-award'),
  ('VIP_DEBUG', 'OCT20', 'Thẻ VIP Debug 1-1 Ban Chuyên Môn', 'VIP_DEBUG', 1, 'Quyền hẹn lịch hỗ trợ kỹ thuật trực tiếp 1-1 cùng Ban Chủ nhiệm để gỡ bug đồ án bài tập lớn.', 'fa-solid fa-wand-magic-sparkles'),
  ('BONUS_15PT', 'TET', 'Lì Xì May Mắn +15 Điểm Học Thuật', 'BONUS_POINTS', 15, 'Cộng trực tiếp 15 điểm vào bài thi trắc nghiệm hoặc bài tập thực hành đầu xuân.', 'fa-solid fa-coins'),
  ('DEADLINE_48H', 'TET', 'Thẻ Du Xuân Gia Hạn Deadline (+48h)', 'DEADLINE', 48, 'Thoải mái du xuân! Tự động bảo lưu tính đúng hạn khi nộp bài muộn đến 48 giờ.', 'fa-regular fa-calendar-plus'),
  ('VIP_DEBUG_TET', 'TET', 'Vé Khai Xuân Debug 1-1 Cùng Trưởng Ban', 'VIP_DEBUG', 1, '1 suất hỗ trợ review kiến trúc đồ án và debug chuyên sâu đầu năm.', 'fa-solid fa-laptop-code'),
  ('BONUS_10PT_ANNI', 'ANNIVERSARY', 'Voucher Sinh Nhật +10 Điểm Học Thuật', 'BONUS_POINTS', 10, 'Cộng trực tiếp 10 điểm vào kết quả trắc nghiệm hoặc bài tập thực hành.', 'fa-solid fa-award'),
  ('DEADLINE_24H_ANNI', 'ANNIVERSARY', 'Thẻ Sinh Nhật Gia Hạn Deadline (+24h)', 'DEADLINE', 24, 'Bảo lưu tính đúng hạn khi nộp bài muộn tối đa 24 giờ.', 'fa-regular fa-clock'),
  ('STREAK_SHIELD_3D', 'ANNIVERSARY', 'Khiên Bảo Toàn Chuỗi Học Tập (3 Ngày)', 'STREAK_SHIELD', 3, 'Tự động bảo vệ chuỗi ngày làm bài trắc nghiệm liên tục (Streak) nếu bạn lỡ quên 1-3 ngày.', 'fa-solid fa-shield-heart')
ON CONFLICT (gift_id) DO NOTHING;

-- 1. MEMBERS (61 thành viên)
INSERT INTO members (mssv, full_name, email, class_name, department, role, is_active, gender, joined_at)
VALUES
  ('257480104007', 'Trần Đình Hoàng', 'hoangstricker@gmail.com', 'K70-HTTT', 'Ban Học Thuật', 'admin', true, 'male', '2026-09-15'),
  ('257480104025', 'Trần Minh Thành', 'tranminhthanh150220072979@gmail.com', 'K70-HTTT', 'Ban Học Thuật', 'member', true, 'male', '2026-09-15'),
  ('257810103025', 'Võ Thành Công', 'zedfismid@gmail.com', 'K70-HTTT', 'Ban Học Thuật', 'member', true, 'male', '2026-09-15'),
  ('257480104008', 'Vũ Công Huy', 'fergalliam85@gmail.com', 'K70-HTTT', 'Ban Học Thuật', 'admin', true, 'male', '2026-09-15'),
  ('237340201005', 'Trần Trân Đông Nghi', 'ttdn0112@gmail.com', 'K68-TCNH', 'Ban Hậu Cần', 'member', true, 'female', '2026-09-15'),
  ('257340201015', 'Nguyễn Thị Ánh Thư', NULL, 'K70-TCNH', 'Ban Truyền Thông', 'member', true, 'female', '2026-09-15'),
  ('247640101047', 'Nguyễn Thị Tuyết Nhung', 'nguyennhung20060608@gmail.com', 'K69B-Thú Y', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('237510605015', 'Phạm Hoàng Liên', 'hoanglien2727@gmail.com', 'K68-LOGISTICS', 'Ban Hậu Cần', 'member', true, 'female', '2026-09-15'),
  ('247850103022', 'Nguyễn Quang Dũng', 'lasttimedug28@gmail.com', 'K69-QLĐĐ', 'Ban Hậu Cần', 'member', true, 'male', '2026-09-15'),
  ('257340201025', 'Nguyễn Hoàng Quý', NULL, 'K70-TCNH', 'Ban Hậu Cần', 'member', true, 'male', '2026-09-15'),
  ('257850103020', 'Chu Văn Minh Vũ', 'minhvu782007@gmail.com', 'K70-QLDD', 'Ban Hậu Cần', 'member', true, 'male', '2026-09-15'),
  ('247480104025', 'Nguyễn Thị Hồng Nhung', 'emnhung951@gmail.com', 'K70-HTTT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('257640101127', 'Lê Điệp Hằng', 'lediephang9b@gmail.com', 'K70C-Thú Y', 'Ban Truyền Thông', 'member', true, 'female', '2026-09-15'),
  ('257640101132', 'Trần Bách Diệp', 'diept9740@gmail.com', 'K70C-Thú Y', 'Ban Truyền Thông', 'member', true, 'male', '2026-09-15'),
  ('267510605053', 'Trần Thị Yến Nhi', 'trannhi091108@gmail.com', 'K71A-Logistics', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('267480104006', 'Phạm Trương Kim Nguyên', 'phamtruongnguyenbr2008@gmail.com', 'K71-HTTT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('267480104013', 'Nguyễn Thị Lệ Tuyên', 'ntltuyen098@gmail.com', 'K71-HTTT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('267480104014', 'Nguyễn Thị Thanh Tuyền', 'nthanhtuyen063@gmail.com', 'K71-HTTT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('257480104012', 'Vũ Ngọc Như Quỳnh', 'vuq293477@gmail.com', 'K70-HTTT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('237510605009', 'Huỳnh Ngọc Bảo Thu', NULL, 'K68-LOGISTICS', 'Ban Hậu Cần', 'member', true, 'female', '2026-09-15'),
  ('257480104001', 'Phan Vũ Trâm Anh', 'tramanhphan806@gmail.com', 'K70-HTTT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('247340301033', 'Phạm Thị Ngọc Hân', NULL, 'K69-KT', 'Ban Truyền Thông', 'member', true, 'female', '2026-09-15'),
  ('247640101081', 'Huỳnh Ái Như', 'huynhainhu61@gmail.com', 'K69B-Thú Y', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('257480104010', 'Nguyễn Thiên Phúc', 'nguyenphuc28961@gmail.com', 'K70-HTTT', 'Ban Học Thuật', 'member', true, 'male', '2026-09-15'),
  ('257510605054', 'Hoàng Thị Thanh Trang', 'tranghoang4327@gmail.com', 'K70B-Logistics', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('257620205004', 'Bùi Ngọc Minh Huy', 'huybui23025415@gmail.com', 'K70-LS', 'Ban Hậu Cần', 'member', true, 'male', '2026-09-15'),
  ('247340201016', 'Nguyễn Thị Diệu Huyền', NULL, 'K69-TCNH', 'Ban Hậu Cần', 'member', true, 'female', '2026-09-15'),
  ('257580108007', 'Phạm Đặng Hoàng Lan', 'hl3009.2007@gmail.com', 'K70-TKNT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('257580108005', 'Bùi Ngọc Hương', 'ngochuong11207@gmail.com', 'K70-TKNT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('267340301031', 'Nguyễn Thanh Thảo', 'ntthao1428@gmail.com', 'K71-KT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('257640101003', 'Nguyễn Hữu Bình', NULL, 'K70A-Thú Y', 'Ban Hậu Cần', 'member', true, 'male', '2026-09-15'),
  ('257480104022', 'Hà Phương Nghi', 'hpnghi285@gmail.com', 'K70-HTTT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('257340201012', 'Trần Ngọc Phương Quỳnh', 'phuongquynh407@gmail.com', 'K70-TCNH', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('257580108011', 'Trương Lệ Sang', 'truonglesang98@gmail.com', 'K70-TKNT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('257640101107', 'Trần Nhật Trung', 'tranvansu07092019@gmail.com', 'K70B-Thú Y', 'Ban Hậu Cần', 'member', true, 'male', '2026-09-15'),
  ('257640101076', 'Nguyễn Phát Hên', 'nguyenphathen@gmail.com', 'K70B-Thú Y', 'Ban Hậu Cần', 'member', true, 'male', '2026-09-15'),
  ('257340201010', 'Cao Thị Hồng Phúc', NULL, 'K70-TCNH', 'Ban Hậu Cần', 'member', true, 'female', '2026-09-15'),
  ('257340301001', 'Phạm Trần Hoàng Anh', 'ap1623608@gmail.com', 'K70-KT', 'Ban Truyền Thông', 'member', true, 'female', '2026-09-15'),
  ('247340301017', 'Phan Lê Xuân Linh', NULL, 'K69-TCNH', 'Ban Truyền Thông', 'member', true, 'female', '2026-09-15'),
  ('247340301039', 'Nguyễn Nhi Thục Quyên', 'nntquyen2004@gmail.com', 'K69-KT', 'Ban Truyền Thông', 'member', true, 'female', '2026-09-15'),
  ('257480104015', 'Mã Thị Kim Ý', 'kimy073004@gmail.com', 'K70-HTTT', 'Ban Học Thuật & Ban Hậu Cần', 'member', true, 'female', '2026-09-15'),
  ('257480104006', 'Đoàn Hoàng Bảo Duy', 'baoduy20066@gmail.com', 'K70-HTTT', 'Ban Học Thuật', 'member', true, 'male', '2026-09-15'),
  ('257340301017', 'Nguyễn Thị Hồng Ngân', NULL, 'K70-TKNT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('257340201006', 'Lê Phạm Thị Kim Ngân', 'lephamthikimngan@gmail.com', 'K70-TCNH', 'Ban Học Thuật & Ban Hậu Cần', 'member', true, 'female', '2026-09-15'),
  ('257480104017', 'Nguyễn Huy Cường', 'nguyenhuycuong09052007@gmail.com', 'K70-HTTT', 'Ban Học Thuật', 'member', true, 'male', '2026-09-15'),
  ('247640101075', 'Phùng Thị Phương Thảo', 'phthao18022006@gmail.com', 'K69B-Thú Y', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('257580108001', 'Phạm Đức Anh', 'phanh890890@gmail.com', 'K70-TKNT', 'Ban Học Thuật', 'member', true, 'male', '2026-09-15'),
  ('257640101033', 'Thổ Nhân', NULL, 'K70B-Thú Y', 'Ban Hậu Cần', 'member', true, 'female', '2026-09-15'),
  ('257340301033', 'Lê Minh Tuấn', 'let433818@gmail.com', 'K70-KT', 'Ban Truyền Thông', 'member', true, 'male', '2026-09-15'),
  ('237340101025', 'Huỳnh Như Ý', 'yiinina718@gmail.com', 'K68-QTKD', 'Ban Hậu Cần', 'member', true, 'female', '2026-09-15'),
  ('257340301037', 'Nguyễn Tiến Dũng', 'dungboy5324k@gmail.com', 'K70-KT', 'Ban Truyền Thông', 'member', true, 'male', '2026-09-15'),
  ('257620112007', 'Lại Nguyễn Duy Mạnh', 'manh0358121632@gmail.com', 'K70-BVTV', 'Ban Học Thuật', 'member', true, 'male', '2026-09-15'),
  ('257640101006', 'Nguyễn Huỳnh Anh Dũng', 'anhdung123xb@gmail.com', 'K70C-Thú Y', 'Ban Truyền Thông', 'member', true, 'male', '2026-09-15'),
  ('247340201027', 'Tống Thị Tuyết Thu', NULL, 'K69-TCNH', 'Ban Hậu Cần', 'member', true, 'female', '2026-09-15'),
  ('1111111111111', 'Nguyễn test', 'ksnhuy0@gmail.com', 'K69-TCNH', 'Ban Hậu Cần', 'member', true, 'female', '2026-09-15'),
  ('257640101031', 'Võ Hữu Nghĩa', NULL, 'K70A-Thú Y', 'Ban Hậu Cần', 'member', true, 'male', '2026-09-15'),
  ('257340201005', 'Ngô Thanh Ngân', NULL, 'K70-TCNH', 'Ban Hậu Cần', 'member', true, 'female', '2026-09-15'),
  ('267340101006', 'Nguyễn Linh Giang', 'lgiang2403@gmail.com', 'K71-QTKD', 'Ban Truyền Thông', 'member', true, 'female', '2026-09-15'),
  ('237480104021', 'Nguyễn Văn Quốc', NULL, 'K68-HTTT', 'Ban Học Thuật', 'member', true, 'male', '2026-09-15'),
  ('237480104015', 'Đỗ Thị Tố Trinh', NULL, 'K68-HTTT', 'Ban Học Thuật', 'member', true, 'female', '2026-09-15'),
  ('267340101034', 'Nguyễn Giang Minh Thư', 'tiormingggg@gmail.com', 'K71-QTKD', 'Ban Truyền Thông', 'member', true, 'female', '2026-09-15')
ON CONFLICT (mssv) DO NOTHING;

-- 2. ATTENDANCE SESSIONS
INSERT INTO attendance_sessions (id, title, pin_code, is_open, session_date, description, drive_folder_id, category_tag, location)
VALUES
  (1, 'Hướng dẫn chuẩn hóa bài tiểu luận và báo cáo học phần', '352624', false, '2026-10-21T11:30:00.000Z', 'Buổi sinh hoạt do Ban Học thuật – CLB Tin học VNUF2 tổ chức, nhằm hướng dẫn sinh viên chuẩn hóa bài tiểu luận và báo cáo học phần theo quy định.

Nội dung chính:
• Thiết lập định dạng văn bản trong Microsoft Word.
• Tạo và đánh số tiêu đề tự động, xây dựng mục lục.
• Trình bày bảng biểu, hình ảnh và trích dẫn tài liệu tham khảo.
• Đánh số trang hỗn hợp và xuất file PDF đúng quy cách.
• Thực hành tạo file Word template chuẩn để sử dụng khi làm tiểu luận.

Yêu cầu: Thành viên mang theo laptop đã cài đặt Microsoft Word.', '1OyxqG97KbGwr26aE_M8v96NjO-KNrS4S', 'WORD_DO_AN', 'Phòng TH01 - Tòa nhà tin học'),
  (2, 'Thực hành định dạng và hoàn thiện bài tiểu luận, báo cáo học phần bằng Microsoft Word', '800416', false, '2026-11-19T11:30:00.000Z', 'Buổi sinh hoạt thứ 2 của Ban Học thuật – CLB Tin học VNUF2, tiếp nối chuyên đề hướng dẫn chuẩn hóa bài tiểu luận và báo cáo học phần.

Nội dung tập trung vào thực hành Microsoft Word, bao gồm:
- Thiết lập khổ giấy, căn lề, font chữ và giãn dòng theo quy định.
- Sử dụng Heading để xây dựng bố cục và tạo mục lục tự động.
- Đánh số trang, quản lý Section và định dạng Header/Footer.
- Tạo và định dạng bảng biểu, hình ảnh, chú thích.
- Những lỗi định dạng thường gặp và cách khắc phục.
- Thực hành hoàn thiện một bài tiểu luận mẫu.

Mục tiêu: Giúp sinh viên vận dụng thành thạo các công cụ Microsoft Word để trình bày bài tiểu luận và báo cáo học phần một cách khoa học, thống nhất và đúng quy định.', '1xTB3omB_py-dY5i9vwZUFEIUlZbSwjPZ', 'WORD_DO_AN', 'Phòng TH01 - Tòa nhà tin học')
ON CONFLICT (id) DO NOTHING;

-- 3. SESSION ATTENDEES (47 bản ghi)
INSERT INTO session_attendees (session_id, mssv, checkin_at, method, note)
VALUES
  (1, '267480104006', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '247640101047', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257510605054', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '267510605053', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '267340301031', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257340301001', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257640101107', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257580108001', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257480104015', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '267340101034', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257580108007', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '247850103022', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257640101076', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '237510605015', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257850103020', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '237340201005', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257620205004', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257340301033', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '267480104013', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257810103025', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '267340101006', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257640101006', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257480104012', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257640101132', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257480104025', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257640101127', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '267480104014', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257340301037', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257480104006', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (1, '257480104010', '2026-10-21T11:30:00.000Z', 'pin', ''),
  (2, '267510605053', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '267480104006', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '257510605054', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '257480104010', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '257480104012', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '267340301031', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '257480104015', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '247640101081', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '247480104025', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '257480104006', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '267480104014', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '267480104013', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '257580108007', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '247640101075', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '257480104017', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '257480104001', '2026-11-19T11:30:00.000Z', 'pin', ''),
  (2, '257620112007', '2026-11-19T11:30:00.000Z', 'pin', '')
ON CONFLICT (session_id, mssv) DO NOTHING;

-- 4. MEMBER WALLETS (61 ví)
INSERT INTO member_wallets (mssv, coins_balance, streak_days, last_active_date, total_answered, total_correct, badges, wrong_q_ids, bookmarked_q_ids)
VALUES
  ('257480104007', 140, 1, '2026-10-21', 10, 9, ARRAY['FIRST_QUIZ', 'ACCURACY_80']::text[], ARRAY['1:8']::text[], '{}'::text[]),
  ('257480104025', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257810103025', 120, 1, '2026-10-21', 10, 7, ARRAY['FIRST_QUIZ']::text[], ARRAY['1:6', '1:7', '1:8']::text[], '{}'::text[]),
  ('257480104008', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('237340201005', 130, 1, '2026-10-21', 10, 8, ARRAY['FIRST_QUIZ', 'ACCURACY_80']::text[], ARRAY['1:1', '1:8']::text[], '{}'::text[]),
  ('257340201015', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('247640101047', 150, 1, '2026-10-21', 10, 10, ARRAY['FIRST_QUIZ', 'ACCURACY_80', 'PERFECT_SCORE']::text[], '{}'::text[], '{}'::text[]),
  ('237510605015', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('247850103022', 120, 1, '2026-10-21', 10, 7, ARRAY['FIRST_QUIZ']::text[], ARRAY['1:3', '1:4']::text[], '{}'::text[]),
  ('257340201025', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257850103020', 100, 1, '2026-10-21', 10, 5, ARRAY['FIRST_QUIZ']::text[], ARRAY['1:1', '1:3', '1:5', '1:7']::text[], '{}'::text[]),
  ('247480104025', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257640101127', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257640101132', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('267510605053', 120, 1, '2026-10-21', 10, 7, ARRAY['FIRST_QUIZ']::text[], ARRAY['1:4', '1:7', '1:8']::text[], '{}'::text[]),
  ('267480104006', 140, 1, '2026-10-21', 10, 9, ARRAY['FIRST_QUIZ', 'ACCURACY_80']::text[], ARRAY['1:4']::text[], '{}'::text[]),
  ('267480104013', 130, 1, '2026-10-21', 10, 8, ARRAY['FIRST_QUIZ', 'ACCURACY_80']::text[], ARRAY['1:4', '1:6']::text[], '{}'::text[]),
  ('267480104014', 130, 1, '2026-10-21', 10, 8, ARRAY['FIRST_QUIZ', 'ACCURACY_80']::text[], ARRAY['1:4', '1:6']::text[], '{}'::text[]),
  ('257480104012', 120, 1, '2026-10-21', 10, 7, ARRAY['FIRST_QUIZ']::text[], ARRAY['1:5', '1:6', '1:7']::text[], '{}'::text[]),
  ('237510605009', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257480104001', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('247340301033', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('247640101081', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257480104010', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257510605054', 120, 1, '2026-10-21', 10, 7, ARRAY['FIRST_QUIZ']::text[], ARRAY['1:3', '1:7', '1:10']::text[], '{}'::text[]),
  ('257620205004', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('247340201016', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257580108007', 140, 1, '2026-10-21', 10, 9, ARRAY['FIRST_QUIZ', 'ACCURACY_80', 'PERFECT_SCORE']::text[], ARRAY['1:7']::text[], '{}'::text[]),
  ('257580108005', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('267340301031', 130, 1, '2026-10-21', 10, 8, ARRAY['FIRST_QUIZ', 'ACCURACY_80']::text[], ARRAY['1:1', '1:10']::text[], '{}'::text[]),
  ('257640101003', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257480104022', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257340201012', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257580108011', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257640101107', 150, 1, '2026-10-21', 10, 10, ARRAY['FIRST_QUIZ', 'ACCURACY_80', 'PERFECT_SCORE']::text[], '{}'::text[], '{}'::text[]),
  ('257640101076', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257340201010', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257340301001', 130, 1, '2026-10-21', 10, 8, ARRAY['FIRST_QUIZ', 'ACCURACY_80']::text[], ARRAY['1:5', '1:7']::text[], '{}'::text[]),
  ('247340301017', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('247340301039', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257480104015', 120, 1, '2026-10-21', 10, 7, ARRAY['FIRST_QUIZ']::text[], ARRAY['1:5', '1:7']::text[], '{}'::text[]),
  ('257480104006', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257340301017', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257340201006', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257480104017', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('247640101075', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257580108001', 140, 1, '2026-10-21', 10, 9, ARRAY['FIRST_QUIZ', 'ACCURACY_80']::text[], ARRAY['1:1']::text[], '{}'::text[]),
  ('257640101033', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257340301033', 140, 1, '2026-10-21', 10, 9, ARRAY['FIRST_QUIZ', 'ACCURACY_80']::text[], ARRAY['1:7']::text[], '{}'::text[]),
  ('237340101025', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257340301037', 150, 1, '2026-10-21', 10, 10, ARRAY['FIRST_QUIZ', 'ACCURACY_80', 'PERFECT_SCORE']::text[], '{}'::text[], '{}'::text[]),
  ('257620112007', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257640101006', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('247340201027', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('1111111111111', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257640101031', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('257340201005', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('267340101006', 110, 1, '2026-10-21', 10, 6, ARRAY['FIRST_QUIZ']::text[], ARRAY['1:3', '1:7', '1:9', '1:10']::text[], '{}'::text[]),
  ('237480104021', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('237480104015', 100, 0, NULL, 0, 0, '{}'::text[], '{}'::text[], '{}'::text[]),
  ('267340101034', 120, 1, '2026-10-21', 10, 7, ARRAY['FIRST_QUIZ']::text[], ARRAY['1:6', '1:7', '1:10']::text[], '{}'::text[])
ON CONFLICT (mssv) DO NOTHING;

-- 5. TASKS
INSERT INTO tasks (id, session_id, title, description, assignee_type, deadline, folder_id, is_open)
VALUES
  (1, 2, 'Bài tập thực hành: Thực hành định dạng và hoàn thiện bài tiểu luận, báo cáo học phần bằng Microsoft Word', 'Nội dung tập trung vào thực hành Microsoft Word, bao gồm:
- Thiết lập khổ giấy, căn lề, font chữ và giãn dòng theo quy định.
- Sử dụng Heading để xây dựng bố cục và tạo mục lục tự động.
- Đánh số trang, quản lý Section và định dạng Header/Footer.
- Tạo và định dạng bảng biểu, hình ảnh, chú thích.
- Những lỗi định dạng thường gặp và cách khắc phục.
- Thực hành hoàn thiện một bài tiểu luận mẫu.

Mục tiêu: Giúp sinh viên vận dụng thành thạo các công cụ Microsoft Word để trình bày bài tiểu luận và báo cáo học phần một cách khoa học, thống nhất và đúng quy định.
- Cách nôp:
[TênBan]_[TenBuoi]
VD:  BanHocThuat_Buoi2.docx', 'ALL', '2026-11-22T11:30:00.000Z', '1oXyEb-Dpey1x0whDyNMMiWhn8TOGjnfg', false)
ON CONFLICT (id) DO NOTHING;

-- 6. SUBMISSIONS (13 bài nộp duy nhất theo (task_id, mssv) kèm submission_count)
INSERT INTO submissions (id, task_id, mssv, file_name, drive_file_id, submission_count, submitted_at, status, feedback)
VALUES
  (1, 1, '267510605053', '[267510605053]_[Tran_Thi_Yen_Nhi]_Lan1_tieu_luan_1.docx', '1ztyVu5fCrfWH5s7U65CI4GqguGnXMPmU', 1, '2026-11-19T13:12:39.000Z', 'pending', ''),
  (5, 1, '257480104001', '[257480104001]_[Phan_Vu_Tram_Anh]_Lan1_Bai_tap_chuan_dau_ra_Tin_hoc_2022_-_Word.docx', '1rfx-NPlOt740YsINEdAp1BmSryG6sWB2', 1, '2026-11-19T13:25:13.000Z', 'pending', ''),
  (6, 1, '257480104006', '[257480104006]_[Doan_Hoang_Bao_Duy]_Lan2_2_bao_duy.docx', '12wsJIOmNByQDG6kqs8FuCfFJJcHtyouU', 2, '2026-11-19T13:25:18.000Z', 'rejected', ''),
  (8, 1, '267480104013', '[267480104013]_[Nguyen_Thi_Le_Tuyen]_Lan1_Bai_tap_chuan_dau_ra_Tin_hoc_2022_-_Word.docx', '1N0wGDoiXb2nOtPi5Fffx1S3DDVEt1Y-7', 1, '2026-11-20T09:02:28.000Z', 'rejected', ''),
  (9, 1, '267480104014', '[267480104014]_[Nguyen_Thi_Thanh_Tuyen]_Lan1_Bai_tap_chuan_dau_ra_Tin_hoc_2022_-_Word__Autosaved___Recovered_.docx', '13Ed8QMJP08fIw8jKk4w7Ch1e1qwLgHPx', 1, '2026-11-20T09:10:19.000Z', 'rejected', ''),
  (10, 1, '247640101081', '[247640101081]_[Huynh_Ai_Nhu]_Lan1_banhocthuat_buoi2-_Word.docx', '1BejBJARTJCEL-ZNzFhYBI-3eeXerLrKD', 1, '2026-11-20T15:20:50.000Z', 'pending', ''),
  (11, 1, '267480104006', '[267480104006]_[Pham_Truong_Kim_Nguyen]_Lan1_Tieu_luan_1.docx', '1_MDGPto1xtSVfShxezdfS_J-8J5MxliU', 1, '2026-11-20T15:33:18.000Z', 'pending', '[ĐẶC QUYỀN VOUCHER] Mã: ITC2010-30131-816'),
  (12, 1, '257510605054', '[257510605054]_[Hoang_Thi_Thanh_Trang]_Lan1_Bai_tap_chuan_dau_ra_Tin_hoc_2022_-_Word.docx', '1UbzJcv6wxiR4YLg4q_rEih8dXpmePakv', 1, '2026-11-21T04:14:15.000Z', 'pending', ''),
  (13, 1, '257620112007', '[257620112007]_[Lai_Nguyen_Duy_Manh]_Lan1_DON_DANG_KY_THUC_HIEN_LUAN_VAN.docx', '1FikhR_ktlp9ll2VEIFFvmzPZGjQpiLAw', 1, '2026-11-21T13:25:31.000Z', 'pending', ''),
  (14, 1, '257810103025', '[257810103025]_[Vo_Thanh_Cong]_Lan1_Don_dang_ky_thuc_hien_luan_van.docx', '1sEY58QM6BvSN7n0NKskav70xlHhugfCk', 1, '2026-11-22T04:18:04.000Z', 'pending', ''),
  (15, 1, '257580108007', '[257580108007]_[Pham_Dang_Hoang_Lan]_Lan1_BO_GIAO_DUC_VA_DAO_TAO.docx', '1CYj5sj9vKhIg1aU9GDMJ0n1CzuFZ_BzW', 1, '2026-11-22T09:29:38.000Z', 'pending', ''),
  (16, 1, '257480104010', '[257480104010]_[Nguyen_Thien_Phuc]_Lan3_cuong_va_phuc.docx', '10qQ4uYzl6DPZ-yNXeXAXv3-pCHkDYyxQ', 3, '2026-11-22T09:40:08.000Z', 'pending', ''),
  (18, 1, '257480104007', '[257480104007]_[Tran_Dinh_Hoang]_Lan3_Slide_1.docx.docx', '1a6u2gxx8_2I140_FGFDeVOVVE2U8bhaw', 3, '2026-11-22T11:32:33.000Z', 'pending', '')
ON CONFLICT DO NOTHING;

-- 7. DOCUMENTS (4 tài liệu)
INSERT INTO documents (id, title, category, drive_folder_id, description)
VALUES
  (1, 'Bộ file giáo trình và bài tập ngành Hệ thống thông tin', 'HTTT', '1L8M57uwnC9UscmIVgJD7WnaGv_EkD_1F', 'Tổng hợp các file giáo trình và bài tập phục vụ học tập, thực hành các học phần thuộc chuyên ngành Hệ thống thông tin.'),
  (2, 'Bộ tiểu luận mẫu ngành Hệ thống thông tin', 'HTTT', '1HioL_P31DSjXg-Rq9-q_yjSjlbLBsWY4', 'Tổng hợp các bài tiểu luận mẫu dành cho sinh viên chuyên ngành Hệ thống thông tin, phục vụ tham khảo cách triển khai nội dung và trình bày báo cáo.'),
  (3, 'Bộ tài liệu tự học tiếng Trung', 'Ngoại ngữ', '1Z0iFLF2aojo7D-aqxKTCe3R5fJEwxZyT', 'Tổng hợp giáo trình Hán ngữ, giáo trình bổ trợ và tài liệu ôn luyện HSK các cấp độ. Có kèm hướng dẫn tự học tiếng Trung.'),
  (4, 'Bộ tài liệu ôn luyện tiếng Anh', 'Ngoại ngữ', '1jfSDVl5h2ataTJYkhRlRoVW3x1Fwj5ab', 'Tổng hợp tài liệu học tập và ôn luyện cho ba loại chứng chỉ tiếng Anh: TOEIC, IELTS và VSTEP.')
ON CONFLICT (id) DO NOTHING;

-- 8. QUIZZES
INSERT INTO quizzes (id, session_id, title, description, duration_minutes, exam_question_limit, status, questions_json)
VALUES
  (1, 1, 'Chuẩn hóa Thể thức Tiểu luận & Báo cáo Học phần VNUF2', 'Kiểm tra nhanh quy chuẩn thể thức tiểu luận VNUF2: căn lề trang, font chữ, đánh số trang hỗn hợp, quy tắc bảng/hình và cách đặt tên nộp 2 file PDF.', 20, 10, 'open', '[{"id":1,"cauHoi":"Theo quy định chuẩn hóa của VNUF2, kích thước căn lề trang in (Margins) cho bài tiểu luận được thiết lập chính xác là bao nhiêu?","luaChon":["Trên: 2.0 cm; Dưới: 2.0 cm; Trái: 3.0 cm; Phải: 2.0 cm","Trên: 3.5 cm; Dưới: 3.0 cm; Trái: 3.5 cm; Phải: 2.0 cm","Trên: 3.0 cm; Dưới: 3.0 cm; Trái: 3.5 cm; Phải: 1.5 cm","Trên: 2.5 cm; Dưới: 2.5 cm; Trái: 3.0 cm; Phải: 2.0 cm"],"dapAnDung":1,"giaiThich":"Căn cứ Mục 2.1 và Bảng 2.1 của Thông báo 87/TB-PHĐHLN-ĐT: Lề trang chuẩn của VNUF2 là Top: 3.5 cm, Bottom: 3.0 cm, Left: 3.5 cm và Right: 2.0 cm."},{"id":2,"cauHoi":"Quy chuẩn bắt buộc về phông chữ (Font) và cỡ chữ (Size) cho toàn bộ phần thân bài tiểu luận là gì?","luaChon":["Font Arial, cỡ chữ 12 pt","Font Times New Roman, cỡ chữ 14 pt","Font Times New Roman, cỡ chữ 13 pt","Font Calibri, cỡ chữ 13 pt"],"dapAnDung":2,"giaiThich":"Căn cứ Bảng 2.1: Toàn bộ văn bản phải sử dụng thống nhất phông chữ Times New Roman và cỡ chữ 13 pt cho phần thân bài."},{"id":3,"cauHoi":"Thông số dãn dòng (Line spacing) và giãn đoạn (Spacing Before/After) chuẩn trong bài tiểu luận được quy định như thế nào?","luaChon":["Line spacing: 1.5 lines; Before: 6 pt, After: 6 pt","Line spacing: 1.15 lines; Before: 0 pt, After: 0 pt","Line spacing: Multiple 1.3; Before: 0 pt, After: 6 pt","Line spacing: 1.5 lines; Before: 0 pt, After: 0 pt"],"dapAnDung":3,"giaiThich":"Căn cứ Bảng 2.1: Dãn dòng đặt ở chế độ 1.5 lines và giãn đoạn trước/sau là 0 pt trước, 0 pt sau (0pt 0pt)."},{"id":4,"cauHoi":"Quy định đánh số trang hỗn hợp trong bài tiểu luận VNUF2 yêu cầu đánh số như thế nào?","luaChon":["Đánh số Ả Rập (1, 2, 3...) từ trang bìa đến hết bài","Trang phụ đánh chữ cái (a, b, c...), phần nội dung chính đánh số Ả Rập (1, 2, 3...)","Trang phụ đánh số La Mã thường (i, ii, iii...), phần nội dung chính đánh số Ả Rập (1, 2, 3...) bắt đầu từ số 1","Không đánh số trang phụ, chỉ đánh số La Mã cho phần nội dung chính"],"dapAnDung":2,"giaiThich":"Căn cứ Mục 2.2: Các trang phụ (Mục lục, Danh mục bảng/hình...) đánh số La Mã thường (i, ii, iii...), còn phần nội dung chính (từ Phần 1 đến hết) đánh số Ả Rập (1, 2, 3...) bắt đầu lại từ số 1."},{"id":5,"cauHoi":"Hệ thống đánh số mục/tiêu đề trong bài tiểu luận cho phép phân cấp tối đa bao nhiêu cấp?","luaChon":["Tối đa 2 cấp (1., 1.1.)","Tối đa 3 cấp (1., 1.1., 1.1.1.)","Tối đa 4 cấp (1., 1.1., 1.1.1., 1.1.1.1.)","Tối đa 5 cấp (1., 1.1., 1.1.1., 1.1.1.1., 1.1.1.1.1.)"],"dapAnDung":2,"giaiThich":"Căn cứ Mục 2.2 và Tiêu chí 6 trong Checklist: Hệ thống tiêu đề sử dụng số Ả Rập phân cấp tối đa 4 cấp (1., 1.1., 1.1.1., 1.1.1.1.), sau mỗi số phân cấp có dấu chấm."},{"id":6,"cauHoi":"Vị trí đặt tên Bảng và tên Hình trong bài tiểu luận được quy định chuẩn như thế nào?","luaChon":["Tên Bảng và tên Hình đều đặt ở phía trên","Tên Bảng đặt ở PHÍA TRÊN bảng; tên Hình đặt ở PHÍA DƯỚI ngay sau hình","Tên Bảng đặt ở PHÍA DƯỚI bảng; tên Hình đặt ở PHÍA TRÊN hình","Tên Bảng và tên Hình đều đặt ở phía dưới"],"dapAnDung":1,"giaiThich":"Căn cứ Mục 2.3: Tên bảng và số thứ tự đặt ở PHÍA TRÊN bảng; trong khi tên hình và số thứ tự đặt ở PHÍA DƯỚI ngay sau hình, căn giữa."},{"id":7,"cauHoi":"Vị trí đặt số trang và kiểu căn lề đoạn văn (Alignment) bắt buộc đối với toàn bộ phần thân bài là gì?","luaChon":["Số trang ở lề trên bên phải; đoạn văn căn trái (Align Left)","Số trang ở lề dưới chính giữa (Footer Center); đoạn văn căn đều hai bên (Justified)","Số trang ở lề dưới bên phải; đoạn văn căn đều hai bên (Justified)","Số trang ở lề dưới chính giữa (Footer Center); đoạn văn căn giữa (Center)"],"dapAnDung":1,"giaiThich":"Căn cứ Bảng 2.1: Căn lề đoạn văn bắt buộc là Justified (Ctrl + J) và vị trí số trang nằm ở lề dưới, chính giữa (Footer Center)."},{"id":8,"cauHoi":"Tài liệu hướng dẫn chuẩn hóa bài tiểu luận của Ban Học thuật – CLB Tin học VNUF2 được xây dựng căn cứ trên văn bản pháp lý nào của Phân hiệu?","luaChon":["Thông báo số 78/TB-PHĐHLN-ĐT","Thông báo số 87/TB-PHĐHLN-ĐT","Quyết định số 102/QĐ-PHĐHLN-ĐT","Hướng dẫn số 45/HD-PHĐHLN-CNTT"],"dapAnDung":1,"giaiThich":"Căn cứ Mục 1.1: Tài liệu dựa trên Thông báo số 87/TB-PHĐHLN-ĐT của Phân hiệu Trường Đại học Lâm nghiệp tại tỉnh Đồng Nai về hướng dẫn viết tiểu luận kết thúc học phần bậc Đại học."},{"id":9,"cauHoi":"Để ngắt riêng phần trang phụ (đánh số i, ii...) và phần nội dung chính (đánh số 1, 2...), sinh viên cần thực hiện thao tác nào trong MS Word?","luaChon":["Insert -> Page Break","Layout -> Breaks -> Next Page (Section Break)","Insert -> Blank Page","Layout -> Columns -> Two"],"dapAnDung":1,"giaiThich":"Căn cứ Mục 2.2: Sinh viên phải chèn Section Break (Layout -> Breaks -> Next Page) giữa các trang phụ và Phần 1 để chia văn bản thành các phần độc lập."},{"id":10,"cauHoi":"Sau khi chèn Section Break, để đánh số trang Phần 1 bắt đầu lại từ số 1 mà không làm mất số La Mã ở trang phụ, thao tác quan trọng cần làm ở Header/Footer là gì?","luaChon":["Tích chọn Different First Page","Tắt chế độ Link to Previous (Uncheck Link to Previous)","Tích chọn Different Odd & Even Pages","Xóa toàn bộ Footer của trang trước"],"dapAnDung":1,"giaiThich":"Căn cứ Mục 2.2: Phải hủy liên kết với phần trước bằng cách tắt (uncheck) ''Link to Previous'' ở thanh công cụ Header & Footer trước khi định dạng lại số trang bắt đầu từ 1."},{"id":11,"cauHoi":"Giả sử trong Phần 2 của bài tiểu luận có sử dụng một bảng dữ liệu xuất hiện đầu tiên, tên bảng đó phải được đánh số như thế nào?","luaChon":["Bảng 1: ...","Bảng 2.1: ...","Bảng 1.2: ...","Bảng A.2: ..."],"dapAnDung":1,"giaiThich":"Căn cứ Mục 2.3: Số thứ tự bảng phải gắn với số thứ tự của phần chứa nó. Bảng thứ nhất nằm trong Phần 2 sẽ được đánh số là ''Bảng 2.1: ...''."},{"id":12,"cauHoi":"Khi trích dẫn một tài liệu có từ 3 tác giả trở lên (ví dụ: Dương Tấn Nhựt, Nguyễn Văn Lâm, Trần Minh Tâm, Lê Hoàng Phúc năm 2010), cách ghi trích dẫn nào sau đây là ĐÚNG chuẩn?","luaChon":["Theo Dương Tấn Nhựt, Nguyễn Văn Lâm, Trần Minh Tâm, Lê Hoàng Phúc (2010)...","Theo Dương Tấn Nhựt et al. (2010)...","Theo Dương Tấn Nhựt và cộng sự (2010)...","Theo Nhựt, Lâm, Tâm, Phúc (2010)..."],"dapAnDung":2,"giaiThich":"Căn cứ Bảng 2 (Mục 2.4): Với tài liệu từ 3 tác giả trở lên, chỉ ghi tên tác giả đầu kèm theo cụm từ ''và cộng sự'' cùng năm xuất bản."},{"id":13,"cauHoi":"Khi thực hiện trích dẫn nguyên văn (đặt câu trích trong dấu ngoặc kép), thông tin nào bắt buộc phải bổ sung thêm vào trong ngoặc đơn ngoài tên tác giả và năm xuất bản?","luaChon":["Tên nhà xuất bản","Số trang (ví dụ: tr. 19)","Tên chương sách","Địa danh xuất bản"],"dapAnDung":1,"giaiThich":"Căn cứ Bảng 2 (Mục 2.4): Khi trích dẫn nguyên văn, bắt buộc phải thêm số trang vào trong ngoặc đơn. Ví dụ: Dương Tấn Nhựt (2004, tr. 19) nêu rõ: \"...\"."},{"id":14,"cauHoi":"Theo Bảng 3, thứ tự sắp xếp các khối ngôn ngữ/nguồn trong Danh mục tài liệu tham khảo từ trên xuống dưới được quy định như thế nào?","luaChon":["Tiếng Anh -> Tiếng Việt -> Ngoại ngữ khác -> Trang web","Tiếng Việt -> Tiếng Anh -> Ngoại ngữ khác -> Trang web / Nguồn số","Xếp chung tất cả các ngôn ngữ theo thứ tự ABC -> Trang web ở cuối","Trang web -> Tiếng Việt -> Tiếng Anh -> Ngoại ngữ khác"],"dapAnDung":1,"giaiThich":"Căn cứ Bảng 3 (Mục 2.4): Danh mục tài liệu tham khảo phải được phân nhóm và xếp theo thứ tự: 1. Tiếng Việt -> 2. Tiếng Anh -> 3. Ngoại ngữ khác -> 4. Trang web / Nguồn số đặt ở cuối cùng."},{"id":15,"cauHoi":"Sự khác biệt cốt lõi trong quy tắc sắp xếp thứ tự ABC giữa tài liệu Tiếng Việt và tài liệu Tiếng Anh ở Danh mục tài liệu tham khảo là gì?","luaChon":["Tiếng Việt xếp theo HỌ tác giả; Tiếng Anh xếp theo TÊN tác giả","Tiếng Việt xếp theo TÊN tác giả; Tiếng Anh xếp theo HỌ tác giả","Cả hai đều xếp theo HỌ tác giả","Cả hai đều xếp theo năm xuất bản từ cũ đến mới"],"dapAnDung":1,"giaiThich":"Căn cứ Bảng 3 (Mục 2.4): Tài liệu Tiếng Việt được xếp theo thứ tự ABC của TÊN tác giả, trong khi tài liệu Tiếng Anh xếp theo thứ tự ABC của HỌ tác giả."},{"id":16,"cauHoi":"Khi nộp bài tiểu luận kết thúc học phần về trường, sinh viên phải xuất file sang định dạng nào và tách thành mấy file?","luaChon":["Định dạng Word (.docx), gộp chung trong 01 file duy nhất","Định dạng PDF (.pdf), tách thành đúng 02 file độc lập (File nội dung và File thông tin sinh viên)","Định dạng nén (.zip/.rar) chứa 03 file: Bìa, Nội dung, Phụ lục","Định dạng PDF (.pdf) cho nội dung và Word (.docx) cho thông tin sinh viên"],"dapAnDung":1,"giaiThich":"Căn cứ Mục 3.1: Sinh viên phải xuất ra định dạng PDF và tách thành đúng 02 file độc lập: File 1 (Nội dung) và File 2 (Thông tin sinh viên theo Phụ lục 02)."},{"id":17,"cauHoi":"Cấu trúc đặt tên file PDF cho phần nội dung bài tiểu luận nào sau đây là ĐÚNG quy cách?","luaChon":["175850103123.K62_QLDD.NguyenVanBen.noidung.lichsudang.pdf","K62_QLDD.175850103123.NguyenVanBen.noidung.lichsudang.pdf","K62_QLDD_175850103123_NguyenVanBen_noidung_lichsudang.pdf","K62_QLDD.175850103123.Nguyễn Văn Bền.noidung.lichsudang.pdf"],"dapAnDung":1,"giaiThich":"Căn cứ Mục 3.2: Tên file viết liền, không dấu, ngăn cách bởi dấu chấm theo đúng cấu trúc: Lớp.MãSốSinhViên.HọVàTênSinhViên.noidung.TênHọcPhần.pdf."},{"id":18,"cauHoi":"Địa chỉ email chính thức để sinh viên gửi 2 file PDF bài tiểu luận kết thúc học phần là gì?","luaChon":["daotao@vnuf2.edu.vn","nopbaitieuluan@vnuf2.edu.vn","clbtinhoc@vnuf2.edu.vn","khaothi@vnuf2.edu.vn"],"dapAnDung":1,"giaiThich":"Căn cứ Mục 3.1: Sinh viên gửi 02 file PDF độc lập về địa chỉ email: nopbaitieuluan@vnuf2.edu.vn."},{"id":19,"cauHoi":"Theo Bảng 4.1, bộ Checklist tự rà soát bài viết trước khi nộp bài bao gồm bao nhiêu tiêu chí?","luaChon":["5 tiêu chí","8 tiêu chí","10 tiêu chí","12 tiêu chí"],"dapAnDung":2,"giaiThich":"Căn cứ Mục 4 (Bảng 4.1): Bộ Checklist tự rà soát bài tiểu luận bao gồm 10 tiêu chí bắt buộc từ khổ giấy, font chữ đến quy cách tách và đặt tên file PDF."},{"id":20,"cauHoi":"Trong buổi thực hành của CLB Tin học VNUF2, sản phẩm file Word template đầu ra của mỗi thành viên phải được đặt tên như thế nào để nghiệm thu?","luaChon":["BaiTapThucHanh_HoTen.docx","Template_TieuLuan_HoTen.docx","TieuLuanChuan_MSSV.docx","VNUF2_Template_HoTen.pdf"],"dapAnDung":1,"giaiThich":"Căn cứ Mục 5.1: Mỗi thành viên hoàn thiện 1 file Word template và lưu với tên chuẩn là Template_TieuLuan_HoTen.docx."},{"id":21,"cauHoi":"Trong file thực hành sai định dạng, câu ''Theo Dương Tấn Nhựt - 2004, quản lý thời gian là yếu tố quyết định...'' đang mắc lỗi trích dẫn gì và sửa lại thế nào cho đúng?","luaChon":["Sai dấu gạch ngang, phải sửa thành: Theo Dương Tấn Nhựt (2004), quản lý thời gian...","Thiếu số trang, phải sửa thành: Theo Dương Tấn Nhựt - 2004 (tr. 15)...","Sai vị trí năm, phải đưa năm lên trước tên tác giả","Không được viết họ và tên đệm, chỉ viết: Theo Nhựt (2004)..."],"dapAnDung":0,"giaiThich":"Khi tên tác giả là thành phần của câu, năm xuất bản phải được đặt trong dấu ngoặc đơn ngay sau tên tác giả: Dương Tấn Nhựt (2004)."},{"id":22,"cauHoi":"Trong file thực hành, câu trích dẫn ''Theo Nhựt, Lâm (2004), bốn thành phần này tạo thành một chu trình khép kín'' sai ở điểm nào theo quy định?","luaChon":["Không được dùng dấu phẩy mà phải dùng dấu chấm phẩy","Tài liệu tiếng Việt có 2 tác giả phải ghi đầy đủ họ tên cả 2 tác giả, nối với nhau bằng chữ ''và'': Theo Dương Tấn Nhựt và Nguyễn Văn Lâm (2004)...","Phải ghi là: Theo Nhựt và cộng sự (2004)...","Năm xuất bản phải đặt ở cuối câu"],"dapAnDung":1,"giaiThich":"Căn cứ Bảng 2 (Mục 2.4): Đối với tài liệu có 2 tác giả, phải trích đầy đủ tên cả 2 tác giả nối bằng từ ''và'' (Theo Dương Tấn Nhựt và Nguyễn Văn Lâm (2004)...)."},{"id":23,"cauHoi":"Trong file thực hành, danh mục Tài liệu tham khảo đang đặt 2 đường link trang web ở vị trí số 1 và số 2. Để chuẩn hóa, sinh viên cần xử lý như thế nào?","luaChon":["Giữ nguyên vị trí nhưng xóa chữ ''Link tham khảo:''","Xóa bỏ hoàn toàn các trang web vì tiểu luận không cho phép trích dẫn web","Chuyển toàn bộ các đường link trang web xuống vị trí cuối cùng của Danh mục tài liệu tham khảo (sau khối Tiếng Việt và Tiếng Anh)","Đưa các đường link trang web vào phần Phụ lục"],"dapAnDung":2,"giaiThich":"Căn cứ Bảng 3 (Mục 2.4): Trang web / Nguồn số phải được đặt ở nhóm số 4 (cuối cùng của danh mục tài liệu tham khảo), và chỉ ghi đường dẫn URL chuẩn, không ghi chữ ''Link tham khảo:''."},{"id":24,"cauHoi":"Khi sắp xếp 4 tác giả Tiếng Việt sau trong Danh mục tài liệu tham khảo: Ngô Xuân Bình (2003), Dương Tấn Nhựt (2004), Nguyễn Văn Lâm (2008), Bùi Thị Lan (2015), thứ tự đúng từ trên xuống dưới là gì?","luaChon":["Bùi Thị Lan -> Dương Tấn Nhựt -> Ngô Xuân Bình -> Nguyễn Văn Lâm","Ngô Xuân Bình -> Bùi Thị Lan -> Nguyễn Văn Lâm -> Dương Tấn Nhựt","Ngô Xuân Bình -> Dương Tấn Nhựt -> Nguyễn Văn Lâm -> Bùi Thị Lan","Dương Tấn Nhựt -> Nguyễn Văn Lâm -> Bùi Thị Lan -> Ngô Xuân Bình"],"dapAnDung":1,"giaiThich":"Tài liệu Tiếng Việt xếp theo thứ tự ABC của TÊN tác giả: Bình (Ngô Xuân Bình) -> Lan (Bùi Thị Lan) -> Lâm (Nguyễn Văn Lâm) -> Nhựt (Dương Tấn Nhựt)."},{"id":25,"cauHoi":"Trong phần 2.2 của file thực hành, ''Hình 2: Số giờ tự học theo tuần'' đang mắc những lỗi trình bày nào?","luaChon":["Chỉ sai cỡ chữ của tên hình","Tên hình đang đặt ở PHÍA TRÊN hình và đánh số thiếu cấp phần (phải chuyển xuống PHÍA DƯỚI hình và đổi thành Hình 2.2)","Hình ảnh chưa được đóng khung viền","Tên hình phải căn lề phải thay vì căn lề trái"],"dapAnDung":1,"giaiThich":"Theo quy định: Tên hình bắt buộc phải đặt ở PHÍA DƯỚI ngay sau hình, căn giữa, và đánh số theo Phần (vì nằm ở Phần 2 và là hình thứ hai nên phải đánh số là Hình 2.2)."},{"id":26,"cauHoi":"Trong phần 2.2 của file thực hành, ''Bảng 1: Thống kê điểm trung bình học kỳ'' đang mắc lỗi gì?","luaChon":["Tên bảng đang đặt ở PHÍA DƯỚI bảng và đánh số sai (phải chuyển lên PHÍA TRÊN bảng và sửa thành Bảng 2.1)","Bảng có quá nhiều cột so với quy định","Tên bảng đang in nghiêng","Số liệu trong bảng chưa được làm tròn"],"dapAnDung":0,"giaiThich":"Theo quy định: Tên bảng phải đặt ở PHÍA TRÊN bảng và đánh số gắn liền với Phần chứa nó (nằm ở Phần 2, bảng đầu tiên nên phải là Bảng 2.1)."},{"id":27,"cauHoi":"Khi thiết lập Style Normal cho phần nội dung văn bản chính (Body Text) theo chuẩn tiểu luận VNUF2, độ thụt lề dòng đầu tiên (First line indent) nên được cài đặt là bao nhiêu?","luaChon":["0 cm (Không thụt đầu dòng)","1.0 cm (hoặc 1.27 cm chuẩn tab)","2.5 cm","3.5 cm"],"dapAnDung":1,"giaiThich":"Để trình bày đoạn văn rõ ràng theo chuẩn văn bản học thuật VNUF2, dòng đầu tiên của mỗi đoạn văn (First line indent) được thiết lập thụt vào 1 cm."},{"id":28,"cauHoi":"Khi thiết lập văn bản nằm bên trong Bảng số liệu (Table), tại sao không nên dùng trực tiếp Style Normal có thụt đầu dòng (First line indent 1 cm)?","luaChon":["Vì chữ trong bảng sẽ bị đổi sang màu xanh","Vì thụt đầu dòng 1 cm sẽ làm chữ trong các ô bảng bị lệch lề, hẹp không gian và mất thẩm mỹ (nên tạo Style Table riêng có Left indent = 0)","Vì Word không cho phép áp dụng Style Normal vào trong bảng","Vì chữ trong bảng bắt buộc phải dùng font chữ khác"],"dapAnDung":1,"giaiThich":"Trong ô bảng có diện tích hẹp, nếu dùng Style có First line indent 1 cm sẽ khiến chữ bị đẩy lùi vào trong gây lệch cột tiêu đề. Do đó cần dùng style riêng cho bảng với Indentation = 0."},{"id":29,"cauHoi":"Trong hộp thoại ''Define new Multilevel list'', mục ''Link level to style'' có tác dụng gì?","luaChon":["Thay đổi màu sắc của số thứ tự","Gắn kết cấp độ đánh số hiện tại (Level 1, 2, 3...) với một Style tiêu đề tương ứng (Heading 1, 2, 3...) để tự động đánh số và làm Mục lục","Tạo đường dẫn siêu liên kết (Hyperlink) ra trang web bên ngoài","Sao chép định dạng sang một file Word khác"],"dapAnDung":1,"giaiThich":"Mục ''Link level to style'' giúp liên kết từng cấp độ số (ví dụ Level 2 -> 1.1) vào đúng Style (ví dụ Heading 2). Nhờ đó khi gán Heading, số thứ tự sẽ tự động nhảy đúng cấp."},{"id":30,"cauHoi":"Mặc định khi chèn Mục lục tự động (Automatic Table of Contents), Word chỉ hiển thị tối đa 3 cấp tiêu đề (Heading 1 đến Heading 3). Làm thế nào để hiển thị đủ 4 cấp theo quy định?","luaChon":["Gõ tay thêm cấp thứ 4 vào bảng mục lục","Vào References -> Table of Contents -> Custom Table of Contents... và tăng thông số tại ô ''Show levels'' lên thành 4","Bôi đen bảng mục lục và nhấn phím Tab 4 lần","Đổi toàn bộ Heading 4 thành Heading 3"],"dapAnDung":1,"giaiThich":"Trong hộp thoại Custom Table of Contents, mục ''Show levels'' mặc định là 3. Tăng con số này lên 4 sẽ giúp Word quét và hiển thị từ Heading 1 đến Heading 4."},{"id":31,"cauHoi":"Sau khi dùng ''Custom Table of Contents'' để tạo mục lục 4 cấp, nếu nội dung bài viết có sự thay đổi về số trang hoặc tiêu đề, sinh viên làm cách nào để cập nhật lại Mục lục?","luaChon":["Phải xóa mục lục cũ đi và vào Custom Table of Contents tạo lại từ đầu","Nhấp chuột phải trực tiếp vào vùng bảng Mục lục -> chọn ''Update Field'' -> chọn ''Update entire table''","Nhấn tổ hợp phím Ctrl + S để Word tự cập nhật","Vào tab Layout -> chọn Refresh"],"dapAnDung":1,"giaiThich":"Dù dùng Custom Table of Contents không có khung nổi như Automatic Table, bạn chỉ cần chuột phải trực tiếp vào mục lục chọn ''Update Field'' (hoặc nhấn F9) là cập nhật được bình thường."},{"id":32,"cauHoi":"Tại sao khi cập nhật Mục lục tự động, đôi khi các dòng mục lục cấp 1, cấp 2 lại bị mất định dạng in đậm hoặc sai font chữ so với tiêu đề ngoài trang giấy?","luaChon":["Do máy tính bị nhiễm virus macro","Do giao diện của Mục lục được quyết định bởi hệ thống style TOC (TOC 1, TOC 2, TOC 3...) hoặc do ban đầu bôi đen toàn bài gán đè style Normal gây xung đột","Do Word không hỗ trợ in đậm trong phần Mục lục","Do chưa chuyển file sang định dạng PDF"],"dapAnDung":1,"giaiThich":"Mục lục sử dụng các style TOC 1, TOC 2... để hiển thị. Để khắc phục triệt để, chỉ cần Modify lại style TOC 1, TOC 2 sang Times New Roman, cỡ 13, Bold."},{"id":33,"cauHoi":"Để tạo tự động ''Danh mục bảng'' và ''Danh mục hình'' chính xác mà không phải gõ tay từng dòng và chấm từng dấu chấm, sinh viên nên sử dụng công cụ nào trong tab References?","luaChon":["Insert Footnote và Insert Endnote","Insert Caption (để đánh nhãn Bảng/Hình) kết hợp với Insert Table of Figures (để xuất danh mục tự động)","Mark Entry và Insert Index","Cross-reference và SmartArt"],"dapAnDung":1,"giaiThich":"Sử dụng Insert Caption giúp quản lý tên Bảng/Hình tự động nhảy số. Sau đó dùng Insert Table of Figures sẽ trích xuất toàn bộ tên Bảng hoặc Hình ra danh mục chỉ trong 1 cú click."},{"id":34,"cauHoi":"Trong file thực hành, đoạn văn thứ 2 của mục 1.1 có một khoảng trắng thụt đầu dòng rất dài do người soạn bấm phím Space (dấu cách) nhiều lần. Cách xử lý chuẩn hóa đúng là gì?","luaChon":["Giữ nguyên vì nhìn đã thụt vào giống quy định","Xóa toàn bộ các dấu cách (Space) thừa ở đầu dòng và thiết lập First line indent (hoặc dùng phím Tab) trong Paragraph/Style Normal","Bấm thêm dấu cách cho các đoạn văn khác để đồng bộ","Chuyển đoạn văn đó sang căn giữa (Center)"],"dapAnDung":1,"giaiThich":"Tuyệt đối không dùng phím Space để thụt đầu dòng vì khoảng cách sẽ không đều khi căn Justified. Phải xóa khoảng trắng thừa và dùng thuộc tính First line indent trong Paragraph."},{"id":35,"cauHoi":"Trong file thực hành có ''Phụ lục 2. Trang thông tin sinh viên (nộp thành file riêng, không đưa vào file nội dung)''. Khi hoàn thiện bài nộp, sinh viên xử lý phần này như thế nào?","luaChon":["Xóa bỏ luôn không cần nộp","Giữ nguyên ở trang cuối cùng của file nội dung bài tiểu luận","Tách riêng trang thông tin sinh viên này ra một file độc lập và xuất thành file PDF thứ 2 có hậu tố ''.thongtin.TenHocPhan.pdf''","Chuyển trang thông tin sinh viên lên đặt ngay sau trang bìa của file nội dung"],"dapAnDung":2,"giaiThich":"Căn cứ Mục 3.1 và 3.2: Trang thông tin sinh viên (Phụ lục 02) không được để chung trong file nội dung mà phải tách thành File 2 độc lập (.thongtin.TenHocPhan.pdf)."},{"id":36,"cauHoi":"Trong cửa sổ Modify Style (ví dụ khi tạo style mới hoặc sửa Heading), mục ''Style for following paragraph'' được chọn là ''Normal'' mang lại lợi ích gì khi soạn thảo?","luaChon":["Giúp biến toàn bộ các đoạn văn phía trên thành Heading","Khi gõ xong dòng tiêu đề và nhấn phím Enter xuống dòng, đoạn văn tiếp theo sẽ tự động chuyển về kiểu chữ Normal (thân bài) mà không bị dính định dạng tiêu đề","Giúp khóa file Word không cho người khác chỉnh sửa","Tự động kiểm tra lỗi chính tả tiếng Việt"],"dapAnDung":1,"giaiThich":"Cài đặt ''Style for following paragraph: Normal'' giúp sau khi gõ xong tiêu đề và nhấn Enter, dòng mới tự động trở về định dạng văn bản thân bài rất tiện lợi."},{"id":37,"cauHoi":"Theo cấu trúc chuẩn, hệ thống tiêu đề cấp 1 (Heading 1) của phần nội dung chính trong bài tiểu luận gồm những phần nào?","luaChon":["Chương 1: Cơ sở lý luận; Chương 2: Thực trạng; Chương 3: Giải pháp","PHẦN 1. MỞ ĐẦU; PHẦN 2. NỘI DUNG; PHẦN 3. KẾT LUẬN VÀ KIẾN NGHỊ","Mục 1: Đặt vấn đề; Mục 2: Giải quyết vấn đề; Mục 3: Tổng kết","Bài 1; Bài 2; Bài 3"],"dapAnDung":1,"giaiThich":"Căn cứ Mục 1.2 và bố cục chuẩn tiểu luận VNUF2: Bài tiểu luận được chia làm cấu trúc 3 phần chuẩn gồm: Phần 1. Mở đầu, Phần 2. Nội dung, và Phần 3. Kết luận và kiến nghị."},{"id":38,"cauHoi":"Để tránh lỗi bảng số liệu bị ngắt làm đôi qua 2 trang mà trang thứ 2 không có dòng tiêu đề cột (Header), hoặc muốn lặp lại dòng tiêu đề bảng khi bảng dài qua trang mới, ta dùng tính năng nào?","luaChon":["Bôi đen dòng đầu tiên của bảng -> vào tab Layout (Table Tools) -> chọn ''Repeat Header Rows''","Cắt bảng thành 2 bảng nhỏ thủ công","Thu nhỏ cỡ chữ trong bảng xuống 8 pt","Vào tab Design -> chọn Table Borders"],"dapAnDung":0,"giaiThich":"Tính năng ''Repeat Header Rows'' trong Table Layout giúp tự động lặp lại dòng tiêu đề cột ở đầu trang mới nếu bảng dữ liệu kéo dài sang trang tiếp theo."},{"id":39,"cauHoi":"Trong cửa sổ ''Define new Multilevel list'', ở mục ''Follow number with'' (Theo sau số thứ tự là ký tự gì), lựa chọn nào giúp khoảng cách giữa số thứ tự tiêu đề (1.1.) và chữ tiêu đề đều và đẹp nhất?","luaChon":["Nothing (Không có khoảng cách)","Space (Một dấu cách đơn) hoặc Tab character (Ký tự Tab được căn chỉnh hợp lý)","New Line (Xuống dòng mới)","Hyphen (Dấu gạch ngang)"],"dapAnDung":1,"giaiThich":"Sử dụng ''Space'' giúp chữ cách số đúng 1 khoảng trắng gọn gàng (như trong hình cấu hình chuẩn), tránh tình trạng ''Tab character'' mặc định quá rộng làm tiêu đề bị đẩy xa khỏi số thứ tự."},{"id":40,"cauHoi":"Ở ngay đầu file thực hành có khung ''GHI CHÚ – XÓA KHUNG NÀY TRƯỚC KHI HOÀN THIỆN...''. Khi hoàn tất việc sửa định dạng để lưu thành file Template nộp cho Ban Học thuật, sinh viên cần làm gì với khung này?","luaChon":["Đổi font chữ của khung đó sang Times New Roman cỡ 13 rồi giữ lại","Xóa bỏ hoàn toàn khung ghi chú này để trang đầu tiên của file chính thức là Trang bìa chuẩn","Chuyển khung ghi chú này xuống phần Phụ lục","Đổi màu chữ khung ghi chú sang màu trắng để ẩn đi"],"dapAnDung":1,"giaiThich":"Khung ghi chú chỉ chứa đề bài hướng dẫn thực hành. Trước khi xuất sản phẩm hoàn thiện (Template_TieuLuan_HoTen.docx), bắt buộc phải xóa bỏ khung này để trang bìa nằm đúng ở trang đầu tiên."}]'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- 9. QUIZ RESULTS (22 kết quả)
INSERT INTO quiz_results (id, quiz_id, mssv, score, correct_count, total_count, answers_json, submitted_at, time_spent_seconds, is_official)
VALUES
  (1, 1, '257480104012', 70, 7, 10, '{"1":1,"2":2,"3":3,"4":2,"5":3,"6":3,"7":0,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T13:37:44.000Z', 211, true),
  (2, 1, '257580108007', 100, 9, 10, '{"1":1,"2":2,"3":3,"4":2,"5":2,"6":1,"7":2,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T13:37:57.000Z', 280, true),
  (3, 1, '267340101006', 60, 6, 10, '{"1":1,"2":2,"3":0,"4":2,"5":2,"6":1,"7":0,"8":1,"9":3,"10":0}'::jsonb, '2026-10-21T13:38:29.000Z', 323, true),
  (4, 1, '257480104015', 70, 7, 10, '{"1":1,"2":2,"4":2,"5":1,"6":1,"7":3,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T13:38:35.000Z', 208, true),
  (5, 1, '267510605053', 70, 7, 10, '{"1":1,"2":2,"3":3,"4":0,"5":2,"6":1,"7":2,"8":0,"9":1,"10":1}'::jsonb, '2026-10-21T13:38:52.000Z', 210, true),
  (6, 1, '267340101034', 70, 7, 10, '{"1":1,"2":2,"3":3,"4":2,"5":2,"6":2,"7":0,"8":1,"9":1,"10":0}'::jsonb, '2026-10-21T13:39:32.000Z', 359, true),
  (7, 1, '257510605054', 70, 7, 10, '{"1":1,"2":2,"3":1,"4":2,"5":2,"6":1,"7":2,"8":1,"9":1,"10":0}'::jsonb, '2026-10-21T13:39:52.000Z', 445, true),
  (8, 1, '257640101107', 100, 10, 10, '{"1":1,"2":2,"3":3,"4":2,"5":2,"6":1,"7":1,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T13:40:15.000Z', 350, true),
  (9, 1, '267340301031', 80, 8, 10, '{"1":2,"2":2,"3":3,"4":2,"5":2,"6":1,"7":1,"8":1,"9":1,"10":0}'::jsonb, '2026-10-21T13:40:36.000Z', 187, true),
  (10, 1, '257850103020', 50, 5, 10, '{"1":2,"2":2,"3":1,"4":2,"5":1,"6":1,"7":3,"8":1,"10":1}'::jsonb, '2026-10-21T13:40:48.000Z', 298, true),
  (11, 1, '257810103025', 70, 7, 10, '{"1":1,"2":2,"3":3,"4":2,"5":2,"6":2,"7":3,"8":2,"9":1,"10":1}'::jsonb, '2026-10-21T13:40:51.000Z', 233, true),
  (12, 1, '247850103022', 70, 7, 10, '{"1":1,"2":2,"3":1,"4":0,"5":2,"6":1,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T13:40:58.000Z', 417, true),
  (13, 1, '267480104006', 90, 9, 10, '{"1":1,"2":2,"3":3,"4":0,"5":2,"6":1,"7":1,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T13:41:04.000Z', 363, true),
  (14, 1, '267480104014', 80, 8, 10, '{"1":1,"2":2,"3":3,"4":0,"5":2,"6":2,"7":1,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T13:42:01.000Z', 350, true),
  (15, 1, '257580108001', 90, 9, 10, '{"1":3,"2":2,"3":3,"4":2,"5":2,"6":1,"7":1,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T13:42:05.000Z', 435, true),
  (16, 1, '247640101047', 100, 10, 10, '{"1":1,"2":2,"3":3,"4":2,"5":2,"6":1,"7":1,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T13:42:09.000Z', 197, true),
  (17, 1, '267480104013', 80, 8, 10, '{"1":1,"2":2,"3":3,"4":0,"5":2,"6":3,"7":1,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T13:44:47.000Z', 216, true),
  (18, 1, '257480104007', 90, 9, 10, '{"1":1,"2":2,"3":3,"4":2,"5":2,"6":1,"7":1,"8":0,"9":1,"10":1}'::jsonb, '2026-10-21T14:52:24.000Z', 152, true),
  (19, 1, '257340301001', 80, 8, 10, '{"1":1,"2":2,"3":3,"4":2,"5":3,"6":1,"7":2,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T15:07:12.000Z', 190, true),
  (20, 1, '257340301033', 90, 9, 10, '{"1":1,"2":2,"3":3,"4":2,"5":2,"6":1,"7":2,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T15:10:13.000Z', 412, true),
  (21, 1, '257340301037', 100, 10, 10, '{"1":1,"2":2,"3":3,"4":2,"5":2,"6":1,"7":1,"8":1,"9":1,"10":1}'::jsonb, '2026-10-21T15:14:10.000Z', 178, true),
  (22, 1, '237340201005', 80, 8, 10, '{"1":2,"2":2,"3":3,"4":2,"5":2,"6":1,"7":1,"8":3,"9":1,"10":1}'::jsonb, '2026-10-21T16:39:45.000Z', 77, true)
ON CONFLICT (id) DO NOTHING;

-- 10. ABSENCE REQUESTS (8 đơn vắng)
INSERT INTO absence_requests (id, session_id, mssv, reason, details, evidence_link, submitted_at, status, feedback, reviewer_mssv, reviewed_at)
VALUES
  (1, 2, '247640101047', 'TRUNG_LICH_HOC', 'Dạ do em chốt lịch làm trong ngày cn nên k xin nghỉ để tham gia với clb đc ạ. Dạ nếu được mong clb mình báo lịch tham gia sớm hơn để dễ sắp xếp lịch trình hơn ạ', NULL, '2026-11-19T08:19:00.000Z', 'approved', '', '257480104007', '2026-11-19T14:49:00.000Z'),
  (2, 2, '257480104022', 'LY_DO_SUC_KHOE', 'bị bệnh ạ', NULL, '2026-11-19T08:39:00.000Z', 'approved', '', '257480104007', '2026-11-19T13:19:00.000Z'),
  (3, 2, '257580108005', 'LY_DO_SUC_KHOE', 'Người bị mệt với chóng mặt nên xin phép vắng buổi sinh hoạt học thuật hôm nay ạ', NULL, '2026-11-19T08:45:00.000Z', 'approved', '', '257480104007', '2026-11-19T13:19:00.000Z'),
  (4, 2, '257580108011', 'LY_DO_SUC_KHOE', 'Cảm,ho', NULL, '2026-11-19T08:57:00.000Z', 'approved', '', '257480104007', '2026-11-19T13:19:00.000Z'),
  (5, 2, '257340201012', 'LY_DO_KHAC', 'Vướng lịch làm thêm, không  sắp xếp được thời gian để tham gia', NULL, '2026-11-19T10:20:00.000Z', 'approved', '', '257480104007', '2026-11-19T14:46:00.000Z'),
  (6, 2, '257340201006', 'LY_DO_KHAC', 'Có việc bận đột xuất', NULL, '2026-11-19T11:30:00.000Z', 'approved', '', '257480104007', '2026-11-19T14:46:00.000Z'),
  (7, 2, '247640101075', 'VIEC_GIA_DINH', 'Dạ nhà em có việc đột xuất nên em đã về nhà từ hôm qua là thứ 4 17/11/2026 nên em xin phép vắng buổi Sinh hoạt ạ. Em rất xin lỗi vì đã off 2 buổi sinh hoạt của clb ạ', NULL, '2026-11-19T11:39:00.000Z', 'approved', '', '257480104007', '2026-11-19T14:46:00.000Z')
ON CONFLICT (id) DO NOTHING;

-- 11. COIN TRANSACTIONS (22 giao dịch)
INSERT INTO coin_transactions (id, mssv, amount, transaction_type, note, reference_id, created_at)
VALUES
  (1, '257480104007', 140, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T14:52:24.000Z'),
  (2, '257810103025', 120, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:40:51.000Z'),
  (3, '237340201005', 130, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T16:39:45.000Z'),
  (4, '247640101047', 150, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:42:09.000Z'),
  (5, '247850103022', 120, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:40:58.000Z'),
  (6, '257850103020', 100, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:40:48.000Z'),
  (7, '267510605053', 120, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:38:52.000Z'),
  (8, '267480104006', 140, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:41:04.000Z'),
  (9, '267480104013', 130, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:44:47.000Z'),
  (10, '267480104014', 130, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:42:01.000Z'),
  (11, '257480104012', 120, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:37:44.000Z'),
  (12, '257510605054', 120, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:39:52.000Z'),
  (13, '257580108007', 140, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:37:57.000Z'),
  (14, '267340301031', 130, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:40:36.000Z'),
  (15, '257640101107', 150, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:40:15.000Z'),
  (16, '257340301001', 130, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T15:07:12.000Z'),
  (17, '257480104015', 120, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:38:35.000Z'),
  (18, '257580108001', 140, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:42:05.000Z'),
  (19, '257340301033', 140, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T15:10:13.000Z'),
  (20, '257340301037', 150, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T15:14:10.000Z'),
  (21, '267340101006', 110, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:38:29.000Z'),
  (22, '267340101034', 120, 'INITIAL_MIGRATION', NULL, 'quiz:1', '2026-10-21T13:39:32.000Z')
ON CONFLICT (id) DO NOTHING;

-- 12. MEMBER GIFTS (19 quà tặng)
INSERT INTO member_gifts (id, mssv, gift_id, campaign_id, claim_code, status, claimed_at, used_at, applied_session_id)
VALUES
  (1, '257480104007', 'VIP_DEBUG', 'OCT20', 'ITC2010-67683-560', 'active', '2026-10-20T06:06:14.225Z', NULL, NULL),
  (2, '257480104008', 'VIP_DEBUG', 'OCT20', 'ITC2010-48606-875', 'active', '2026-10-21T09:40:04.042Z', NULL, NULL),
  (3, '237340201005', 'DEADLINE_24H', 'OCT20', 'ITC2010-85186-948', 'active', '2026-10-21T16:41:07.129Z', NULL, NULL),
  (4, '267510605053', 'DEADLINE_24H', 'OCT20', 'ITC2010-85495-986', 'active', '2026-10-20T17:08:53.798Z', NULL, NULL),
  (5, '267480104006', 'BONUS_10PT', 'OCT20', 'ITC2010-30131-816', 'used', '2026-10-20T07:43:48.660Z', '2026-11-20T15:33:19.000Z', NULL),
  (6, '267480104013', 'VIP_DEBUG', 'OCT20', 'ITC2010-61113-639', 'active', '2026-10-20T06:03:28.664Z', NULL, NULL),
  (7, '267480104014', 'BONUS_10PT', 'OCT20', 'ITC2010-29894-336', 'active', '2026-10-20T10:16:48.431Z', NULL, NULL),
  (8, '257480104001', 'VIP_DEBUG', 'OCT20', 'ITC2010-53529-141', 'active', '2026-10-21T02:29:47.219Z', NULL, NULL),
  (9, '247640101081', 'DEADLINE_24H', 'OCT20', 'ITC2010-52471-458', 'active', '2026-10-21T10:57:50.929Z', NULL, NULL),
  (10, '257510605054', 'VIP_DEBUG', 'OCT20', 'ITC2010-47943-342', 'active', '2026-10-21T03:39:27.523Z', NULL, NULL),
  (11, '257580108007', 'BONUS_10PT', 'OCT20', 'ITC2010-71030-528', 'used', '2026-10-20T06:00:16.207Z', '2026-10-21T13:40:56.000Z', NULL),
  (12, '257580108005', 'VIP_DEBUG', 'OCT20', 'ITC2010-96312-989', 'active', '2026-10-21T12:35:55.564Z', NULL, NULL),
  (13, '267340301031', 'VIP_DEBUG', 'OCT20', 'ITC2010-38313-939', 'active', '2026-10-20T05:55:02.100Z', NULL, NULL),
  (14, '257340301001', 'BONUS_10PT', 'OCT20', 'ITC2010-89381-572', 'active', '2026-10-21T12:11:53.259Z', NULL, NULL),
  (15, '247340301039', 'DEADLINE_24H', 'OCT20', 'ITC2010-39055-131', 'active', '2026-10-23T11:32:12.464Z', NULL, NULL),
  (16, '257480104015', 'VIP_DEBUG', 'OCT20', 'ITC2010-67446-980', 'active', '2026-10-21T09:46:41.075Z', NULL, NULL),
  (17, '247640101075', 'DEADLINE_24H', 'OCT20', 'ITC2010-19780-872', 'active', '2026-10-20T06:00:04.572Z', NULL, NULL),
  (18, '267340101006', 'BONUS_10PT', 'OCT20', 'ITC2010-62051-756', 'active', '2026-10-20T06:30:22.823Z', NULL, NULL),
  (19, '267340101034', 'BONUS_10PT', 'OCT20', 'ITC2010-10622-627', 'active', '2026-10-20T20:19:44.293Z', NULL, NULL)
ON CONFLICT (id) DO NOTHING;


-- 13. RESET IDENTITY SEQUENCES
SELECT setval(pg_get_serial_sequence('attendance_sessions', 'id'), COALESCE((SELECT MAX(id) FROM attendance_sessions), 1), true);
SELECT setval(pg_get_serial_sequence('tasks', 'id'), COALESCE((SELECT MAX(id) FROM tasks), 1), true);
SELECT setval(pg_get_serial_sequence('submissions', 'id'), COALESCE((SELECT MAX(id) FROM submissions), 1), true);
SELECT setval(pg_get_serial_sequence('documents', 'id'), COALESCE((SELECT MAX(id) FROM documents), 1), true);
SELECT setval(pg_get_serial_sequence('quizzes', 'id'), COALESCE((SELECT MAX(id) FROM quizzes), 1), true);
SELECT setval(pg_get_serial_sequence('quiz_results', 'id'), COALESCE((SELECT MAX(id) FROM quiz_results), 1), true);
SELECT setval(pg_get_serial_sequence('absence_requests', 'id'), COALESCE((SELECT MAX(id) FROM absence_requests), 1), true);
SELECT setval(pg_get_serial_sequence('coin_transactions', 'id'), COALESCE((SELECT MAX(id) FROM coin_transactions), 1), true);
SELECT setval(pg_get_serial_sequence('member_gifts', 'id'), COALESCE((SELECT MAX(id) FROM member_gifts), 1), true);
