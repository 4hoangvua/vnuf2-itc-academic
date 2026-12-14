// ====================================================================
// TIỆN ÍCH THAO TÁC DOM & CHỐNG SPAGHETTI (DOM & EVENT DELEGATION UTILS)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// 1. Chống XSS triệt để qua escapeHTML().
// 2. Cơ chế Event Delegation tập trung qua thuộc tính data-action & data-id.
// 3. Loại bỏ hoàn toàn sự phụ thuộc vào window.* và inline onclick="...".
// 4. Điều khiển Loading State, Toast Notification và Auto Button Lock.
// ====================================================================

/**
 * Làm sạch chuỗi hiển thị để chống tấn công XSS (Cross-Site Scripting)
 * Bắt buộc áp dụng cho mọi dữ liệu người dùng (Họ tên, Nhận xét, Tên file, Mô tả)
 * @param {string|any} str Chuỗi văn bản cần làm sạch
 * @returns {string} Chuỗi an toàn để chèn vào HTML
 */
export function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Bí danh chữ thường tương thích ngược
 */
export const escapeHtml = escapeHTML;

/**
 * Làm sạch URL trước khi gán vào href/src để chặn XSS qua giao thức nguy hiểm
 * (chỉ cho phép https:, http:, mailto: hoặc đường dẫn tương đối an toàn /, ./, ../, #).
 * @param {string|any} url
 * @param {string} [fallback='#']
 * @returns {string}
 */
export function sanitizeUrl(url, fallback = '#') {
  if (url === null || url === undefined) return fallback;
  const trimmed = String(url).trim();
  if (!trimmed) return fallback;

  const normalized = trimmed.replace(/[\u0000-\u0020]+/g, '');
  if (/^(javascript|data|vbscript):/i.test(normalized)) {
    return fallback;
  }

  if (/^(\/(?!\/)|\.\/|\.\.\/|#)/.test(normalized)) {
    return trimmed;
  }

  if (/^(https?:|mailto:)/i.test(normalized)) {
    return trimmed;
  }

  return fallback;
}

/**
 * So sánh định danh linh hoạt giữa Number và String (vd: 1 và "1", hoặc 'MEET_01' và 'MEET_01')
 * @param {string|number|any} id1
 * @param {string|number|any} id2
 * @returns {boolean}
 */
export function isIdEqual(id1, id2) {
  if (id1 === null || id1 === undefined || id2 === null || id2 === undefined) return false;
  return String(id1).trim() === String(id2).trim();
}

/**
 * Chuyển đổi chuỗi ISO/Date thành định dạng chuẩn YYYY-MM-DDTHH:mm cho input type="datetime-local"
 * Đồng bộ chuẩn hóa theo Múi giờ Việt Nam (Asia/Ho_Chi_Minh - UTC+7).
 * @param {string|Date|any} val
 * @returns {string} Chuỗi định dạng YYYY-MM-DDTHH:mm
 */
export function formatForDateTimeLocal(val) {
  if (!val) return '';
  const str = String(val).trim();
  try {
    // Nếu chuỗi có timezone (Z hoặc +xx:xx / -xx:xx), chuyển sang giờ Việt Nam
    if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(str)) {
      const d = new Date(str);
      if (!isNaN(d.getTime())) {
        const formatter = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Ho_Chi_Minh',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        });
        const parts = formatter.formatToParts(d);
        const getPart = (type) => (parts.find(p => p.type === type) || {}).value || '';
        let h = getPart('hour');
        if (h === '24') h = '00';
        return `${getPart('year')}-${getPart('month')}-${getPart('day')}T${h}:${getPart('minute')}`;
      }
    }

    // Nếu là naive ISO YYYY-MM-DDTHH:mm:ss hoặc YYYY-MM-DDTHH:mm
    const m = str.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})/);
    if (m) {
      return `${m[1]}T${m[2]}`;
    }

    // Nếu chỉ có ngày YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      return `${str}T18:30`;
    }
  } catch (e) {}
  return '';
}

/**
 * Chuẩn hóa chuỗi thời gian nhập từ form sang chuẩn Múi giờ Việt Nam (UTC+7 / +07:00)
 * Đảm bảo Supabase TIMESTAMPTZ lưu trữ chuẩn xác, không bị lệch múi giờ.
 * @param {string|any} val
 * @returns {string} Chuỗi thời gian chuẩn kèm múi giờ +07:00
 */
export function normalizeDateTimeToVN(val) {
  if (!val || typeof val !== 'string') return val;
  const str = val.trim();
  if (!str) return '';
  // Nếu đã có timezone offset (+xx:xx hoặc -xx:xx hoặc Z)
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(str)) {
    return str;
  }
  // Nếu là format datetime-local: YYYY-MM-DDTHH:mm hoặc YYYY-MM-DDTHH:mm:ss
  if (/^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2})?$/.test(str)) {
    const formatted = str.replace(' ', 'T');
    const withSec = formatted.length === 16 ? `${formatted}:00` : formatted;
    return `${withSec}+07:00`;
  }
  // Nếu chỉ là ngày YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return `${str}T18:30:00+07:00`;
  }
  return str;
}

