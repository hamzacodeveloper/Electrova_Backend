// Currency service for Electrova eCommerce backend
// Handles PKR/USD conversions using configured manual rate (280 PKR = 1 USD)
// Rate is a documented assumption, not a live market rate

// Configuration from .env
// DEFAULT_CURRENCY=PKR
// SUPPORTED_CURRENCIES=PKR,USD
// USD_TO_PKR_RATE=280
// EXCHANGE_RATE_MODE=manual

const DEFAULT_CURRENCY = process.env.DEFAULT_CURRENCY || 'PKR';
const SUPPORTED_CURRENCIES = (process.env.SUPPORTED_CURRENCIES || 'PKR,USD').split(',').map(c => c.trim());
const USD_TO_PKR_RATE = parseFloat(process.env.USD_TO_PKR_RATE || '280');
const EXCHANGE_RATE_MODE = process.env.EXCHANGE_RATE_MODE || 'manual';

/**
 * Check if a currency is supported
 * @param {string} currency - Currency code to validate
 * @returns {boolean} - Whether the currency is supported
 */
function isSupportedCurrency(currency) {
  return SUPPORTED_CURRENCIES.includes(currency);
}

/**
 * Convert PKR amount to USD using the configured rate
 * @param {number} pkrAmount - Amount in PKR
 * @returns {number} - Amount in USD (rounded to 2 decimal places)
 */
function pkrToUsd(pkrAmount) {
  if (pkrAmount === 0 || pkrAmount === null || pkrAmount === undefined) {
    return 0;
  }
  const usdAmount = pkrAmount / USD_TO_PKR_RATE;
  return Math.round(usdAmount * 100) / 100; // Round to 2 decimal places
}

/**
 * Convert USD amount to PKR using the configured rate
 * @param {number} usdAmount - Amount in USD
 * @returns {number} - Amount in PKR (rounded to 2 decimal places)
 */
function usdToPkr(usdAmount) {
  if (usdAmount === 0 || usdAmount === null || usdAmount === undefined) {
    return 0;
  }
  const pkrAmount = usdAmount * USD_TO_PKR_RATE;
  return Math.round(pkrAmount * 100) / 100; // Round to 2 decimal places
}

/**
 * Get the configured exchange rate
 * @returns {number} - The PKR per 1 USD rate
 */
function getExchangeRate() {
  return USD_TO_PKR_RATE;
}

/**
 * Get the default currency
 * @returns {string} - The default currency code
 */
function getDefaultCurrency() {
  return DEFAULT_CURRENCY;
}

/**
 * Get all supported currencies
 * @returns {string[]} - Array of supported currency codes
 */
function getSupportedCurrencies() {
  return SUPPORTED_CURRENCIES;
}

/**
 * Convert a price from one currency to another
 * @param {number} amount - The price amount
 * @param {string} fromCurrency - Source currency (PKR or USD)
 * @param {string} toCurrency - Target currency (PKR or USD)
 * @returns {object} - Conversion result with amount and rate used
 */
function convertCurrency(amount, fromCurrency, toCurrency) {
  // If same currency, return original amount
  if (fromCurrency === toCurrency) {
    return {
      amount: Math.round(amount * 100) / 100,
      rate: USD_TO_PKR_RATE,
      fromCurrency,
      toCurrency,
    };
  }

  // Validate currencies
  if (!isSupportedCurrency(fromCurrency) || !isSupportedCurrency(toCurrency)) {
    throw new Error(`Unsupported currency conversion from ${fromCurrency} to ${toCurrency}`);
  }

  // PKR to USD
  if (fromCurrency === 'PKR' && toCurrency === 'USD') {
    const usdAmount = pkrToUsd(amount);
    return {
      amount: usdAmount,
      rate: USD_TO_PKR_RATE,
      fromCurrency,
      toCurrency,
    };
  }

  // USD to PKR
  if (fromCurrency === 'USD' && toCurrency === 'PKR') {
    const pkrAmount = usdToPkr(amount);
    return {
      amount: pkrAmount,
      rate: USD_TO_PKR_RATE,
      fromCurrency,
      toCurrency,
    };
  }

  throw new Error(`Currency conversion from ${fromCurrency} to ${toCurrency} not supported`);
}

