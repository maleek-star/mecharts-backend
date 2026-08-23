const express = require('express');
const { body, validationResult } = require('express-validator');
const mongoose = require('mongoose');
const Order = require('../models/Order');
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
    body('items.*.title').isString().trim().notEmpty(),
    body('items.*.quantity').isInt({ min: 1 }),
    body('items.*.price').isFloat({ min: 0 }),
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
    const shippingFee = Number(req.body.shippingFee) || 0;

    try {
      const normalizedItems = items.map((item) => ({
        productId: String(item.productId),
        title: item.title,
        quantity: item.quantity,
        price: item.price,
        costPrice: item.costPrice || 0
      }));

      const subtotalAmount = normalizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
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