/**
 * Trình truy vấn DOM ngắn gọn (Shorthand Selector)
 */
export const $ = (selector, scope = document) => scope.querySelector(selector);
export const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

/**
 * So sánh danh sách DOM cũ và dữ liệu mới theo key duy nhất,
 * chỉ cập nhật / thay thế những phần tử thực sự thay đổi hoặc thêm mới.
 * Giữ nguyên trạng thái DOM (focus, selection, scroll) của các phần tử không đổi.
 *
 * @param {HTMLElement|string} container Container chứa danh sách
 * @param {Array<Object>} items Mảng dữ liệu mới cần hiển thị
 * @param {string} keyField Tên trường định danh duy nhất (vd: 'SessionID', 'SubID', 'MSSV', 'DocID')
 * @param {Function} renderFn Hàm render từng item: (item, index) => string HTML
 */
export function diffRenderList(container, items, keyField, renderFn) {
  const rootEl = typeof container === 'string' ? $(container) : container;
  if (!rootEl) return;

  if (!items || items.length === 0) {
    rootEl.replaceChildren();
    return;
  }

  // 1. Ánh xạ các phần tử con hiện có có thuộc tính [data-key]
  // Đồng thời dọn dẹp ngay các phần tử skeleton loading hoặc placeholder không có data-key
  const existingMap = new Map();
  Array.from(rootEl.children).forEach(child => {
    const key = child.getAttribute('data-key');
    if (key) {
      existingMap.set(key, child);
    } else {
      child.remove();
    }
  });

  const seenKeys = new Set();
  const template = typeof document !== 'undefined' && document.createElement ? document.createElement('template') : null;

  items.forEach((item, index) => {
    const rawKey = item[keyField];
    const key = rawKey !== undefined && rawKey !== null ? String(rawKey) : String(index);
    seenKeys.add(key);

    const newHtml = renderFn(item, index);
    let newEl = null;

    if (template && template.content) {
      template.innerHTML = newHtml.trim();
      newEl = template.content.firstElementChild;
    } else if (typeof document !== 'undefined' && document.createElement) {
      const isTr = /^\s*<tr[\s>]/i.test(newHtml);
      const wrapper = document.createElement(isTr ? 'tbody' : 'div');
      wrapper.innerHTML = newHtml.trim();
      newEl = wrapper.firstElementChild;
    }

    if (!newEl) return;

    // Đảm bảo data-key hiện diện trên phần tử gốc
    if (!newEl.hasAttribute('data-key')) {
      newEl.setAttribute('data-key', key);
    }

    let targetEl;
    if (existingMap.has(key)) {
      const existingEl = existingMap.get(key);
      // So sánh outerHTML; nếu có khác biệt mới thay thế để tránh repaint / mất trạng thái focus
      if (existingEl.outerHTML !== newEl.outerHTML) {
        existingEl.replaceWith(newEl);
        targetEl = newEl;
        existingMap.set(key, newEl);
      } else {
        targetEl = existingEl;
      }
    } else {
      targetEl = newEl;
      existingMap.set(key, newEl);
    }

    // 2. Định vị thứ tự (Reorder)
    const currentChildAtIndex = rootEl.children[index];
    if (currentChildAtIndex !== targetEl) {
      rootEl.insertBefore(targetEl, currentChildAtIndex || null);
    }
  });

  // 3. Xóa các phần tử cũ không còn nằm trong danh sách mới
  existingMap.forEach((el, key) => {
    if (!seenKeys.has(key)) {
      el.remove();
    }
  });
}

/**
 * Vá DOM cục bộ (Native DOM Morphing) giúp cập nhật giao diện mà không gây nháy màn hình
 * hay làm mất focus / giá trị đang gõ trong <input>, <textarea>, <select>.
 *
 * @param {HTMLElement|string} container Phần tử DOM hoặc CSS selector đích
 * @param {string} newHtml Chuỗi HTML mới cần đồng bộ
 */
