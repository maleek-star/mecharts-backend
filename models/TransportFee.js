const mongoose = require('mongoose');

const TransportFeeSchema = new mongoose.Schema({
  location: { type: String, required: true, trim: true },
  fee: { type: Number, required: true, min: 0 }
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (doc, ret) => { delete ret._id; }
  }
});

module.exports = mongoose.model('TransportFee', TransportFeeSchema);