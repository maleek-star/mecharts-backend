const express = require('express');
const { body, validationResult } = require('express-validator');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Catalog = require('../models/Catalog');
const TransportFee = require('../models/TransportFee');
const SiteText = require('../models/SiteText');
const { apiLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

function generateReferenceCode() {
  const timePart = Date.now().toString(36).toUpperCase();
  const randomPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `MA-${timePart}-${randomPart}`;
}

router.post(
  '/',
  apiLimiter,
  [
    body('email').optional({ checkFalsy: true }).isEmail().normalizeEmail(),
    body('items').isArray({ min: 1 }),
    body('items.*.productId').exists(),
    body('items.*.quantity').isInt({ min: 1 }),
    body('shippingFee').optional().isFloat({ min: 0 }),
    body('deliveryLocation').optional({ checkFalsy: true }).isString().trim(),
    body('phoneNumber').matches(/^(07\d{8}|01\d{8}|\+2547\d{8}|\+2541\d{8})$/)
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid order data', details: errors.array() });
    }

    const { email, items, phoneNumber, deliveryLocation } = req.body;

    try {
      const validIds = items
        .map((item) => item.productId)
        .filter((id) => mongoose.Types.ObjectId.isValid(id));

      const catalogItems = await Catalog.find({ _id: { $in: validIds } });
      const catalogById = new Map(catalogItems.map((c) => [c._id.toString(), c]));

      const normalizedItems = [];
      for (const item of items) {
        const catalogItem = catalogById.get(String(item.productId));
        if (!catalogItem) {
          return res.status(400).json({ success: false, error: `Item ${item.productId} is no longer available` });
        }
        normalizedItems.push({
          productId: String(item.productId),
          title: catalogItem.title,
          quantity: item.quantity,
          price: catalogItem.price,
          costPrice: catalogItem.costPrice || 0
        });
      }

      const subtotalAmount = normalizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

      const [transportFees, siteText] = await Promise.all([
        TransportFee.find(),
        SiteText.getSingleton()
      ]);
      const maxKnownFee = Math.max(
        0,
        siteText.defaultShippingFee || 0,
        ...transportFees.map((f) => f.fee)
      );
      const requestedFee = Number(req.body.shippingFee) || 0;
      const shippingFee = maxKnownFee > 0 ? Math.min(requestedFee, maxKnownFee) : requestedFee;

      const totalAmount = subtotalAmount + shippingFee;

      const order = new Order({
        referenceCode: generateReferenceCode(),
        customerEmail: email,
        items: normalizedItems,
        subtotalAmount,
        shippingFee,
        deliveryLocation,
        totalAmount,
        phoneNumber,
        paymentStatus: 'Pending'
      });

      await order.save();
      res.json({
        success: true,
        orderId: order._id,
        referenceCode: order.referenceCode,
        totalAmount: order.totalAmount
      });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to create order' });
    }
  }
);

router.get('/:id', apiLimiter, async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ success: false, error: 'Invalid order id' });
  }

  try {
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }
    res.json({ success: true, order });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch order' });
  }
});

module.exports = router;