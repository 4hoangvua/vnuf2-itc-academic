# -*- coding: utf-8 -*-
"""
Script xây dựng tài liệu Word kỹ thuật hoàn chỉnh:
TÀI LIỆU THIẾT KẾ KỸ THUẬT & KẾ HOẠCH NÂNG CẤP HỆ THỐNG (PHIÊN BẢN 2.0)
Dự án: Cổng Quản Lý Ban Học Thuật CLB Tin Học VNUF2
Tuân thủ 100% quy chuẩn general-docx-formatting và technical-design-doc.md:
- Khổ A4, lề 2-2-3-2 cm, vùng chữ 16 cm (9070 dxa)
- Phông Times New Roman 100%, màu đen 100%
- Bảng TableGrid, cỡ 13pt đồng nhất, tblW = 9070 dxa, không tô nền, không viền tùy chỉnh
- Không dùng dấu chấm phẩy (;) trong văn bản thường
- Heading 1-4 chuẩn ECMA-376, nhận diện đầy đủ Navigation Pane
- Chỉ xuất file Word (.docx)
"""

import os
import sys
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml
from docx.oxml.ns import qn, nsdecls

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

DOC_OUTPUT_PATH = r"D:\CLB\Ban_Thiet_Ke_Ky_Thuat_Nang_Cap_Supabase_Gamification_Lab.docx"

doc = docx.Document()

# 1. Cấu hình trang A4 và lề
section = doc.sections[0]
section.page_width = Inches(8.27)
section.page_height = Inches(11.69)
section.top_margin = Inches(0.79)
section.bottom_margin = Inches(0.79)
section.left_margin = Inches(1.18)
section.right_margin = Inches(0.79)

TOTAL_WIDTH_DXA = 9070

def configure_style(style_obj, font_name="Times New Roman", size_pt=13, bold=False, italic=False,
                    align=WD_ALIGN_PARAGRAPH.LEFT, line_spacing=1.5, space_before=0, space_after=0,
                    first_line_indent_cm=0, left_indent_cm=0, keep_with_next=False):
    style_obj.font.name = font_name
    style_obj.font.size = Pt(size_pt)
    style_obj.font.bold = bold
    style_obj.font.italic = italic
    style_obj.font.color.rgb = RGBColor(0, 0, 0)
    
    pf = style_obj.paragraph_format
    pf.alignment = align
    pf.line_spacing = line_spacing
    pf.space_before = Pt(space_before)
    pf.space_after = Pt(space_after)
    pf.first_line_indent = Inches(first_line_indent_cm / 2.54) if first_line_indent_cm != 0 else Inches(0)
    pf.left_indent = Inches(left_indent_cm / 2.54) if left_indent_cm != 0 else Inches(0)
    pf.keep_with_next = keep_with_next
    
    rPr = style_obj.element.get_or_add_rPr()
    rFonts = rPr.find(qn('w:rFonts'))
    if rFonts is None:
        rFonts = parse_xml(f'<w:rFonts {nsdecls("w")} w:ascii="{font_name}" w:hAnsi="{font_name}" w:cs="{font_name}" w:eastAsia="{font_name}"/>')
        rPr.append(rFonts)
    else:
        rFonts.set(qn('w:ascii'), font_name)
        rFonts.set(qn('w:hAnsi'), font_name)
        rFonts.set(qn('w:cs'), font_name)
        rFonts.set(qn('w:eastAsia'), font_name)

configure_style(doc.styles['Title'], size_pt=15, bold=True, italic=False, align=WD_ALIGN_PARAGRAPH.CENTER, keep_with_next=True)
configure_style(doc.styles['Heading 1'], size_pt=13, bold=True, italic=False, align=WD_ALIGN_PARAGRAPH.LEFT, keep_with_next=True)
configure_style(doc.styles['Heading 2'], size_pt=13, bold=True, italic=False, align=WD_ALIGN_PARAGRAPH.LEFT, keep_with_next=True)
configure_style(doc.styles['Heading 3'], size_pt=13, bold=False, italic=True, align=WD_ALIGN_PARAGRAPH.LEFT, left_indent_cm=0.5, keep_with_next=True)
configure_style(doc.styles['Heading 4'], size_pt=13, bold=False, italic=True, align=WD_ALIGN_PARAGRAPH.LEFT, left_indent_cm=0.7, keep_with_next=True)
configure_style(doc.styles['Normal'], size_pt=13, bold=False, italic=False, align=WD_ALIGN_PARAGRAPH.JUSTIFY, first_line_indent_cm=1.0)

# Số trang chân trang
footer = section.footer
footer_p = footer.paragraphs[0]
footer_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
footer_p.paragraph_format.space_before = Pt(0)
footer_p.paragraph_format.space_after = Pt(0)
footer_p.paragraph_format.line_spacing = 1.5
footer_run = footer_p.add_run()
footer_run.font.name = "Times New Roman"
footer_run.font.size = Pt(10)
footer_run.font.color.rgb = RGBColor(0, 0, 0)
fldSimple = parse_xml(f'<w:fldSimple {nsdecls("w")} w:instr="PAGE"/>')
footer_p._p.append(fldSimple)

def clean_text(text):
    return text.replace(';', ',')

def add_title(text):
    return doc.add_paragraph(clean_text(text), style='Title')

def add_subtitle(text):
    p = doc.add_paragraph(style='Normal')
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.first_line_indent = Inches(0)
    run = p.runs[0] if p.runs else p.add_run(clean_text(text))
    run.font.name = "Times New Roman"
    run.font.size = Pt(13)
    run.font.italic = True
    run.font.color.rgb = RGBColor(0, 0, 0)
    return p

def add_heading1(text):
    return doc.add_paragraph(clean_text(text).upper(), style='Heading 1')

