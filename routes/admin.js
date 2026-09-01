const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { body, validationResult } = require('express-validator');
const Admin = require('../models/Admin');
const Order = require('../models/Order');
const Booking = require('../models/Booking');
const Catalog = require('../models/Catalog');
const HomeFeature = require('../models/HomeFeature');
const FaqItem = require('../models/FaqItem');
const MediaGallery = require('../models/MediaGallery');
const TransportFee = require('../models/TransportFee');
const SiteText = require('../models/SiteText');
const adminAuth = require('../middleware/adminAuth');
const { loginLimiter, apiLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

function signToken(admin) {
  return jwt.sign(
    { sub: admin._id.toString(), email: admin.email, role: 'admin' },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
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
  apiLimiter,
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

router.get('/orders', apiLimiter, adminAuth, async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch orders' });
  }
});

router.patch(
  '/orders/:id/status',
  apiLimiter,
  adminAuth,
  [body('status').isIn(['Pending', 'Paid', 'Failed', 'Cancelled'])],
  async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid order id' });
    }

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

router.get('/bookings', apiLimiter, adminAuth, async (req, res) => {
  try {
    const bookings = await Booking.find().sort({ createdAt: -1 });
    res.json({ success: true, bookings });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch bookings' });
  }
});

router.patch(
  '/bookings/:id/status',
  apiLimiter,
  adminAuth,
  [body('status').isIn(['Pending', 'Confirmed', 'Completed', 'Cancelled'])],
  async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid booking id' });
    }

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

router.post(
  '/catalog',
  apiLimiter,
  adminAuth,
  [
    body('category').isIn(['service', 'product']),
    body('title').isString().trim().notEmpty(),
    body('price').isFloat({ min: 0 }),
    body('costPrice').optional().isFloat({ min: 0 }),
    body('preview').optional().isString(),
    body('fullContent').optional().isString(),
    body('image').optional().isString()
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid catalog data', details: errors.array() });
    }

    try {
      const item = await Catalog.create({
        category: req.body.category,
        title: req.body.title,
        price: req.body.price,
        costPrice: req.body.costPrice || 0,
        preview: req.body.preview,
        fullContent: req.body.fullContent,
        image: req.body.image
      });
      res.json(item);
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to create catalog item' });
    }
  }
);

router.patch(
  '/catalog/:id',
  apiLimiter,
  adminAuth,
  [
    body('category').optional().isIn(['service', 'product']),
    body('title').optional().isString().trim().notEmpty(),
    body('price').optional().isFloat({ min: 0 }),
    body('costPrice').optional().isFloat({ min: 0 }),
    body('preview').optional().isString(),
    body('fullContent').optional().isString(),
    body('image').optional().isString()
  ],
  async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid catalog item id' });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid catalog data', details: errors.array() });
    }

    const updates = {};
    ['category', 'title', 'price', 'costPrice', 'preview', 'fullContent', 'image'].forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    try {
      const item = await Catalog.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
      if (!item) {
        return res.status(404).json({ success: false, error: 'Catalog item not found' });
      }
      res.json(item);
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to update catalog item' });
    }
  }
);

router.delete('/catalog/:id', apiLimiter, adminAuth, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, error: 'Invalid catalog item id' });
  }

  try {
    const item = await Catalog.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Catalog item not found' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete catalog item' });
  }
});

router.post(
  '/home-features',
  apiLimiter,
  adminAuth,
  [
    body('title').isString().trim().notEmpty(),
    body('preview').optional().isString(),
    body('fullContent').optional().isString(),
    body('image').optional().isString()
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid home feature data', details: errors.array() });
    }

    try {
      const item = await HomeFeature.create({
        title: req.body.title,
        preview: req.body.preview,
        fullContent: req.body.fullContent,
        image: req.body.image
      });
      res.json(item);
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to create home feature' });
    }
  }
);

router.patch(
  '/home-features/:id',
  apiLimiter,
  adminAuth,
  [
    body('title').optional().isString().trim().notEmpty(),
    body('preview').optional().isString(),
    body('fullContent').optional().isString(),
    body('image').optional().isString()
  ],
  async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid home feature id' });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid home feature data', details: errors.array() });
    }

    const updates = {};
    ['title', 'preview', 'fullContent', 'image'].forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    try {
      const item = await HomeFeature.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
      if (!item) {
        return res.status(404).json({ success: false, error: 'Home feature not found' });
      }
      res.json(item);
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to update home feature' });
    }
  }
);

router.delete('/home-features/:id', apiLimiter, adminAuth, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, error: 'Invalid home feature id' });
  }

  try {
    const item = await HomeFeature.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Home feature not found' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete home feature' });
  }
});