export function patchHTML(container, newHtml) {
  const rootEl = typeof container === 'string' ? $(container) : container;
  if (!rootEl) return;

  const htmlStr = String(newHtml || '').trim();
  if (!htmlStr) {
    if (rootEl.hasChildNodes()) rootEl.replaceChildren();
    return;
  }

  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    rootEl.innerHTML = htmlStr;
    return;
  }

  const template = document.createElement('template');
  if (!template.content) {
    if (rootEl.innerHTML !== htmlStr) rootEl.innerHTML = htmlStr;
    return;
  }
  template.innerHTML = htmlStr;

  const activeEl = document.activeElement;
  const syncAttributes = (oldEl, newEl) => {
    const isFocusedInput = activeEl && (oldEl === activeEl) &&
      (oldEl.tagName === 'INPUT' || oldEl.tagName === 'TEXTAREA' || oldEl.tagName === 'SELECT');

    Array.from(oldEl.attributes).forEach(attr => {
      if (!newEl.hasAttribute(attr.name)) {
        if (isFocusedInput && attr.name === 'value') return;
        oldEl.removeAttribute(attr.name);
      }
    });
    Array.from(newEl.attributes).forEach(attr => {
      if (isFocusedInput && attr.name === 'value') return;
      if (oldEl.getAttribute(attr.name) !== attr.value) {
        oldEl.setAttribute(attr.name, attr.value);
      }
    });
  };

  const patchChildren = (oldParent, newParent) => {
    const oldNodes = Array.from(oldParent.childNodes);
    const newNodes = Array.from(newParent.childNodes);

    // Ánh xạ các element theo data-key hoặc id để tái sử dụng đúng node
    const keyedOld = new Map();
    oldNodes.forEach(n => {
      if (n.nodeType === 1) {
        const k = n.getAttribute('data-key') || n.id;
        if (k) keyedOld.set(k, n);
      }
    });

    newNodes.forEach((newNode, idx) => {
      let oldNode = oldParent.childNodes[idx] || null;
      if (newNode.nodeType === 1) {
        const nk = newNode.getAttribute('data-key') || newNode.id;
        if (nk && keyedOld.has(nk)) {
          const matched = keyedOld.get(nk);
          if (matched !== oldNode) {
            oldParent.insertBefore(matched, oldNode);
            oldNode = matched;
          }
        }
      }

      if (!oldNode) {
        oldParent.appendChild(newNode.cloneNode(true));
        return;
      }

      if (oldNode.nodeType !== newNode.nodeType ||
          (oldNode.nodeType === 1 && oldNode.tagName !== newNode.tagName)) {
        oldParent.replaceChild(newNode.cloneNode(true), oldNode);
        return;
      }

      if (oldNode.nodeType === 3 || oldNode.nodeType === 8) {
        if (oldNode.textContent !== newNode.textContent) {
          oldNode.textContent = newNode.textContent;
        }
        return;
      }

      if (oldNode.nodeType === 1) {
        syncAttributes(oldNode, newNode);
        const containsFocus = activeEl && (oldNode === activeEl || (typeof oldNode.contains === 'function' && oldNode.contains(activeEl)));
        if (!containsFocus && oldNode.innerHTML === newNode.innerHTML) {
          return;
        }
        patchChildren(oldNode, newNode);
      }
    });

    while (oldParent.childNodes.length > newNodes.length) {
      const last = oldParent.lastChild;
      if (activeEl && last && (last === activeEl || (typeof last.contains === 'function' && last.contains(activeEl)))) {
        break;
      }
      oldParent.removeChild(last);
    }
  };

  patchChildren(rootEl, template.content);
}

/**
 * CƠ CHẾ EVENT DELEGATION TẬP TRUNG
 * Gắn 1 listener duy nhất trên Container để quản lý toàn bộ các phần tử con có data-action="..."
 * 
 * @param {HTMLElement|string} container Phần tử DOM hoặc CSS selector cha
 * @param {Object} actionMap Bản đồ các handler: { [actionName]: (element, event, dataset) => void }
 * @param {string} [eventType='click'] Loại sự kiện lắng nghe (click, change, input...)
 * @returns {Function} Hàm hủy đăng ký listener (Cleanup)
 */
