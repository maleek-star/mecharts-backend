const mongoose = require('mongoose');

const SlideSchema = new mongoose.Schema({
  url: { type: String, required: true, trim: true },
  title: { type: String, trim: true, default: '' }
}, { _id: false });

const MediaGallerySchema = new mongoose.Schema({
  sectionTitle: { type: String, required: true, trim: true },
  slides: { type: [SlideSchema], default: [] }
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (doc, ret) => { delete ret._id; }
  }
});

module.exports = mongoose.model('MediaGallery', MediaGallerySchema);