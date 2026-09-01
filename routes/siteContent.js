const express = require('express');
const Catalog = require('../models/Catalog');
const HomeFeature = require('../models/HomeFeature');
const FaqItem = require('../models/FaqItem');
const MediaGallery = require('../models/MediaGallery');
const TransportFee = require('../models/TransportFee');
const SiteText = require('../models/SiteText');
const { contentLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

router.get('/', contentLimiter, async (req, res) => {
  try {
    const [catalog, homeFeatures, faqItems, mediaGalleries, transportFees, siteText] = await Promise.all([
      Catalog.find().select('-costPrice').sort({ createdAt: 1 }),
      HomeFeature.find().sort({ createdAt: 1 }),
      FaqItem.find().sort({ createdAt: 1 }),
      MediaGallery.find().sort({ createdAt: 1 }),
      TransportFee.find().sort({ createdAt: 1 }),
      SiteText.getSingleton()
    ]);

    res.json({ catalog, homeFeatures, faqItems, mediaGalleries, siteText, transportFees });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch site content' });
  }
});

module.exports = router;