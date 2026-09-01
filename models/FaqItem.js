const mongoose = require('mongoose');

const FaqItemSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true },
  answer: { type: String, required: true, trim: true }
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (doc, ret) => { delete ret._id; }
  }
});

module.exports = mongoose.model('FaqItem', FaqItemSchema);