/**
 * Calculate order total in a specific currency
 * Uses snapshotted rates from the order, not live rates
 * @param {object} order - Order document with snapshotted currency and exchangeRate
 * @param {string} targetCurrency - Target currency (PKR or USD)
 * @returns {object} - Conversion result with total amount and rate used
 */
function calculateOrderTotalInCurrency(order, targetCurrency) {
  const orderCurrency = order.currency;
  const orderExchangeRate = order.exchangeRate;
  const subtotal = order.subtotal || 0;
  const shipping = order.shipping || 0;
  const tax = order.tax || 0;
  const grandTotal = order.grandTotal || 0;

  // If target currency matches order currency, return snapshotted total
  if (targetCurrency === orderCurrency) {
    return {
      amount: Math.round(grandTotal * 100) / 100,
      rate: orderExchangeRate,
      fromCurrency: orderCurrency,
      toCurrency: targetCurrency,
      snapshotted: true,
    };
  }

  // Convert from order currency to target currency using snapshotted rate
  // If order is in PKR and target is USD: divide by saved rate
  // If order is in USD and target is PKR: multiply by saved rate
  let convertedTotal;

  if (orderCurrency === 'PKR' && targetCurrency === 'USD') {
    convertedTotal = grandTotal / orderExchangeRate;
  } else if (orderCurrency === 'USD' && targetCurrency === 'PKR') {
    convertedTotal = grandTotal * orderExchangeRate;
  } else {
    throw new Error(`Cannot convert from ${orderCurrency} to ${targetCurrency}`);
  }

  return {
    amount: Math.round(convertedTotal * 100) / 100,
    rate: orderExchangeRate, // Use snapshotted rate, NOT live rate
    fromCurrency: orderCurrency,
    toCurrency: targetCurrency,
    snapshotted: true,
  };
}

/**
 * Validate coupon code (basic implementation)
 * @param {string} couponCode - Coupon code to validate
 * @param {object} cart - Cart object with items and totals
 * @returns {object} - Validation result
 */
function validateCoupon(couponCode, cart) {
  if (!couponCode) {
    return {
      valid: false,
      message: 'No coupon code provided',
      discount: 0,
    };
  }

  // Basic coupon validation - in production, this would check a Coupon model/database
  const couponPatterns = {
    'WELCOME10': { type: 'percentage', value: 10, minOrder: 0 },
    'SAVE20': { type: 'percentage', value: 20, minOrder: 500 },
    'FREESHIP': { type: 'freeShipping', value: 0, minOrder: 0 },
  };

  const coupon = couponPatterns[couponCode.toUpperCase()];

  if (!coupon) {
    return {
      valid: false,
      message: 'Invalid coupon code',
      discount: 0,
    };
  }

  // Check minimum order value
  if (cart.totalPrice < coupon.minOrder) {
    return {
      valid: false,
      message: `Minimum order value of $${coupon.minOrder} required for coupon ${couponCode}`,
      discount: 0,
    };
  }

  // Calculate discount based on coupon type
  let discount = 0;

  if (coupon.type === 'percentage') {
    discount = Math.round((cart.totalPrice * coupon.value) / 100 * 100) / 100;
  } else if (coupon.type === 'freeShipping') {
    discount = cart.shipping || 0; // Shipping is free
  }

  return {
    valid: true,
    message: 'Coupon applied successfully',
    discount,
    couponCode,
    couponType: coupon.type,
  };
}

/**
 * Calculate shipping cost based on order total and currency
 * @param {number} orderTotal - Order subtotal
 * @param {string} currency - Order currency
 * @returns {object} - Shipping cost details
 */
