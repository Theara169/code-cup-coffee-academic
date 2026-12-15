/**
 * Code Cup Coffee — Input Validation Helpers
 */

export const isValidEmail = (email) => {
  if (!email || typeof email !== 'string') return false;
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email.trim());
};

export const isValidPhone = (phone) => {
  if (!phone || typeof phone !== 'string') return false;
  const cleaned = phone.replace(/[\s-]/g, '');
  return cleaned.length >= 8 && cleaned.length <= 15;
};

export const isNotEmpty = (val) => {
  if (val === null || val === undefined) return false;
  return String(val).trim().length > 0;
};