def add_heading2(text):
    return doc.add_paragraph(clean_text(text), style='Heading 2')

def add_heading3(text):
    return doc.add_paragraph(clean_text(text), style='Heading 3')

def add_heading4(text):
    return doc.add_paragraph(clean_text(text), style='Heading 4')

def add_body(text):
    return doc.add_paragraph(clean_text(text), style='Normal')

def add_list_dash(text, level=0):
    p = doc.add_paragraph(style='Normal')
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    indent_cm = 1.0 + (level * 0.5)
    p.paragraph_format.left_indent = Inches(indent_cm / 2.54)
    p.paragraph_format.first_line_indent = Inches(-0.5 / 2.54)
    c_text = clean_text(text).strip()
    if not c_text.startswith("-"):
        c_text = "- " + c_text
    p.text = c_text
    for r in p.runs:
        r.font.name = "Times New Roman"
        r.font.size = Pt(13)
        r.font.color.rgb = RGBColor(0, 0, 0)
    return p

def add_code_block(code_text):
    for line in code_text.strip().split('\n'):
        p = doc.add_paragraph(style='Normal')
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.left_indent = Inches(1.0 / 2.54)
        p.paragraph_format.first_line_indent = Inches(0)
        p.paragraph_format.line_spacing = 1.15
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        run = p.add_run(line)
        run.font.name = "Courier New"
        run.font.size = Pt(10.5)
        run.font.color.rgb = RGBColor(0, 0, 0)

def add_table_strict(caption_text, headers, rows, col_widths_dxa, alignments=None):
    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(0)
    p_cap.paragraph_format.space_after = Pt(0)
    p_cap.paragraph_format.line_spacing = 1.5
    p_cap.paragraph_format.first_line_indent = Inches(0)
    p_cap.paragraph_format.keep_with_next = True
    run_cap = p_cap.add_run(clean_text(caption_text))
    run_cap.font.name = "Times New Roman"
    run_cap.font.size = Pt(13)
    run_cap.font.bold = True
    run_cap.font.color.rgb = RGBColor(0, 0, 0)

    total_col_dxa = sum(col_widths_dxa)
    if total_col_dxa != TOTAL_WIDTH_DXA:
        scale = TOTAL_WIDTH_DXA / total_col_dxa
        col_widths_dxa = [int(w * scale) for w in col_widths_dxa]
        col_widths_dxa[-1] += TOTAL_WIDTH_DXA - sum(col_widths_dxa)

    table = doc.add_table(rows=len(rows) + 1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False

    tblPr = table._tbl.tblPr

    tblStyle = tblPr.find(qn('w:tblStyle'))
    if tblStyle is None:
        tblStyle = parse_xml(f'<w:tblStyle {nsdecls("w")} w:val="TableGrid"/>')
        tblPr.append(tblStyle)
    else:
        tblStyle.set(qn('w:val'), 'TableGrid')

    tblW = tblPr.find(qn('w:tblW'))
    if tblW is None:
        tblW = parse_xml(f'<w:tblW {nsdecls("w")} w:w="{TOTAL_WIDTH_DXA}" w:type="dxa"/>')
        tblPr.append(tblW)
    else:
        tblW.set(qn('w:w'), str(TOTAL_WIDTH_DXA))
        tblW.set(qn('w:type'), 'dxa')

    tblLayout = tblPr.find(qn('w:tblLayout'))
    if tblLayout is None:
        tblLayout = parse_xml(f'<w:tblLayout {nsdecls("w")} w:type="fixed"/>')
        tblPr.append(tblLayout)
    else:
        tblLayout.set(qn('w:type'), 'fixed')

    tblCellMar = tblPr.find(qn('w:tblCellMar'))
    if tblCellMar is None:
        tblCellMar = parse_xml(f'''
            <w:tblCellMar {nsdecls("w")}>
                <w:top w:w="120" w:type="dxa"/>
                <w:bottom w:w="120" w:type="dxa"/>
                <w:left w:w="160" w:type="dxa"/>
                <w:right w:w="160" w:type="dxa"/>
            </w:tblCellMar>
        ''')
        tblPr.append(tblCellMar)

    tblGrid = table._tbl.tblGrid
    tblGrid.clear()
    for w in col_widths_dxa:
        col_elm = parse_xml(f'<w:gridCol {nsdecls("w")} w:w="{w}"/>')
        tblGrid.append(col_elm)

    hdr_tr = table.rows[0]._tr
    hdr_trPr = hdr_tr.get_or_add_trPr()
    hdr_trPr.append(parse_xml(f'<w:tblHeader {nsdecls("w")}/>'))
    hdr_trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))

    for i, title in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        tcPr = cell._tc.get_or_add_tcPr()
        tcW = tcPr.find(qn('w:tcW'))
        if tcW is None:
            tcPr.append(parse_xml(f'<w:tcW {nsdecls("w")} w:w="{col_widths_dxa[i]}" w:type="dxa"/>'))
        else:
            tcW.set(qn('w:w'), str(col_widths_dxa[i]))
            tcW.set(qn('w:type'), 'dxa')

        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.3
        p.paragraph_format.left_indent = Inches(0)
        p.paragraph_format.first_line_indent = Inches(0)
        
        run = p.add_run(clean_text(title))
        run.font.name = "Times New Roman"
        run.font.size = Pt(13)
        run.font.bold = True
        run.font.color.rgb = RGBColor(0, 0, 0)

    for r_idx, row_data in enumerate(rows):
        row_obj = table.rows[r_idx + 1]
        trPr = row_obj._tr.get_or_add_trPr()
        trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))

        for c_idx, val in enumerate(row_data):
            cell = row_obj.cells[c_idx]
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            tcPr = cell._tc.get_or_add_tcPr()
            tcW = tcPr.find(qn('w:tcW'))
            if tcW is None:
                tcPr.append(parse_xml(f'<w:tcW {nsdecls("w")} w:w="{col_widths_dxa[c_idx]}" w:type="dxa"/>'))
            else:
                tcW.set(qn('w:tcW'), str(col_widths_dxa[c_idx]))
                tcW.set(qn('w:type'), 'dxa')

            p = cell.paragraphs[0]
            if alignments and c_idx < len(alignments):
                p.alignment = alignments[c_idx]
            else:
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.3
            p.paragraph_format.left_indent = Inches(0)
            p.paragraph_format.first_line_indent = Inches(0)

            run = p.add_run(clean_text(str(val)))
            run.font.name = "Times New Roman"
            run.font.size = Pt(13)
            run.font.bold = False
            run.font.color.rgb = RGBColor(0, 0, 0)