function calculateShipping(orderTotal, currency = DEFAULT_CURRENCY) {
  // Free shipping thresholds
  const freeShippingThresholdPKR = 2000; // 2000 PKR
  const freeShippingThresholdUSD = 10; // 10 USD (approx 2800 PKR)

  let shippingCost = 0;
  let shippingMessage = 'Free shipping';

  if (currency === 'PKR') {
    if (orderTotal < freeShippingThresholdPKR) {
      shippingCost = 150; // 150 PKR flat rate
      shippingMessage = 'Standard shipping - 150 PKR';
    }
  } else if (currency === 'USD') {
    if (orderTotal < freeShippingThresholdUSD) {
      shippingCost = 1; // 1 USD flat rate
      shippingMessage = 'Standard shipping - 1 USD';
    }
  }

  return {
    currency,
    shippingCost,
    shippingMethod: shippingMessage,
    isFreeShipping: shippingCost === 0,
  };
}

/**
 * Calculate tax based on order total and currency
 * @param {number} orderTotal - Order subtotal
 * @param {string} currency - Order currency
 * @returns {object} - Tax calculation details
 */
function calculateTax(orderTotal, currency = DEFAULT_CURRENCY) {
  // Tax rates (example: 15% in PKR, adjusted for USD)
  const taxRatePKR = 0.15; // 15%
  const taxRateUSD = 0.10; // 10% in USD (equivalent in PKR)

  let taxAmount = 0;
  let taxMessage = 'Tax included';

  if (currency === 'PKR') {
    taxAmount = Math.round((orderTotal * taxRatePKR) * 100) / 100;
    taxMessage = `15% tax - ${taxAmount} PKR`;
  } else if (currency === 'USD') {
    taxAmount = Math.round((orderTotal * taxRateUSD) * 100) / 100;
    taxMessage = `10% tax - ${taxAmount} USD`;
  }

  return {
    currency,
    taxAmount,
    taxRate: currency === 'PKR' ? taxRatePKR : taxRateUSD,
    taxMessage: taxMessage,
  };
}

/**
 * Format price for display in specified currency
 * Uses snapshotted rates for order items, live rates only for display
 * @param {number} price - Price amount
 * @param {string} currency - Currency code
 * @param {number} [exchangeRate] - Optional snapshotted exchange rate
 * @returns {object} - Formatted price
 */
function formatPrice(price, currency, exchangeRate) {
  const rate = exchangeRate || USD_TO_PKR_RATE;

  if (currency === 'PKR') {
    return {
      amount: Math.round(price * 100) / 100,
      currency: 'PKR',
      formatted: `${Math.round(price * 100) / 100} PKR`,
    };
  } else if (currency === 'USD') {
    const usd = pkrToUsd(price);
    return {
      amount: usd,
      currency: 'USD',
      formatted: `${usd} USD`,
    };
  }

  return {
    amount: price,
    currency,
    formatted: `${price} ${currency}`,
  };
}

module.exports = {
  isSupportedCurrency,
  getExchangeRate,
  getDefaultCurrency,
  getSupportedCurrencies,
  convertCurrency,
  calculateOrderTotalInCurrency,
  validateCoupon,
  calculateShipping,
  calculateTax,
  formatPrice,
  USD_TO_PKR_RATE,
  DEFAULT_CURRENCY,
  SUPPORTED_CURRENCIES,
  EXCHANGE_RATE_MODE,
};

/*
// Example usage:
// const { convertCurrency, formatPrice, calculateOrderTotalInCurrency } = require('./currencyService');

// Convert 500 PKR to USD
// const result = convertCurrency(500, 'PKR', 'USD');
// console.log(result); // { amount: 1.79, rate: 280, fromCurrency: 'PKR', toCurrency: 'USD' }

// Format price for display
// const formatted = formatPrice(500, 'PKR');
// console.log(formatted); // { amount: 500, currency: 'PKR', formatted: '500 PKR' }

// Calculate order total in different currency
// const orderTotal = calculateOrderTotalInCurrency(order, 'USD');
// console.log(orderTotal); // { amount: 28.57, rate: 280, fromCurrency: 'PKR', toCurrency: 'USD', snapshotted: true }
*/