export function attachEventDelegation(container, actionMap, eventType = 'click') {
  const rootEl = typeof container === 'string' ? $(container) : container;
  if (!rootEl) {
    console.warn('[EventDelegation] Không tìm thấy container:', container);
    return () => {};
  }

  const listener = async (event) => {
    // Tìm phần tử gần nhất có thuộc tính data-action
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl || !rootEl.contains(actionEl)) return;

    // QUAN TRỌNG: Thẻ FORM có data-action chỉ dùng cho submit delegation (attachFormDelegation).
    // Bỏ qua tuyệt đối đối với các sự kiện click, change, input... để không kích hoạt nhầm action click
    // hoặc cảnh báo thiếu handler khi người dùng tương tác với form/checkbox/dropdown.
    if (
      actionEl.tagName === 'FORM' || 
      (eventType === 'click' && actionEl.tagName === 'SELECT') || 
      (event.target && event.target.tagName === 'INPUT' && event.target.type === 'file')
    ) {
      return;
    }

    // CHỐNG SPAM CLICK: Nếu phần tử đang bận hoặc disabled, chặn ngay lập tức
    if (actionEl.dataset.isActionBusy === 'true' || actionEl.disabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    const actionName = actionEl.getAttribute('data-action');
    if (!actionName) return;

    const handler = actionMap[actionName];
    if (typeof handler === 'function') {
      // Nếu là thẻ a hoặc button, ngăn reload trang mặc định nếu là hash / dummy link
      if (actionEl.tagName === 'A' && (actionEl.getAttribute('href') === '#' || actionEl.getAttribute('href') === 'javascript:void(0)')) {
        event.preventDefault();
      }

      // Trích xuất dataset tiện lợi: { id, tab, status, paginationId, page, ... }
      const dataset = {
        id: actionEl.getAttribute('data-id') || actionEl.dataset.id || '',
        tab: actionEl.getAttribute('data-tab') || actionEl.dataset.tab || '',
        status: actionEl.getAttribute('data-status') || actionEl.dataset.status || '',
        paginationId: actionEl.getAttribute('data-pagination-id') || actionEl.dataset.paginationId || '',
        page: actionEl.getAttribute('data-page') || actionEl.dataset.page || '',
        ...actionEl.dataset
      };

      actionEl.dataset.isActionBusy = 'true';
      try {
        const result = handler(actionEl, event, dataset);
        if (result && typeof result.then === 'function') {
          await result;
        }
      } catch (err) {
        console.error(`[EventDelegation] Lỗi khi xử lý action "${actionName}":`, err);
      } finally {
        actionEl.dataset.isActionBusy = 'false';
      }
    } else {
      console.warn(`[EventDelegation] Chưa có handler cho action "${actionName}"`);
    }
  };

  rootEl.addEventListener(eventType, listener);
  return () => rootEl.removeEventListener(eventType, listener);
}

/**
 * Event Delegation chuyên dụng cho các thẻ Form submit ([data-action])
 * Tự động khóa chống Double-submit / Spam và đặt trạng thái Button Loading đồng bộ
 * @param {HTMLElement|string} container Container bao bọc các form
 * @param {Object} formActionMap Bản đồ các handler: { [actionName]: (formEl, event, formData) => void }
 * @returns {Function}
 */
export function attachFormDelegation(container, formActionMap) {
  const rootEl = typeof container === 'string' ? $(container) : container;
  if (!rootEl) return () => {};

  // Vô hiệu hóa HTML5 validation tự động của browser (Không dùng popup tooltip mặc định)
  const forms = rootEl.querySelectorAll ? rootEl.querySelectorAll('form') : [];
  forms.forEach(f => { f.noValidate = true; });

  const submitListener = async (event) => {
    const formEl = event.target.closest('form[data-action]');
    if (!formEl || !rootEl.contains(formEl)) return;

    formEl.noValidate = true;
    event.preventDefault();

    // CHỐNG SPAM SUBMIT: Nếu form đang gửi, drop sự kiện submit kế tiếp
    if (formEl.dataset.isSubmitting === 'true') {
      return;
    }

    // Xóa thông báo lỗi cũ của form trước khi xử lý submit
    clearFormError(formEl);

    const actionName = formEl.getAttribute('data-action');
    const handler = formActionMap[actionName];

    if (typeof handler === 'function') {
      const formData = new FormData(formEl);
      const submitBtn = formEl.querySelector('button[type="submit"]') || formEl.querySelector('button:not([type="button"])');

      formEl.dataset.isSubmitting = 'true';
      if (submitBtn) {
        setButtonLoading(submitBtn, true);
      }

      try {
        const result = handler(formEl, event, formData);
        if (result && typeof result.then === 'function') {
          await result;
        }
      } catch (err) {
        console.error(`[FormDelegation] Lỗi khi submit form "${actionName}":`, err);
      } finally {
        formEl.dataset.isSubmitting = 'false';
        if (submitBtn) {
          setButtonLoading(submitBtn, false);
        }
      }
    }
  };

  rootEl.addEventListener('submit', submitListener);
  return () => rootEl.removeEventListener('submit', submitListener);
}

// --------------------------------------------------------------------
// ĐIỀU KHIỂN THÔNG BÁO LỖI FORM CHUYÊN DỤNG (DEDICATED FORM VALIDATION ERRORS)
// --------------------------------------------------------------------

const inputShakeTimers = new WeakMap();

/**
 * Hiển thị lỗi form riêng biệt (Dedicated Form Error Alert)
 * Thay thế hoàn toàn popup tooltip tự động mặc định của trình duyệt.
 * 
 * @param {HTMLFormElement|string} form Form phần tử hoặc Selector / ID
 * @param {string} message Thông báo lỗi hiển thị cho người dùng
 * @param {HTMLElement|string} [invalidInput] Phần tử input bị lỗi để highlight và focus
 */