# ====================================================================
# BẮT ĐẦU NỘI DUNG TÀI LIỆU
# ====================================================================

add_title("TÀI LIỆU THIẾT KẾ KỸ THUẬT & KẾ HOẠCH NÂNG CẤP HỆ THỐNG")
add_subtitle("Dự án: Cổng Quản Lý Ban Học Thuật – CLB Tin Học VNUF2")
add_subtitle("Phiên bản 2.0 (Dual-Database, Gamification Roadmap & Client-Side Code Lab)")

# MỤC 1: TỔNG QUAN HỆ THỐNG
add_heading1("1. Tổng quan hệ thống")
add_body("Tài liệu này xác lập bản thiết kế kỹ thuật và lộ trình di trú toàn diện cho hệ thống Cổng Quản Lý Ban Học Thuật CLB Tin Học VNUF2 (vnuf2-itc-academic). Hệ thống được định hướng nâng cấp lên phiên bản 2.0 nhằm giải quyết triệt để các rào cản về độ trễ, cung cấp khả năng thời gian thực và kiến tạo môi trường học tập tương tác cao cho sinh viên.")

add_heading2("1.1. Bối cảnh và bài toán")
add_body("Hệ thống hiện tại vận hành theo mô hình Headless JSON API trên Google Apps Script (GAS) kết hợp Google Sheets (9 bảng tính) và giao diện Vanilla ES6 Modules. Mặc dù hệ thống đã vượt qua 485 ca kiểm thử tự động, nền tảng Google Sheets thuần bộc lộ các hạn chế khi mở rộng:")
add_list_dash("Độ trễ I/O lớn của Google Sheets, trung bình từ 1200 ms đến 3500 ms cho mỗi thao tác, dễ gây nghẽn hàng đợi khi 30 đến 50 thành viên thao tác cùng thời điểm.")
add_list_dash("Thiếu cơ chế kết nối hai chiều (WebSocket) khiến các tính năng như thi trắc nghiệm trực tiếp và bảng xếp hạng phải dựa vào cơ chế kéo dữ liệu định kỳ, gây lãng phí hạn ngạch máy chủ.")
add_list_dash("Hình thức học tập thụ động, sinh viên chưa thể trực tiếp thực hành viết mã nguồn và nhận phản hồi tức thì trên cùng một màn hình học phần.")

add_heading2("1.2. Mục tiêu kỹ thuật")
add_body("Bản nâng cấp 2.0 tập trung giải quyết 4 mục tiêu kỹ thuật then chốt:")
add_list_dash("Kiến trúc cơ sở dữ liệu kép (Dual-Database): Sử dụng Supabase PostgreSQL làm cơ sở dữ liệu chính cho các luồng đọc nhanh và thời gian thực, đồng thời duy trì Google Apps Script và Google Sheets cho các dịch vụ gửi thư OTP Gmail, tải bài nộp lên Google Drive và làm kho sao lưu dự phòng.")
add_list_dash("Bản đồ lộ trình học tập 2D và cơ chế Game hóa (Gamification): Chuyển đổi danh sách bài học tĩnh thành bản đồ chuyên đề 2D trực quan, xây dựng vòng lặp nhiệm vụ tuần tích lũy Xu câu lạc bộ để đổi thẻ đặc quyền học thuật và thiết lập đấu trường trắc nghiệm thời gian thực.")
add_list_dash("Phòng thực hành mã nguồn trực tiếp trên trình duyệt (Client-side Lab): Triển khai các phòng thực hành Web (HTML, CSS, JS), cơ sở dữ liệu SQL (SQLite WASM) và lập trình Python (Pyodide Web Worker) chạy hoàn toàn trên máy khách với cơ chế tải lười.")
add_list_dash("Đánh giá hạ tầng triển khai: Phân tích so sánh GitHub Pages và Cloudflare Pages nhằm tối ưu tốc độ mạng tại Việt Nam và bảo mật kho mã nguồn riêng tư.")

add_heading2("1.3. Phạm vi dự án")
add_body("Phạm vi dự án bao gồm việc nâng cấp tầng dữ liệu, tầng giao tiếp API, bổ sung các mô-đun giao diện người dùng và cơ chế chấm bài tự động. Dự án không thay đổi giao thức gửi thư OTP qua Gmail của Google Workspace, không dời kho lưu trữ tệp bài nộp khỏi Google Drive và không đưa các khung thư viện nặng vào giao diện web.")

