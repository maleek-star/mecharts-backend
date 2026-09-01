const express = require('express');
const { body, validationResult } = require('express-validator');
const Booking = require('../models/Booking');
const Catalog = require('../models/Catalog');
const { apiLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

router.post(
  '/',
  apiLimiter,
  [
    body('serviceId').exists(),
    body('serviceTitle').isString().trim().notEmpty(),
    body('servicePrice').isFloat({ min: 0 }),
    body('date').isString().notEmpty(),
    body('time').isString().notEmpty(),
    body('firstName').isString().trim().notEmpty(),
    body('lastName').isString().trim().notEmpty(),
    body('email').isEmail().normalizeEmail(),
    body('numberPlate').isString().trim().notEmpty(),
    body('phoneNumber').matches(/^(07\d{8}|01\d{8}|\+2547\d{8}|\+2541\d{8})$/)
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid booking data', details: errors.array() });
    }

    const bookingDate = new Date(`${req.body.date}T00:00:00`);
    if (bookingDate.getDay() === 0) {
      return res.status(400).json({ success: false, error: 'Bookings are not available on Sundays' });
    }

    try {
      const catalogItem = await Catalog.findById(req.body.serviceId).catch(() => null);
      const serviceCostPrice = catalogItem ? catalogItem.costPrice : 0;

      const booking = new Booking({
        serviceId: String(req.body.serviceId),
        serviceTitle: req.body.serviceTitle,
        servicePrice: req.body.servicePrice,
        serviceCostPrice,
        carBrand: req.body.carBrand,
        carType: req.body.carType,
        date: req.body.date,
        time: req.body.time,
        firstName: req.body.firstName,
        lastName: req.body.lastName,
        email: req.body.email,
        numberPlate: req.body.numberPlate,
        phoneNumber: req.body.phoneNumber,
        referralCode: req.body.referralCode
      });

      await booking.save();
      res.json({ success: true, bookingId: booking._id });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to create booking' });
    }
  }
);

module.exports = router;