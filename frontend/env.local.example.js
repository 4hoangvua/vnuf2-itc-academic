// ====================================================================
// MẪU CẤU HÌNH MÔI TRƯỜNG DEV/TEST CỤC BỘ (LOCAL OVERRIDE)
// Cách dùng: Copy file này thành `frontend/env.local.js` (đã có trong .gitignore)
// và điền URL + Anon Key của Project Supabase Test để chạy thử trên localhost.
// ====================================================================

export const DEV_ENV = {
  SUPABASE_URL: 'https://YOUR_DEV_PROJECT.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_YOUR_DEV_ANON_KEY'
  // Tùy chọn nếu muốn trỏ sang bản Web App GAS Test riêng:
  // GAS_URL: 'https://script.google.com/macros/s/YOUR_DEV_GAS_ID/exec'
};