add_heading2("1.4. Bảng thuật ngữ chuyên môn")
terms_headers = ["Thuật ngữ", "Tên viết tắt", "Ý nghĩa trong hệ thống"]
terms_rows = [
    ["Google Apps Script", "GAS", "Nền tảng thực thi mã nguồn serverless trên hạ tầng đám mây Google."],
    ["PostgreSQL Supabase", "Supabase", "Hệ quản trị cơ sở dữ liệu quan hệ cung cấp REST API và Realtime Engine."],
    ["Row Level Security", "RLS", "Cơ chế kiểm soát quyền truy cập dữ liệu ở cấp độ từng dòng trong PostgreSQL."],
    ["Dual-Write", "Dual-Write", "Kỹ thuật đồng bộ ghi đồng thời vào cả Google Sheets và Supabase."],
    ["Spatial Contiguity", "Spatial Contiguity", "Nguyên lý bố trí đề bài, khung soạn thảo và kết quả lỗi cạnh nhau."]
]
add_table_strict("Bảng 1.1: Bảng giải thích thuật ngữ chuyên môn", terms_headers, terms_rows, [2200, 1870, 5000],
                 [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.LEFT])

# MỤC 2: YÊU CẦU HỆ THỐNG
add_heading1("2. Yêu cầu hệ thống")
add_body("Mục này xác định danh mục các yêu cầu chức năng và phi chức năng nhằm bảo đảm việc nâng cấp đáp ứng đầy đủ mục tiêu sư phạm và tiêu chuẩn kỹ thuật phần mềm.")

add_heading2("2.1. Yêu cầu chức năng")
fr_headers = ["Mã YC", "Tên yêu cầu", "Mô tả chi tiết", "Độ ưu tiên"]
fr_rows = [
    ["FR-01", "Truy vấn Supabase", "Đọc danh sách buổi học, bài tập, trắc nghiệm trực tiếp từ Supabase qua anon key.", "Bắt buộc"],
    ["FR-02", "Ghi kép an toàn", "Gửi lệnh ghi qua GAS để xác thực token, lưu Sheet và gọi UrlFetchApp đồng bộ Supabase.", "Bắt buộc"],
    ["FR-03", "Chuyển mạch dự phòng", "Tự động chuyển sang đọc từ GAS khi kết nối Supabase bị gián đoạn.", "Bắt buộc"],
    ["FR-04", "Giữ cơ sở dữ liệu thức", "Kích hoạt định kỳ 3 ngày một lần từ GAS để ngăn Supabase rơi vào trạng thái tạm dừng.", "Bắt buộc"],
    ["FR-05", "Bản đồ học tập 2D", "Hiển thị chuyên đề học thuật theo bản đồ đồ họa 2D cuộn mượt bằng thao tác kéo chuột.", "Quan trọng"],
    ["FR-06", "Nhiệm vụ và Xu CLB", "Tự động tính điểm nhiệm vụ tuần, cộng Xu và gom nhiều điều kiện thành 1 lần nhận thưởng.", "Quan trọng"],
    ["FR-07", "Đấu trường trực tiếp", "Tổ chức phòng thi trắc nghiệm thời gian thực cho 30 đến 50 thành viên qua Supabase Realtime.", "Quan trọng"],
    ["FR-08", "Phòng Lab Web", "Chạy mã HTML, CSS, JS trong Iframe cách ly, chấm điểm tự động qua cấu trúc DOM.", "Mở rộng"],
    ["FR-09", "Phòng Lab SQL", "Thực hành truy vấn cơ sở dữ liệu bằng SQLite WebAssembly chạy 100% trên bộ nhớ RAM máy khách.", "Mở rộng"],
    ["FR-10", "Phòng Lab Python", "Biên dịch và chạy mã Python trong Web Worker ngầm, có bộ đếm ngắt sau 5 giây.", "Mở rộng"]
]
add_table_strict("Bảng 2.1: Danh mục yêu cầu chức năng", fr_headers, fr_rows, [1000, 2070, 4800, 1200],
                 [WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.CENTER])

add_heading2("2.2. Yêu cầu phi chức năng")
nfr_headers = ["Mã YC", "Tiêu chí", "Chỉ số đo lường", "Cách kiểm chứng"]
nfr_rows = [
    ["NFR-01", "Thời gian phản hồi đọc", "Độ trễ tải trang ban đầu nhỏ hơn 150 ms qua Supabase REST API.", "Network tab trên DevTools"],
    ["NFR-02", "Khả năng chịu tải", "50 thành viên thao tác điểm danh đồng thời không gặp lỗi khóa ScriptLock.", "Giả lập kiểm thử đồng thời"],
    ["NFR-03", "Bảo mật khóa dịch vụ", "Khóa service_role tuyệt đối không xuất hiện trong mã nguồn phía giao diện.", "Quét tự động mã nguồn tĩnh"],
    ["NFR-04", "Tương thích ngược", "100% ca kiểm thử hiện hành (485 tests) chạy thành công không có lỗi.", "Chạy lệnh node test_core.mjs"],
    ["NFR-05", "Hiệu năng tải trang chủ", "Không tải các tệp thư viện lớn của phòng lab khi người dùng ở trang chủ.", "Kiểm tra dòng tải tài nguyên"],
    ["NFR-06", "Cách ly an toàn phòng Lab", "Mã kịch bản trong Iframe không thể đọc bộ nhớ lưu trữ hoặc DOM của trang mẹ.", "Kiểm thử bảo mật hộp cát"]
]
add_table_strict("Bảng 2.2: Danh mục yêu cầu phi chức năng", nfr_headers, nfr_rows, [1000, 2270, 3800, 2000],
                 [WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT])

# MỤC 3: KIẾN TRÚC DUAL-DATABASE VÀ DUAL-WRITE
add_heading1("3. Kiến trúc cơ sở dữ liệu kép và cơ chế ghi đồng bộ")
add_body("Kiến trúc cơ sở dữ liệu kép kết hợp sức mạnh đọc nhanh và khả năng truyền thông hai chiều của Supabase với sự tin cậy, chi phí lưu trữ thấp và khả năng tích hợp Google Workspace của Google Apps Script.")

