/**
 * Code Cup Coffee — Formatting Helpers
 */

/**
 * Formats a number as USD ($X.XX)
 * @param {number|string} amount
 * @returns {string}
 */
export const formatUSD = (amount) => {
  const num = typeof amount === 'number' ? amount : parseFloat(amount) || 0;
  return `$${num.toFixed(2)}`;
};

/**
 * Formats order status into a readable string and badge class
 * @param {string} status
 * @returns {{ label: string, className: string }}
 */
export const formatOrderStatus = (status) => {
  switch (status) {
    case 'PENDING_PAYMENT':
      return { label: 'Awaiting Payment', className: 'badge-warning' };
    case 'PAID':
      return { label: 'Paid', className: 'badge-success' };
    case 'CONFIRMED':
      return { label: 'Confirmed', className: 'badge-forest' };
    case 'PREPARING':
      return { label: 'Preparing', className: 'badge-gold' };
    case 'READY':
      return { label: 'Ready for Pickup', className: 'badge-success' };
    case 'COMPLETED':
      return { label: 'Completed', className: 'badge-forest' };
    case 'CANCELLED':
      return { label: 'Cancelled', className: 'badge-danger' };
    default:
      return { label: status || 'Pending', className: 'badge-forest' };
  }
};

export const currencyLabel = (amount, currency = 'USD') => {
  const format = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: currency === 'KHR' ? 0 : 2,
    maximumFractionDigits: currency === 'KHR' ? 0 : 2,
  });
  return format.format(Number(amount)) + ' ' + currency;
};
