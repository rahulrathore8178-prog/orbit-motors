const INDIAN_MOBILE = /^[6-9]\d{9}$/;

// "98765 43210", "+91-9876543210", "09876543210" -> "+919876543210". Anything else -> null.
export const normalizeIndianPhone = (input) => {
  if (typeof input !== 'string') return null;
  let digits = input.replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91')) digits = digits.slice(3);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return INDIAN_MOBILE.test(digits) ? `+91${digits}` : null;
};