add_heading2("3.1. Phân chia trách nhiệm thành phần")
matrix_headers = ["Thành phần nghiệp vụ", "Nền tảng chính", "Nền tảng dự phòng", "Ghi chú kiến trúc"]
matrix_rows = [
    ["Xác thực người dùng (OTP Gmail)", "Google Apps Script", "Không có", "Tận dụng hạn ngạch gửi thư miễn phí của Google Workspace."],
    ["Tải tệp bài tập thực hành", "Google Drive", "Không có", "Lưu trữ tệp dung lượng lớn trong các thư mục phân cấp."],
    ["Gửi thư hàng loạt theo chiến dịch", "Google Apps Script", "Không có", "Dùng MailApp gửi thông báo và voucher đặc quyền."],
    ["Kho sao lưu dự phòng dữ liệu", "Google Sheets (9 Tabs)", "Không có", "Cho phép cán bộ quản lý mở bảng tính xem dữ liệu trực tiếp."],
    ["Đọc danh mục chuyên đề và bài tập", "Supabase (PostgreSQL)", "Google Apps Script", "Độ trễ thấp, có bộ đệm chuyển mạch tự động khi lỗi."],
    ["Trắc nghiệm và Bảng xếp hạng", "Supabase (PostgreSQL)", "Google Apps Script", "Đọc nhanh, cập nhật điểm thi tức thời."],
    ["Hồ sơ rèn luyện và Điểm danh", "Supabase (PostgreSQL)", "Google Sheets", "Đồng bộ qua cơ chế ghi kép an toàn."]
]
add_table_strict("Bảng 3.1: Ma trận phân chia trách nhiệm lưu trữ", matrix_headers, matrix_rows, [2500, 2070, 2000, 2500],
                 [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT])

add_heading2("3.2. Cơ chế đọc dữ liệu có chuyển mạch dự phòng")
add_body("Tại tầng dịch vụ giao diện (services/api.js), thư viện Supabase Client được nạp qua mạng phân phối nội dung ESM mà không cần trình đóng gói. Khi người dùng truy vấn dữ liệu, hệ thống ưu tiên đọc từ Supabase qua khóa công khai (anon key). Toàn bộ khối mã được bao bọc trong cấu trúc xử lý ngoại lệ. Nếu kết nối Supabase phát sinh lỗi mạng hoặc vượt hạn ngạch, hệ thống tự động kích hoạt bộ chuyển mạch (Circuit Breaker) chuyển hướng truy vấn sang địa chỉ Web App của Google Apps Script, bảo đảm giao diện không bị gián đoạn.")

add_heading2("3.3. Cơ chế ghi an toàn qua Google Apps Script")
add_body("Các thao tác ghi dữ liệu nhạy cảm như điểm danh bằng mã PIN, nộp bài thực hành và nộp bài thi trắc nghiệm chính thức tuyệt đối không ghi trực tiếp từ máy khách vào cơ sở dữ liệu Supabase. Trình duyệt gửi gói tin kèm mã phiên đăng nhập (sessionToken) lên Google Apps Script. Tại đây, bộ định tuyến kiểm tra quyền hạn, xác nhận danh tính sinh viên, ghi nhận vào Google Sheets làm bản lưu gốc, sau đó dùng dịch vụ UrlFetchApp gọi sang REST API của Supabase bằng khóa quản trị (service_role key). Khóa này chỉ lưu trong dịch vụ thuộc tính bí mật của máy chủ Google và không bao giờ lộ ra trình duyệt.")

add_heading2("3.4. Cơ chế kích hoạt giữ cơ sở dữ liệu luôn thức")
add_body("Gói miễn phí của Supabase tự động tạm dừng hoạt động nếu không phát sinh yêu cầu truy vấn trong vòng 7 ngày. Để giải quyết triệt để rủi ro này, một hàm kích hoạt định kỳ (Time-driven Trigger) được thiết lập trên Google Apps Script chạy 3 ngày một lần. Hàm này gửi một yêu cầu truy vấn đơn giản sang Supabase qua UrlFetchApp, ghi nhận mốc thời gian thành công và gửi thông báo nếu phát hiện sự cố kết nối.")

# MỤC 4: ĐẶC TẢ CƠ SỞ DỮ LIỆU POSTGRESQL TRÊN SUPABASE
add_heading1("4. Đặc tả cơ sở dữ liệu PostgreSQL trên Supabase")
add_body("Lược đồ cơ sở dữ liệu trên Supabase được chuẩn hóa sang phong cách snake_case, khai báo khóa ngoại chặt chẽ và sử dụng kiểu dữ liệu JSONB cho các tập dữ liệu lồng nhau như danh sách câu hỏi, huy hiệu thành tích và chi tiết đáp án.")

add_heading2("4.1. Danh mục các bảng dữ liệu chuẩn hóa")
db_headers = ["Tên bảng chuẩn", "Khóa chính", "Khóa ngoại liên kết", "Mô tả nghiệp vụ"]
db_rows = [
    ["members", "mssv", "Không có", "Hồ sơ thành viên, email, ban hoạt động và phân quyền."],
    ["attendance_sessions", "session_id", "Không có", "Buổi sinh hoạt, mã PIN điểm danh và liên kết tài liệu."],
    ["tasks", "task_id", "session_id", "Bài tập học thuật, thời hạn nộp và thư mục Google Drive."],
    ["submissions", "sub_id", "task_id, mssv", "Lịch sử nộp bài, đường dẫn tệp Drive và đánh giá."],
    ["documents", "doc_id", "Không có", "Kho học liệu số, phân loại chuyên đề học thuật."],
    ["quizzes", "quiz_id", "session_id", "Bộ đề thi trắc nghiệm, cấu trúc câu hỏi dạng JSONB."],
    ["quiz_results", "result_id", "quiz_id, mssv", "Kết quả bài thi, điểm số, thời gian và bảng xếp hạng."],
    ["quiz_profiles", "mssv", "mssv", "Chuỗi ngày liên tục, huy hiệu, Xu tích lũy và câu hỏi khó."],
    ["absence_requests", "absence_id", "session_id, mssv", "Đơn xin phép vắng mặt và trạng thái phê duyệt."],
    ["realtime_quiz_rooms", "room_id", "session_id, quiz_id", "Phòng đấu trường trắc nghiệm trực tiếp thời gian thực."],
    ["system_configs", "config_key", "Không có", "Cấu hình chiến dịch sự kiện và tham số toàn hệ thống."]
]
add_table_strict("Bảng 4.1: Danh mục 11 bảng dữ liệu trên Supabase", db_headers, db_rows, [2200, 1600, 2270, 3000],
                 [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.LEFT])