export function showFormError(form, message, invalidInput = null) {
  const hasDoc = typeof document !== 'undefined';
  const formEl = typeof form === 'string'
    ? (hasDoc ? (document.getElementById(form) || $(form)) : null)
    : form;
  if (!formEl) return;

  // 1. Tìm hoặc tạo khối thông báo lỗi riêng biệt cho Form
  let errBox = formEl.querySelector('.js-form-error, [id$="-error"], [id$="-error-alert"]');
  let errMsg = null;

  if (errBox) {
    errMsg = errBox.querySelector('.js-error-msg, [id$="-error-msg"]') || errBox;
  } else if (hasDoc && typeof document.createElement === 'function') {
    // Tự động tạo khối thông báo lỗi chuẩn BHT nếu form chưa có sẵn
    errBox = document.createElement('div');
    errBox.className = 'bht-form-error-alert js-form-error mb-3';
    errBox.innerHTML = `
      <i class="fa-solid fa-triangle-exclamation mt-0.5 shrink-0 text-sm"></i>
      <span class="leading-relaxed js-error-msg"></span>
    `;
    formEl.prepend(errBox);
    errMsg = errBox.querySelector('.js-error-msg');
  }

  if (errMsg) {
    errMsg.textContent = message;
  }
  if (errBox) {
    errBox.classList.remove('hidden');
    // Re-trigger error alert entrance animation smoothly
    if (errBox.style) {
      errBox.style.animation = 'none';
      void errBox.offsetWidth;
      errBox.style.animation = '';
    }
  }

  // 2. Highlight trường nhập liệu bị lỗi (nếu có)
  const inputEl = typeof invalidInput === 'string'
    ? ((hasDoc ? document.getElementById(invalidInput) : null) || formEl.querySelector(invalidInput))
    : invalidInput;

  if (inputEl) {
    inputEl.classList.add('has-error');
    // Tactile shake feedback (remove -> reflow -> add -> auto-remove after 320ms)
    const prevShakeTimer = inputShakeTimers.get(inputEl);
    if (prevShakeTimer) clearTimeout(prevShakeTimer);
    inputEl.classList.remove('bht-input-shake');
    void inputEl.offsetWidth;
    inputEl.classList.add('bht-input-shake');
    const shakeTimer = setTimeout(() => {
      inputEl.classList.remove('bht-input-shake');
      inputShakeTimers.delete(inputEl);
    }, 320);
    inputShakeTimers.set(inputEl, shakeTimer);

    try {
      inputEl.focus();
    } catch (_) {}

    // Tự động xóa lỗi ngay khi người dùng bắt đầu nhập / sửa giá trị
    const clearHandler = () => {
      inputEl.classList.remove('has-error', 'bht-input-shake');
      if (errBox) errBox.classList.add('hidden');
      inputEl.removeEventListener('input', clearHandler);
      inputEl.removeEventListener('change', clearHandler);
    };
    inputEl.addEventListener('input', clearHandler);
    inputEl.addEventListener('change', clearHandler);
  }
}

/**
 * Xóa thông báo lỗi và bỏ highlight tất cả các trường trong form
 * @param {HTMLFormElement|string} form Form phần tử hoặc Selector / ID
 */
export function clearFormError(form) {
  const hasDoc = typeof document !== 'undefined';
  const formEl = typeof form === 'string'
    ? (hasDoc ? (document.getElementById(form) || $(form)) : null)
    : form;
  if (!formEl) return;

  const errBoxes = formEl.querySelectorAll('.js-form-error, [id$="-error"], [id$="-error-alert"]');
  errBoxes.forEach(b => b.classList.add('hidden'));

  const inputs = formEl.querySelectorAll('.has-error, .bht-input-shake');
  inputs.forEach(i => i.classList.remove('has-error', 'bht-input-shake'));
}

// --------------------------------------------------------------------
// ĐIỀU KHIỂN TOAST THÔNG BÁO TOÀN CỤC (PREMIUM TOAST STACK - MAX 3)
// --------------------------------------------------------------------

const MAX_ACTIVE_TOASTS = 3;
const TOAST_LEAVE_MS = 200;
const toastStateMap = new WeakMap();

const TOAST_ICON_MAP = {
  success: 'fa-circle-check text-ok',
  error: 'fa-circle-exclamation text-err',
  warning: 'fa-triangle-exclamation text-warn',
  info: 'fa-circle-info text-accent'
};

function dismissToastItem(toastEl) {
  if (!toastEl || toastEl.classList.contains('is-leaving')) return;
  const state = toastStateMap.get(toastEl);
  if (state && state.timerId) {
    clearTimeout(state.timerId);
    state.timerId = null;
  }
  toastEl.classList.remove('is-entering');
  toastEl.classList.add('is-leaving');
  setTimeout(() => {
    if (toastEl.parentNode) {
      toastEl.remove();
    }
  }, TOAST_LEAVE_MS);
}

/**
 * Hiển thị thông báo Toast nổi dạng Stack (tối đa 3 toast cùng lúc)
 * Tương thích ngược 100% với showToast(msg, type, 4000) và hỗ trợ showToast(msg, type, { duration, title })
 * @param {string} message Nội dung thông báo
 * @param {'info'|'success'|'warning'|'error'} [type='info'] Loại thông báo
 * @param {number|{duration?: number, title?: string}} [durationOrOptions=4000] Thời gian hiển thị (ms) hoặc tùy chọn
 */
