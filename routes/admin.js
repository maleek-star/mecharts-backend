const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const Admin = require('../models/Admin');
const Order = require('../models/Order');
const Booking = require('../models/Booking');
const adminAuth = require('../middleware/adminAuth');
const { loginLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

function signToken(admin) {
  return jwt.sign(
    { sub: admin._id.toString(), email: admin.email, role: 'admin' },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
}

router.post(
  '/login',
  loginLimiter,
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isString().isLength({ min: 6 })
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid credentials format' });
    }

    const { email, password } = req.body;

    try {
      const admin = await Admin.findOne({ email });
      if (!admin) {
        return res.status(401).json({ success: false, error: 'Invalid email or password' });
      }

      const matches = await admin.comparePassword(password);
      if (!matches) {
        return res.status(401).json({ success: false, error: 'Invalid email or password' });
      }

      const token = signToken(admin);
      res.json({ success: true, token, email: admin.email });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Login failed' });
    }
  }
);

router.post(
  '/change-password',
  adminAuth,
  [
    body('currentPassword').isString().isLength({ min: 6 }),
    body('newPassword').isString().isLength({ min: 8 })
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters' });
    }

    const { currentPassword, newPassword } = req.body;

    try {
      const admin = await Admin.findById(req.admin.sub);
      if (!admin) {
        return res.status(404).json({ success: false, error: 'Admin not found' });
      }

      const matches = await admin.comparePassword(currentPassword);
      if (!matches) {
        return res.status(401).json({ success: false, error: 'Current password is incorrect' });
      }

      admin.passwordHash = await Admin.hashPassword(newPassword);
      await admin.save();

      res.json({ success: true, message: 'Password updated successfully' });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to update password' });
    }
  }
);

router.get('/orders', adminAuth, async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch orders' });
  }
});

router.patch(
  '/orders/:id/status',
  adminAuth,
  [body('status').isIn(['Pending', 'Paid', 'Failed', 'Cancelled'])],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid status value' });
    }

    try {
      const order = await Order.findByIdAndUpdate(
        req.params.id,
        { paymentStatus: req.body.status },
        { new: true }
      );
      if (!order) {
        return res.status(404).json({ success: false, error: 'Order not found' });
      }
      res.json({ success: true, order });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to update order' });
    }
  }
);

router.get('/bookings', adminAuth, async (req, res) => {
  try {
    const bookings = await Booking.find().sort({ createdAt: -1 });
    res.json({ success: true, bookings });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch bookings' });
  }
});

router.patch(
  '/bookings/:id/status',
  adminAuth,
  [body('status').isIn(['Pending', 'Confirmed', 'Completed', 'Cancelled'])],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid status value' });
    }

    try {
      const booking = await Booking.findByIdAndUpdate(
        req.params.id,
        { status: req.body.status },
        { new: true }
      );
      if (!booking) {
        return res.status(404).json({ success: false, error: 'Booking not found' });
      }
      res.json({ success: true, booking });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to update booking' });
    }
  }
);

module.exports = router;