add_heading2("4.2. Chính sách bảo mật phân quyền cấp dòng (RLS)")
add_body("Toàn bộ 11 bảng dữ liệu đều được kích hoạt chính sách Row Level Security (RLS). Khóa công khai (anon key) chỉ được cấp quyền xem (SELECT) đối với các buổi học, bài tập, tài liệu, đề thi đã mở và bảng điểm chính thức. Quyền tạo mới (INSERT), cập nhật (UPDATE) và xóa (DELETE) bị từ chối tuyệt đối đối với khóa anon và chỉ được phép thực thi thông qua khóa quản trị (service_role) từ phía Google Apps Script.")

# MỤC 5: BẢN ĐỒ LỘ TRÌNH 2D VÀ GAME HÓA
add_heading1("5. Bản đồ lộ trình 2D và cơ chế game hóa nhẹ")
add_body("Phân hệ học phần được cải tiến nhằm kích thích động lực học tập bền vững của sinh viên thông qua các biểu tượng đồ họa và phần thưởng học thuật thiết thực.")

add_heading2("5.1. Bản đồ chuyên đề học thuật 2D")
add_body("Giao diện danh sách bài học được bổ sung chế độ hiển thị bản đồ 2D (Roadmap Canvas), lấy cảm hứng từ các nền tảng Codédex và duaedu. Hệ thống sử dụng phần tử đồ họa SVG để vẽ trục đường cong nối liền các mốc chuyên đề. Mỗi mốc học tập hiển thị rõ trạng thái hoàn thành, trạng thái đang diễn ra với vòng hào quang phát sáng, hoặc biểu tượng ổ khóa đối với bài học chưa mở. Tính năng cuộn kéo mượt mà được tích hợp trực tiếp qua hàm kéo chuột sẵn có trong mã nguồn dự án.")

add_heading2("5.2. Vòng lặp nhiệm vụ tuần và tối ưu hóa lượt ghi")
add_body("Hệ thống thiết lập vòng lặp hành vi: Điểm danh đúng giờ (+50 Xu), Nộp bài thực hành trước hạn (+100 Xu), Đạt điểm cao bài trắc nghiệm (+50 Xu) và Duy trì chuỗi ngày liên tiếp (+30 Xu). Để tối ưu hóa hiệu năng và tránh mở nhiều phiên khóa cơ sở dữ liệu, phía trình duyệt sẽ tính toán tổng số nhiệm vụ đạt yêu cầu. Người dùng chỉ cần nhấp một nút duy nhất 'Nhận thưởng nhiệm vụ tuần'. Hệ thống chỉ phát một yêu cầu ghi tổng hợp lên máy chủ, cập nhật số dư Xu và đồng bộ trong một thao tác duy nhất.")

add_heading2("5.3. Đổi thẻ đặc quyền học thuật và đấu trường trực tiếp")
add_body("Xu tích lũy được sử dụng để đổi các thẻ đặc quyền đã được định nghĩa trong hệ thống, bao gồm Thẻ gia hạn hạn nộp 24 giờ, Thẻ cộng điểm học thuật và Thẻ yêu cầu hỗ trợ sửa lỗi trực tiếp cùng Ban Chủ nhiệm. Bên cạnh đó, đấu trường trắc nghiệm trực tiếp sử dụng kênh phát sóng Supabase Realtime cho phép giảng viên điều hành trận đấu trực tiếp trong phòng sinh hoạt mà không gây áp lực ghi dữ liệu lên bảng tính.")

# MỤC 6: PHÒNG THỰC HÀNH MÃ NGUỒN CLIENT-SIDE LAB
add_heading1("6. Phòng thực hành mã nguồn trên trình duyệt")
add_body("Phòng thực hành mã nguồn chạy 100% trên trình duyệt máy khách giúp sinh viên rèn luyện kỹ năng lập trình thực tế mà không cần cấu hình môi trường máy tính phức tạp.")

add_heading2("6.1. Phòng thực hành Web với Iframe Sandbox")
add_body("Mã nguồn HTML, CSS và JavaScript của sinh viên được nạp vào thẻ Iframe có thuộc tính sandbox chỉ cho phép chạy kịch bản (allow-scripts) và cấm truy cập cùng nguồn gốc. Cơ chế này ngăn chặn hoàn toàn mã của sinh viên đọc trộm phiên đăng nhập hoặc thay đổi giao diện chính. Quá trình chấm bài diễn ra tự động bên trong Iframe bằng cách kiểm tra thuộc tính phần tử giao diện và gửi kết quả về trang mẹ qua cơ chế truyền tin postMessage an toàn.")

add_heading2("6.2. Phòng thực hành cơ sở dữ liệu SQL với SQLite WebAssembly")
add_body("Hệ thống tích hợp thư viện sql.js để biên dịch công cụ SQLite sang WebAssembly. Tệp nhị phân có dung lượng khoảng 750 KB và chỉ được tải về khi sinh viên mở bài tập SQL. Cơ sở dữ liệu mẫu được nạp sẵn vào bộ nhớ RAM. Khi sinh viên chạy câu lệnh truy vấn, hệ thống thực thi và so sánh bảng kết quả trả về với đáp án chuẩn của bài tập.")