export function showToast(message, type = 'info', durationOrOptions = 4000) {
  if (typeof document === 'undefined') return;
  const container = $('#global-toast');
  if (!container) return;

  let duration = 4000;
  let title = '';
  if (typeof durationOrOptions === 'object' && durationOrOptions !== null) {
    if (typeof durationOrOptions.duration === 'number' && !Number.isNaN(durationOrOptions.duration)) {
      duration = durationOrOptions.duration;
    }
    if (durationOrOptions.title) {
      title = String(durationOrOptions.title);
    }
  } else if (typeof durationOrOptions === 'number' && !Number.isNaN(durationOrOptions)) {
    duration = durationOrOptions;
  }

  const safeType = Object.prototype.hasOwnProperty.call(TOAST_ICON_MAP, type) ? type : 'info';
  const iconClass = TOAST_ICON_MAP[safeType];

  // Nếu đã đạt giới hạn 3 toast đang hoạt động, đóng mượt toast cũ nhất
  const activeToasts = Array.from(container.querySelectorAll('.bht-toast-item:not(.is-leaving)'));
  while (activeToasts.length >= MAX_ACTIVE_TOASTS) {
    const oldest = activeToasts.shift();
    dismissToastItem(oldest);
  }

  const toastEl = document.createElement('div');
  toastEl.className = `bht-toast-item bht-toast-${safeType} is-entering`;
  toastEl.setAttribute('role', safeType === 'error' ? 'alert' : 'status');

  const safeTitleHtml = title
    ? `<div class="text-xs font-semibold text-ink leading-snug mb-0.5">${escapeHTML(title)}</div>`
    : '';
  const safeDuration = Math.max(0, Number(duration) || 0);
  const progressHtml = safeDuration > 0
    ? `<div class="bht-toast-progress" aria-hidden="true"><div class="bht-toast-progress-bar" style="--toast-duration: ${safeDuration}ms;"></div></div>`
    : '';

  toastEl.innerHTML = `
    <i class="fa-solid ${iconClass} text-base flex-shrink-0 mt-0.5" aria-hidden="true"></i>
    <div class="min-w-0 flex-1">
      ${safeTitleHtml}
      <div class="text-xs font-medium leading-relaxed text-ink break-words">${escapeHTML(message)}</div>
    </div>
    <button type="button" data-action="hide-toast" class="text-ink-muted hover:text-ink transition-colors ml-1 p-1 flex-shrink-0" title="Đóng" aria-label="Đóng thông báo">
      <i class="fa-solid fa-xmark text-xs" aria-hidden="true"></i>
    </button>
    ${progressHtml}
  `;

  container.appendChild(toastEl);

  if (safeDuration > 0) {
    const progressBar = toastEl.querySelector('.bht-toast-progress-bar');
    const state = {
      timerId: null,
      remaining: safeDuration,
      startedAt: Date.now(),
      isPaused: false
    };
    toastStateMap.set(toastEl, state);

    const startTimer = () => {
      if (toastEl.classList.contains('is-leaving')) return;
      if (state.remaining <= 0) {
        dismissToastItem(toastEl);
        return;
      }
      state.isPaused = false;
      state.startedAt = Date.now();
      state.timerId = setTimeout(() => {
        state.timerId = null;
        dismissToastItem(toastEl);
      }, state.remaining);
    };

    const pauseTimer = () => {
      if (state.isPaused || !state.timerId) return;
      clearTimeout(state.timerId);
      state.timerId = null;
      state.remaining = Math.max(0, state.remaining - (Date.now() - state.startedAt));
      state.isPaused = true;
      if (progressBar) progressBar.style.animationPlayState = 'paused';
    };

    const resumeTimer = () => {
      if (!state.isPaused || toastEl.classList.contains('is-leaving')) return;
      if (progressBar) progressBar.style.animationPlayState = 'running';
      startTimer();
    };

    toastEl.addEventListener('mouseenter', pauseTimer);
    toastEl.addEventListener('pointerenter', pauseTimer);
    toastEl.addEventListener('mouseleave', resumeTimer);
    toastEl.addEventListener('pointerleave', resumeTimer);

    startTimer();
  }
}

/**
 * Ẩn thông báo Toast (đóng riêng 1 toast nếu truyền element con, hoặc đóng tất cả nếu không truyền target)
 * @param {HTMLElement|null} [target=null] Phần tử bên trong toast cần đóng (vd: nút Close)
 */
export function hideToast(target = null) {
  if (typeof document === 'undefined') return;
  if (target && typeof target.closest === 'function') {
    const item = target.closest('.bht-toast-item');
    if (item) {
      dismissToastItem(item);
      return;
    }
  }
  const container = $('#global-toast');
  if (!container) return;
  container.querySelectorAll('.bht-toast-item').forEach(dismissToastItem);
}

