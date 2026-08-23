const rateLimit = require('express-rate-limit');

// Helper to get real IP behind proxy
const getKey = (req) => {
  return req.ip || req.connection.remoteAddress;
};

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getKey, // Use our safe IP getter
  message: { success: false, error: 'Too many login attempts. Please try again later.' }
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getKey,
  message: { success: false, error: 'Too many requests. Please try again later.' }
});

const paymentLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getKey,
  message: { success: false, error: 'Too many payment attempts. Please try again later.' }
});

module.exports = { loginLimiter, apiLimiter, paymentLimiter };