add_heading2("6.3. Phòng thực hành Python với Pyodide Web Worker")
add_body("Môi trường Python được vận hành thông qua Pyodide bên trong một Web Worker chạy ngầm, cách ly hoàn toàn với luồng giao diện chính của trang web. Cơ chế giám sát thời gian thực thi (Watchdog) tự động hủy tiến trình sau 5 giây nếu phát hiện vòng lặp vô hạn, bảo đảm trình duyệt không bị treo đơ.")

add_heading2("6.4. Bố cục không gian kề cận")
add_body("Giao diện phòng thực hành được thiết kế theo nguyên lý kề cận không gian (Spatial Contiguity): Cột bên trái hiển thị đề bài và hướng dẫn, cột ở giữa là trình soạn thảo mã nguồn, và cột bên phải hiển thị màn hình kết quả cùng các phản hồi kiểm thử. Bố cục này giúp người học tập trung cao độ và sửa lỗi nhanh chóng.")

# MỤC 7: ĐÁNH GIÁ HẠ TẦNG TRIỂN KHAI
add_heading1("7. Đánh giá và lựa chọn hạ tầng triển khai")
add_body("Nhằm bảo đảm khả năng mở rộng lâu dài và tốc độ truy cập tốt nhất cho sinh viên, hai phương án máy chủ tĩnh được đưa ra phân tích chi tiết.")

host_headers = ["Tiêu chí đánh giá", "GitHub Pages", "Cloudflare Pages", "Nhận định kiến trúc"]
host_rows = [
    ["Chi phí vận hành", "Miễn phí 100%", "Miễn phí 100%", "Hai nền tảng tương đương về ngân sách."],
    ["Bảo mật kho mã nguồn", "Yêu cầu mã nguồn mở (Public)", "Hỗ trợ kho riêng tư (Private)", "Cloudflare vượt trội trong việc bảo vệ ngân hàng đề."],
    ["Tốc độ mạng tại Việt Nam", "Máy chủ quốc tế", "Có trung tâm dữ liệu tại Hà Nội và TP.HCM", "Cloudflare có độ trễ cực thấp dưới 30 ms."],
    ["Mở rộng hàm phía biên", "Không hỗ trợ", "Tích hợp Cloudflare Workers", "Cho phép xử lý logic bảo mật và tường lửa khi cần."]
]
add_table_strict("Bảng 7.1: So sánh GitHub Pages và Cloudflare Pages", host_headers, host_rows, [2200, 2270, 2600, 2000],
                 [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT])

add_body("Khuyến nghị kỹ thuật: Tiếp tục duy trì hệ thống trên GitHub Pages trong giai đoạn 1 và giai đoạn 2. Khi hệ thống hoàn tất kiểm thử và bước vào vận hành chính thức ở giai đoạn 3, chuyển đổi sang Cloudflare Pages để kích hoạt tính năng bảo mật kho riêng tư và tối ưu tốc độ truy cập mạng trong nước.")

# MỤC 8: QUẢN TRỊ RỦI RO VÀ XUNG ĐỘT KIẾN TRÚC
add_heading1("8. Đánh giá xung đột kiến trúc và quản trị rủi ro")
add_body("Bảng phân tích rủi ro dưới đây nhận diện các điểm xung đột kỹ thuật tiềm ẩn đối với bộ mã nguồn hiện tại và đề xuất giải pháp xử lý triệt để.")

risk_headers = ["Điểm xung đột tiềm ẩn", "Mức độ rủi ro", "Hậu quả kỹ thuật", "Giải pháp xử lý dứt điểm"]
risk_rows = [
    ["Độ lệch cấu trúc phản hồi API", "Cao", "Giao diện bị lỗi do khác biệt định dạng giữa Supabase và Mock Data.", "Xây dựng bộ điều hợp normalizeSupabaseResponse trong api.js."],
    ["Gãy bộ kiểm thử tự động", "Cao", "Lỗi import Supabase khi chạy node test_core.mjs trên Node.js.", "Nạp động thư viện Supabase có điều kiện chỉ trong trình duyệt."],
    ["Cơ sở dữ liệu bị tạm dừng", "Trung bình", "Hệ thống ngưng trệ nếu không có người dùng truy cập sau 7 ngày.", "Cài đặt hàm kích hoạt trên GAS ping định kỳ 3 ngày một lần."],
    ["Lộ khóa quản trị Supabase", "Rất cao", "Sinh viên có thể can thiệp sửa điểm hoặc xem trước đề thi.", "Khóa service_role chỉ lưu trên GAS, cấm đưa vào giao diện."],
    ["Khác biệt quy tắc đặt tên cột", "Trung bình", "Tên cột trên Sheet (PascalCase) lệch với PostgreSQL (snake_case).", "Dùng hàm ánh xạ thuộc tính trong tầng giao tiếp API."]
]
add_table_strict("Bảng 8.1: Ma trận đánh giá rủi ro và giải pháp kỹ thuật", risk_headers, risk_rows, [2000, 1500, 2570, 3000],
                 [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT])

# MỤC 9: LỘ TRÌNH TRIỂN KHAI VÀ MA TRẬN TRUY VẾT
add_heading1("9. Lộ trình triển khai và danh mục tệp tin")
add_body("Kế hoạch nâng cấp được phân chia thành 3 giai đoạn độc lập nhằm bảo đảm tính liên tục của hệ thống và cho phép kiểm thử nghiệm thu từng phần.")

