const mongoose = require('mongoose');

const BookingSchema = new mongoose.Schema({
  serviceId: { type: String, required: true },
  serviceTitle: { type: String, required: true },
  servicePrice: { type: Number, required: true, min: 0 },
  serviceCostPrice: { type: Number, default: 0, min: 0 },
  carBrand: { type: String, trim: true },
  carType: { type: String, trim: true },
  date: { type: String, required: true },
  time: { type: String, required: true },
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  numberPlate: { type: String, required: true, trim: true },
  phoneNumber: { type: String, required: true, trim: true },
  referralCode: { type: String, trim: true },
  status: {
    type: String,
    enum: ['Pending', 'Confirmed', 'Completed', 'Cancelled'],
    default: 'Pending'
  }
}, { timestamps: true });

module.exports = mongoose.model('Booking', BookingSchema);