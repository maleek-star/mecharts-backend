const mongoose = require('mongoose');

const SiteTextSchema = new mongoose.Schema({
  heroTitle: { type: String, default: 'Transform Your Vehicle With Our Premium Services' },
  heroText: { type: String, default: '' },
  faqPageTitle: { type: String, default: 'Frequently Asked Questions' },
  mediaPageTitle: { type: String, default: 'Our Gallery' },
  footerLocation: { type: String, default: '' },
  footerOpenDays: { type: String, default: '' },
  footerWorkingHours: { type: String, default: '' },
  instagramProfileUrl: { type: String, default: '' },
  defaultShippingFee: { type: Number, default: 0, min: 0 }
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (doc, ret) => { delete ret._id; }
  }
});

SiteTextSchema.statics.getSingleton = async function getSingleton() {
  let doc = await this.findOne();
  if (!doc) {
    doc = await this.create({});
  }
  return doc;
};

module.exports = mongoose.model('SiteText', SiteTextSchema);