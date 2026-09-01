const mongoose = require('mongoose');

const CatalogSchema = new mongoose.Schema({
  category: { type: String, required: true, enum: ['service', 'product'] },
  title: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  costPrice: { type: Number, default: 0, min: 0 },
  preview: { type: String, trim: true },
  fullContent: { type: String, trim: true },
  image: { type: String, trim: true }
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (doc, ret) => { delete ret._id; }
  }
});

module.exports = mongoose.model('Catalog', CatalogSchema);