// --------------------------------------------------------------------
// ĐIỀU KHIỂN OVERLAY LOADING TOÀN CỤC
// --------------------------------------------------------------------

/**
 * Hiển thị màn che Loading toàn cục
 * @param {string} [text='Đang tải dữ liệu...'] Dòng chữ hiển thị kèm spinner
 */
export function showGlobalLoading(text = 'Đang tải dữ liệu...') {
  const overlay = $('#global-loading-overlay');
  const label = $('#global-loading-text');
  if (label) label.textContent = text;
  if (overlay) overlay.classList.remove('hidden');
}

/**
 * Ẩn màn che Loading toàn cục
 */
export function hideGlobalLoading() {
  const overlay = $('#global-loading-overlay');
  if (overlay) overlay.classList.add('hidden');
}

// --------------------------------------------------------------------
// TỰ ĐỘNG KHÓA NÚT BẤM (BUTTON LOADING & LOCK HELPER)
// --------------------------------------------------------------------

/**
 * Đặt trạng thái Loading cho một nút bấm:
 * CHỈ thay đổi/chèn icon spinner (fa-circle-notch fa-spin),
 * TUYỆT ĐỐI KHÔNG thay đổi text hay thay cả khối HTML,
 * khóa kích thước tạm thời để tránh làm nhảy hoặc bể layout các phần tử bên cạnh.
 * 
 * @param {HTMLButtonElement|HTMLElement} buttonEl Nút bấm cần khóa/mở
 * @param {boolean} isLoading Trạng thái đang tải (true/false)
 */
export function setButtonLoading(buttonEl, isLoading) {
  if (!buttonEl) return;

  if (isLoading) {
    if (buttonEl.dataset.isBtnBusy === 'true') return;
    buttonEl.dataset.isBtnBusy = 'true';
    buttonEl.disabled = true;
    buttonEl.classList.add('bht-btn-loading', 'pointer-events-none');

    // Khóa tạm thời kích thước bề ngang để tránh layout shift / giật nút
    const rect = buttonEl.getBoundingClientRect();
    if (rect.width > 0 && !buttonEl.style.minWidth) {
      buttonEl.style.minWidth = `${rect.width}px`;
      buttonEl.dataset.hadLockedWidth = 'true';
    }

    // Tìm icon font-awesome hiện có bên trong nút
    const existingIcon = buttonEl.querySelector('i.fa, i.fas, i.far, i.fa-solid, i.fa-regular, i.fa-brands');
    if (existingIcon) {
      if (!existingIcon.dataset.originalClass) {
        existingIcon.dataset.originalClass = existingIcon.className;
      }
      // Giữ lại các class margin (mr-*, ml-*) và kích thước (text-*) nếu có
      const preserveClasses = existingIcon.className.match(/(m[lrxy]-[0-9.]+|text-[a-z0-9]+)/g) || [];
      existingIcon.className = `fa-solid fa-circle-notch fa-spin ${preserveClasses.join(' ')}`.trim();
    } else {
      // Nếu nút chưa có icon nào, chỉ chèn tạm spinner phía trước text mà không xóa/sửa text
      const spinner = document.createElement('i');
      spinner.className = 'fa-solid fa-circle-notch fa-spin text-xs mr-1.5 js-btn-temp-spinner';
      buttonEl.prepend(spinner);
    }
  } else {
    buttonEl.dataset.isBtnBusy = 'false';
    buttonEl.disabled = false;
    buttonEl.classList.remove('bht-btn-loading', 'pointer-events-none');

    // Mở khóa kích thước đã đặt tạm
    if (buttonEl.dataset.hadLockedWidth === 'true') {
      buttonEl.style.minWidth = '';
      delete buttonEl.dataset.hadLockedWidth;
    }

    // Gỡ spinner tạm thời nếu trước đó chèn thêm
    const tempSpinner = buttonEl.querySelector('.js-btn-temp-spinner');
    if (tempSpinner) {
      tempSpinner.remove();
    }

    // Phục hồi class icon gốc
    const existingIcon = buttonEl.querySelector('i[data-original-class]');
    if (existingIcon) {
      existingIcon.className = existingIcon.dataset.originalClass;
      delete existingIcon.dataset.originalClass;
    }

    if (buttonEl.dataset.originalHtml) {
      delete buttonEl.dataset.originalHtml;
    }
  }
}

/**
 * Bọc một tác vụ bất đồng bộ (Async Function) với trạng thái khóa nút bấm tự động
 * @param {HTMLButtonElement} buttonEl Nút bấm kích hoạt tác vụ
 * @param {Function} asyncFn Hàm async cần thực thi
 */
export async function withButtonLock(buttonEl, asyncFn) {
  if (!buttonEl || buttonEl.disabled) return;
  setButtonLoading(buttonEl, true);
  try {
    return await asyncFn();
  } finally {
    setButtonLoading(buttonEl, false);
  }
}

