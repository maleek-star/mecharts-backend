const mongoose = require('mongoose');

const HomeFeatureSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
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

module.exports = mongoose.model('HomeFeature', HomeFeatureSchema);