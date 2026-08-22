const express = require('express');
const axios = require('axios');
const moment = require('moment');
const { body, validationResult } = require('express-validator');
const Order = require('../models/Order');
const { paymentLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

function getDarajaBaseUrl() {
  return process.env.DARAJA_ENV === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';
}

async function getAccessToken() {
  const url = `${getDarajaBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`;
  const auth = 'Basic ' + Buffer.from(
    `${process.env.DARAJA_CONSUMER_KEY}:${process.env.DARAJA_CONSUMER_SECRET}`
  ).toString('base64');

  const response = await axios.get(url, { headers: { Authorization: auth } });
  return response.data.access_token;
}

router.post(
  '/stkpush',
  paymentLimiter,
  [
    body('phoneNumber').matches(/^(07\d{8}|01\d{8}|\+2547\d{8}|\+2541\d{8})$/),
    body('amount').isFloat({ gt: 0 }),
    body('orderId').isMongoId()
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Invalid payment request' });
    }

    const { phoneNumber, amount, orderId } = req.body;
    const normalizedPhone = phoneNumber.startsWith('0')
      ? `254${phoneNumber.slice(1)}`
      : phoneNumber.replace('+', '');

    try {
      const order = await Order.findById(orderId);
      if (!order) {
        return res.status(404).json({ success: false, error: 'Order not found' });
      }

      const accessToken = await getAccessToken();
      const auth = 'Bearer ' + accessToken;
      const timestamp = moment().format('YYYYMMDDHHmmss');
      const password = Buffer.from(
        `${process.env.DARAJA_SHORTCODE}${process.env.DARAJA_PASSKEY}${timestamp}`
      ).toString('base64');

      const response = await axios.post(
        `${getDarajaBaseUrl()}/mpesa/stkpush/v1/processrequest`,
        {
          BusinessShortCode: process.env.DARAJA_SHORTCODE,
          Password: password,
          Timestamp: timestamp,
          TransactionType: 'CustomerPayBillOnline',
          Amount: Math.round(amount),
          PartyA: normalizedPhone,
          PartyB: process.env.DARAJA_SHORTCODE,
          PhoneNumber: normalizedPhone,
          CallBackURL: process.env.DARAJA_CALLBACK_URL,
          AccountReference: 'mechanicsarts',
          TransactionDesc: `Order Payment ${orderId}`
        },
        { headers: { Authorization: auth } }
      );

      if (response.data.ResponseCode === '0') {
        order.checkoutRequestID = response.data.CheckoutRequestID;
        await order.save();
      }

      res.json({ success: true, message: 'STK push sent', data: response.data });
    } catch (error) {
      const message = error.response?.data?.errorMessage || 'Failed to initiate payment';
      res.status(502).json({ success: false, error: message });
    }
  }
);

router.post('/callback', async (req, res) => {
  try {
    const stkCallback = req.body?.Body?.stkCallback;
    if (!stkCallback) {
      return res.status(400).json({ success: false, error: 'Malformed callback payload' });
    }

    const { CheckoutRequestID, ResultCode, CallbackMetadata } = stkCallback;
    const order = await Order.findOne({ checkoutRequestID: CheckoutRequestID });

    if (!order) {
      return res.status(200).json({ success: true });
    }

    if (ResultCode === 0) {
      order.paymentStatus = 'Paid';
      const receiptItem = CallbackMetadata?.Item?.find((item) => item.Name === 'MpesaReceiptNumber');
      order.mpesaReceiptNumber = receiptItem?.Value;
    } else {
      order.paymentStatus = 'Failed';
    }

    await order.save();
    res.status(200).json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to process callback' });
  }
});

module.exports = router;