/**
 * Khóa hoặc mở khóa tất cả các control trong một Form
 * @param {HTMLFormElement} formEl Form cần khóa
 * @param {boolean} disabled Trạng thái khóa
 */
export function setFormDisabled(formEl, disabled) {
  if (!formEl) return;
  const elements = formEl.querySelectorAll('input, select, textarea, button');
  elements.forEach(el => {
    el.disabled = disabled;
    if (disabled) {
      el.classList.add('opacity-70', 'pointer-events-none');
    } else {
      el.classList.remove('opacity-70', 'pointer-events-none');
    }
  });
}

/**
 * Khởi tạo tính năng kéo chuột (Mouse Drag-to-Scroll) và lăn chuột (Wheel-to-Scroll)
 * cho các dải container cuộn ngang trên Desktop (Notion / Spotify Style).
 * Hoạt động qua Event Delegation toàn cục nên tự động áp dụng cho mọi thanh filter động.
 */
export function initHorizontalDragScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const SCROLL_CONTAINER_SELECTOR = '.scrollbar-none, .scrollbar-hide, [data-drag-scroll], .bht-scroll-x';

  let isDown = false;
  let startX = 0;
  let initialScrollLeft = 0;
  let activeContainer = null;
  let hasDragged = false;
  const dragThreshold = 6;

  // 1. Mousedown: Bắt đầu theo dõi kéo
  document.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return; // Chỉ xử lý chuột trái
    const container = e.target.closest(SCROLL_CONTAINER_SELECTOR);
    if (!container) return;

    // Chỉ kích hoạt nếu container có nội dung bị tràn cần cuộn
    if (container.scrollWidth <= container.clientWidth) return;

    isDown = true;
    hasDragged = false;
    activeContainer = container;
    startX = e.pageX - container.getBoundingClientRect().left;
    initialScrollLeft = container.scrollLeft;
  });

  // 2. Mousemove: Di chuyển chuột kéo cuộn
  window.addEventListener('mousemove', (e) => {
    if (!isDown || !activeContainer) return;

    const currentX = e.pageX - activeContainer.getBoundingClientRect().left;
    const diff = currentX - startX;

    if (Math.abs(diff) > dragThreshold) {
      if (!hasDragged) {
        hasDragged = true;
        activeContainer.classList.add('is-dragging');
        document.body.classList.add('select-none');
      }
      activeContainer.scrollLeft = initialScrollLeft - diff;
    }
  });

  // 3. Mouseup / Mouseleave: Kết thúc kéo
  const endDrag = () => {
    if (!isDown) return;
    isDown = false;
    if (activeContainer) {
      activeContainer.classList.remove('is-dragging');
      activeContainer = null;
    }
    document.body.classList.remove('select-none');
    if (hasDragged) {
      setTimeout(() => {
        hasDragged = false;
      }, 60);
    }
  };

  window.addEventListener('mouseup', endDrag);

  // 4. Click capture: Chặn click kích hoạt nhầm action khi vừa kéo chuột xong
  document.addEventListener('click', (e) => {
    if (hasDragged) {
      const container = e.target.closest(SCROLL_CONTAINER_SELECTOR);
      if (container) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    }
  }, true);

  // 5. Wheel: Lăn chuột dọc chuyển thành cuộn ngang mượt mà trên desktop
  document.addEventListener('wheel', (e) => {
    const container = e.target.closest(SCROLL_CONTAINER_SELECTOR);
    if (!container) return;

    if (container.scrollWidth > container.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      const maxScroll = container.scrollWidth - container.clientWidth;
      const atStart = container.scrollLeft <= 1 && e.deltaY < 0;
      const atEnd = container.scrollLeft >= maxScroll - 1 && e.deltaY > 0;

      if (!atStart && !atEnd) {
        container.scrollLeft += e.deltaY * 0.85;
        e.preventDefault();
      }
    }
  }, { passive: false });
}

export const initDragScroll = initHorizontalDragScroll;

/**
 * Sao chép chuỗi vào Clipboard đáng tin cậy trên cả HTTP dev lẫn HTTPS/Modal
 * @param {string} text
 * @returns {Promise<boolean>}
 */
export async function copyTextToClipboard(text) {
  const value = String(text ?? '');
  if (!value || typeof document === 'undefined') return false;

  let copied = false;
  if (typeof navigator !== 'undefined' && window.isSecureContext && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
    } catch (_) {
      copied = false;
    }
  }

  if (!copied) {
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      const host = (document.activeElement && document.activeElement.closest && document.activeElement.closest('[role="dialog"]')) || document.body;
      host.appendChild(ta);
      ta.focus({ preventScroll: true });
      ta.select();
      ta.setSelectionRange(0, value.length);
      copied = document.execCommand('copy');
      ta.remove();
    } catch (_) {
      copied = false;
    }
  }

  return copied;
}