add_heading2("9.1. Các giai đoạn triển khai độc lập")
add_body("Giai đoạn 1 (Cơ sở dữ liệu kép và Sao lưu): Thiết lập bảng dữ liệu và chính sách RLS trên Supabase, tích hợp cơ chế ghi kép qua Google Apps Script, cài đặt lịch tự kích hoạt chống tạm dừng và bổ sung bộ chuyển mạch dự phòng trên giao diện.")
add_body("Giai đoạn 2 (Thời gian thực và Game hóa): Phát triển giao diện bản đồ 2D cho danh sách chuyên đề, tích hợp cơ chế nhận thưởng nhiệm vụ tuần tích lũy Xu và xây dựng phòng đấu trường trắc nghiệm thời gian thực.")
add_body("Giai đoạn 3 (Phòng thực hành mã nguồn): Xây dựng động cơ phòng Lab Web Iframe, tích hợp SQLite WebAssembly cho bài tập SQL, hoàn thiện Web Worker chạy Python và sắp xếp giao diện kề cận không gian.")

add_heading2("9.2. Danh mục các tệp cần thêm mới và chỉnh sửa")
files_headers = ["Tên tệp tin", "Vị trí thư mục", "Loại thao tác", "Trách nhiệm chuyên biệt"]
files_rows = [
    ["supabase_schema.sql", "Gốc dự án", "Thêm mới", "Kịch bản DDL tạo bảng, chỉ mục và RLS policies."],
    ["Service_SupabaseSync.js", "gas-backend/", "Thêm mới", "Đồng bộ dữ liệu sang Supabase và kích hoạt giữ thức."],
    ["labController.js", "frontend/modules/lab/", "Thêm mới", "Điều phối giao diện phòng thực hành mã nguồn."],
    ["webLab.js", "frontend/modules/lab/", "Thêm mới", "Thực thi và chấm điểm HTML, CSS, JS qua Iframe."],
    ["sqlLab.js", "frontend/modules/lab/", "Thêm mới", "Nạp SQLite WebAssembly và kiểm tra ma trận kết quả."],
    ["pythonWorker.js", "frontend/modules/lab/", "Thêm mới", "Web Worker chạy Pyodide và đếm giờ ngắt luồng."],
    ["mapTemplates.js", "frontend/modules/templates/", "Thêm mới", "Mẫu giao diện bản đồ chuyên đề 2D và đường dẫn SVG."],
    ["api.js", "frontend/services/", "Chỉnh sửa", "Tích hợp Supabase Client và chuyển mạch dự phòng."],
    ["Router.js", "gas-backend/", "Chỉnh sửa", "Thêm móc nối gọi dịch vụ đồng bộ sau các lệnh ghi."],
    ["memberSessions.js", "frontend/modules/member/", "Chỉnh sửa", "Tích hợp nút chuyển đổi giao diện bản đồ 2D."],
    ["memberQuiz.js", "frontend/modules/member/", "Chỉnh sửa", "Tích hợp kênh đấu trường trắc nghiệm thời gian thực."],
    ["gift2010.js", "frontend/modules/", "Chỉnh sửa", "Cập nhật chức năng đổi Xu CLB lấy thẻ đặc quyền."],
    ["test_core.mjs", "Gốc dự án", "Chỉnh sửa", "Bổ sung các ca kiểm thử tự động cho kiến trúc mới."]
]
add_table_strict("Bảng 9.1: Danh mục tệp tin thay đổi trong hệ thống", files_headers, files_rows, [2200, 2270, 1600, 3000],
                 [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.LEFT])

add_heading2("9.3. Ma trận truy vết yêu cầu (Traceability Matrix)")
trace_headers = ["Mã yêu cầu", "Thành phần thực hiện", "Phương pháp kiểm thử nghiệm thu"]
trace_rows = [
    ["FR-01", "api.js, Supabase REST", "Kiểm tra truy vấn trả về dữ liệu danh mục dưới 150 ms."],
    ["FR-02", "Router.js, Service_SupabaseSync.js", "Ghi điểm danh và kiểm tra dữ liệu xuất hiện ở cả Sheet và PostgreSQL."],
    ["FR-03", "api.js (Circuit Breaker)", "Ngắt kết nối mạng Supabase và kiểm tra hệ thống tự đọc từ GAS."],
    ["FR-04", "Trigger GAS, Service_SupabaseSync.js", "Chạy thử nghiệm hàm ping và kiểm tra nhật ký phản hồi mã 200."],
    ["FR-05", "memberSessions.js, mapTemplates.js", "Thao tác cuộn kéo bản đồ và kiểm tra hiển thị các mốc học phần."],
    ["FR-06", "memberQuiz.js, gift2010.js", "Kiểm tra nút nhận thưởng gộp chỉ gửi 1 yêu cầu ghi lên máy chủ."],
    ["FR-07", "memberQuiz.js, Supabase Realtime", "Giả lập 30 kết nối nhận đề thi và hiển thị bảng xếp hạng."],
    ["FR-08", "webLab.js, Iframe Sandbox", "Chạy mã JavaScript độc hại và kiểm tra tính năng ngăn chặn truy cập cookie."],
    ["FR-09", "sqlLab.js, sql.js WASM", "Chạy câu lệnh SELECT và đối chiếu kết quả với ma trận mẫu."],
    ["FR-10", "pythonWorker.js, Pyodide", "Chạy vòng lặp vô hạn và kiểm tra Web Worker tự động ngắt sau 5 giây."]
]
add_table_strict("Bảng 9.2: Ma trận truy vết yêu cầu phần mềm", trace_headers, trace_rows, [1200, 3870, 4000],
                 [WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT])

# Lưu file Word
doc.save(DOC_OUTPUT_PATH)
print(f"Đã tạo thành công tài liệu Word kỹ thuật chuẩn: {DOC_OUTPUT_PATH}")
