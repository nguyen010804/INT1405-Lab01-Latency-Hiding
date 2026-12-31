/* Luật ĐỊNH DẠNG, dùng chung cho cả hai phía.
 * Trình duyệt tải file này để phản hồi ngay; server require() cùng file để kiểm tra lại.
 * Một nguồn duy nhất nên hai phía không bao giờ lệch luật. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FIELDS = {
    username: (v) => /^[a-zA-Z0-9_]{3,20}$/.test(v) ? null : 'Tên đăng nhập gồm 3-20 ký tự: chữ không dấu, số hoặc _.',
    email: (v) => v.length <= 254 && /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v) ? null : 'Email không đúng dạng ten@mien.vn.',
    password: (v) => v.length >= 8 && v.length <= 72 && /[A-Za-z]/.test(v) && /\d/.test(v)
      ? null : 'Mật khẩu dài 8-72 ký tự, có ít nhất một chữ và một số.',
  };

  /** Trả về {trường: lỗi}. Object rỗng nghĩa là hợp lệ. */
  function validate(data) {
    const errors = {};
    for (const [name, check] of Object.entries(FIELDS)) {
      const value = data && data[name];
      const error = typeof value === 'string' ? check(value) : 'Thiếu trường này.';
      if (error) errors[name] = error;
    }
    return errors;
  }

  return { validate, FIELDS };
});
