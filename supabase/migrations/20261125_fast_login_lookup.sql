-- ====================================================================
-- MIGRATION: TĂNG TỐC ĐĂNG NHẬP OTP (FAST ZERO-PASSWORD LOGIN)
-- Ban Học Thuật - CLB Tin Học VNUF2
-- Mục đích: Cho phép tra cứu trạng thái MSSV & email đã che (~80ms)
-- từ trình duyệt trước khi gửi mail OTP qua GAS mà không làm lộ email gốc.
-- ====================================================================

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
