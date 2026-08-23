const mongoose = require('mongoose');

const OrderItemSchema = new mongoose.Schema({
  productId: { type: String, required: true },
  title: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true, min: 0 },
  costPrice: { type: Number, default: 0, min: 0 }
}, { _id: false });

const OrderSchema = new mongoose.Schema({
  referenceCode: { type: String, required: true, unique: true },
  customerEmail: { type: String, trim: true, lowercase: true },
  items: { type: [OrderItemSchema], required: true },
  subtotalAmount: { type: Number, required: true, min: 0 },
  shippingFee: { type: Number, default: 0, min: 0 },
  deliveryLocation: { type: String, trim: true },
  totalAmount: { type: Number, required: true, min: 0 },
  phoneNumber: { type: String, required: true, trim: true },
  mpesaReceiptNumber: { type: String },
  checkoutRequestID: { type: String },
  paymentStatus: {
    type: String,
    enum: ['Pending', 'Paid', 'Failed', 'Cancelled'],
    default: 'Pending'
  }
}, { timestamps: true });

module.exports = mongoose.model('Order', OrderSchema);