router.post(
  '/faq',
  apiLimiter,
  adminAuth,
  [
    body('question').isString().trim().notEmpty(),
    body('answer').isString().trim().notEmpty()
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid FAQ data', details: errors.array() });
    }

    try {
      const item = await FaqItem.create({
        question: req.body.question,
        answer: req.body.answer
      });
      res.json(item);
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to create FAQ item' });
    }
  }
);

router.patch(
  '/faq/:id',
  apiLimiter,
  adminAuth,
  [
    body('question').optional().isString().trim().notEmpty(),
    body('answer').optional().isString().trim().notEmpty()
  ],
  async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid FAQ item id' });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid FAQ data', details: errors.array() });
    }

    const updates = {};
    ['question', 'answer'].forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    try {
      const item = await FaqItem.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
      if (!item) {
        return res.status(404).json({ success: false, error: 'FAQ item not found' });
      }
      res.json(item);
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to update FAQ item' });
    }
  }
);

router.delete('/faq/:id', apiLimiter, adminAuth, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, error: 'Invalid FAQ item id' });
  }

  try {
    const item = await FaqItem.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'FAQ item not found' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete FAQ item' });
  }
});

router.post(
  '/media-galleries',
  apiLimiter,
  adminAuth,
  [
    body('sectionTitle').isString().trim().notEmpty(),
    body('slides').optional().isArray(),
    body('slides.*.url').optional().isString().trim().notEmpty(),
    body('slides.*.title').optional().isString()
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid media gallery data', details: errors.array() });
    }

    try {
      const item = await MediaGallery.create({
        sectionTitle: req.body.sectionTitle,
        slides: req.body.slides || []
      });
      res.json(item);
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to create media gallery' });
    }
  }
);

router.patch(
  '/media-galleries/:id',
  apiLimiter,
  adminAuth,
  [
    body('sectionTitle').optional().isString().trim().notEmpty(),
    body('slides').optional().isArray(),
    body('slides.*.url').optional().isString().trim().notEmpty(),
    body('slides.*.title').optional().isString()
  ],
  async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid media gallery id' });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid media gallery data', details: errors.array() });
    }

    const updates = {};
    ['sectionTitle', 'slides'].forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    try {
      const item = await MediaGallery.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
      if (!item) {
        return res.status(404).json({ success: false, error: 'Media gallery not found' });
      }
      res.json(item);
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to update media gallery' });
    }
  }
);

router.delete('/media-galleries/:id', apiLimiter, adminAuth, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, error: 'Invalid media gallery id' });
  }

  try {
    const item = await MediaGallery.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Media gallery not found' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete media gallery' });
  }
});

router.post(
  '/transport-fees',
  apiLimiter,
  adminAuth,
  [
    body('location').isString().trim().notEmpty(),
    body('fee').isFloat({ min: 0 })
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid transport fee data', details: errors.array() });
    }

    try {
      const item = await TransportFee.create({
        location: req.body.location,
        fee: req.body.fee
      });
      res.json(item);
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to create transport fee' });
    }
  }
);

router.patch(
  '/transport-fees/:id',
  apiLimiter,
  adminAuth,
  [
    body('location').optional().isString().trim().notEmpty(),
    body('fee').optional().isFloat({ min: 0 })
  ],
  async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid transport fee id' });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid transport fee data', details: errors.array() });
    }

    const updates = {};
    ['location', 'fee'].forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    try {
      const item = await TransportFee.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
      if (!item) {
        return res.status(404).json({ success: false, error: 'Transport fee not found' });
      }
      res.json(item);
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to update transport fee' });
    }
  }
);

router.delete('/transport-fees/:id', apiLimiter, adminAuth, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, error: 'Invalid transport fee id' });
  }

  try {
    const item = await TransportFee.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Transport fee not found' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete transport fee' });
  }
});

router.patch(
  '/site-text',
  apiLimiter,
  adminAuth,
  [
    body('heroTitle').optional().isString(),
    body('heroText').optional().isString(),
    body('faqPageTitle').optional().isString(),
    body('mediaPageTitle').optional().isString(),
    body('footerLocation').optional().isString(),
    body('footerOpenDays').optional().isString(),
    body('footerWorkingHours').optional().isString(),
    body('instagramProfileUrl').optional().isString(),
    body('defaultShippingFee').optional().isFloat({ min: 0 })
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid site text data', details: errors.array() });
    }

    const updates = {};
    [
      'heroTitle', 'heroText', 'faqPageTitle', 'mediaPageTitle',
      'footerLocation', 'footerOpenDays', 'footerWorkingHours',
      'instagramProfileUrl', 'defaultShippingFee'
    ].forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    try {
      const siteText = await SiteText.getSingleton();
      Object.assign(siteText, updates);
      await siteText.save();
      res.json(siteText);
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to update site text' });
    }
  }
);

module.exports = router;