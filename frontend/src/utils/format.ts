/**
 * Định dạng tiền tệ VND (VD: 150.000 ₫)
 */
export function formatCurrency(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(Number(amount))) {
    return '0 ₫';
  }
  const numeric = typeof amount === 'string' ? parseFloat(amount) : amount;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(numeric);
}

/**
 * Định dạng ngày giờ chuẩn Việt Nam (VD: 14/11/2026 22:30)
 */
export function formatDateTime(date: string | Date | undefined | null): string {
  if (!date) return '-';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

/**
 * Định dạng ngày (VD: 14/11/2026)
 */
export function formatDate(date: string | Date | undefined | null): string {
  if (!date) return '-';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

/**
 * Định dạng số lượng (bỏ số 0 thừa sau dấu phẩy)
 */
export function formatQuantity(qty: number | string | undefined | null): string {
  if (qty === undefined || qty === null || isNaN(Number(qty))) {
    return '0';
  }
  const numeric = typeof qty === 'string' ? parseFloat(qty) : qty;
  return new Intl.NumberFormat('vi-VN', {
    maximumFractionDigits: 4,
  }).format(numeric);
}

/**
 * Kiểm tra số điện thoại Việt Nam (đúng 10 chữ số, bắt đầu bằng 0)
 * Trả về chuỗi thông báo lỗi hoặc null nếu hợp lệ.
 */
export function validateVnPhone(phone: string, required = true): string | null {
  const trimmed = phone.trim();
  if (!trimmed) {
    return required ? 'Vui lòng nhập số điện thoại' : null;
  }
  if (trimmed.length > 10) {
    return 'Số điện thoại không được dài hơn 10 ký tự (SĐT ở Việt Nam chỉ dài 10 số)';
  }
  if (!/^[0-9]+$/.test(trimmed)) {
    return 'Số điện thoại chỉ được chứa chữ số (0-9)';
  }
  if (trimmed.length < 10) {
    return 'Số điện thoại Việt Nam phải có đủ 10 chữ số (VD: 0912345678)';
  }
  if (!trimmed.startsWith('0')) {
    return 'Số điện thoại Việt Nam phải bắt đầu bằng số 0';
  }
  return null;
}
