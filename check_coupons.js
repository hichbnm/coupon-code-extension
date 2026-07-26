const mongoose = require('mongoose');

// Connect to MongoDB
mongoose.connect('mongodb://localhost:27017/couponextension', {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

const couponSchema = new mongoose.Schema({
  couponTitle: String,
  couponText: String,
  couponDiscountType: Number,
  couponDiscount: Number
}, {
  timestamps: { createdAt: false, updatedAt: 'timestamp' }
});

const webSchema = new mongoose.Schema({
  url: { type: String, unique: true },
  couponList: [couponSchema]
}, {
  timestamps: { createdAt: false, updatedAt: 'timestamp' }
});

const WebsiteModel = mongoose.model('websiteCollection', webSchema);

async function checkCoupons() {
  try {
    // Check if eBay website exists
    const ebaySite = await WebsiteModel.findOne({ url: 'ebay.com' });
    console.log('eBay website record:', ebaySite);

    // Check all websites with coupons
    const allSites = await WebsiteModel.find({ 'couponList.0': { $exists: true } });
    console.log('All websites with coupons:', allSites);

    // Check all websites
    const allWebsites = await WebsiteModel.find({});
    console.log('All websites:', allWebsites.map(site => ({ url: site.url, couponCount: site.couponList?.length || 0 })));

  } catch (error) {
    console.error('Error:', error);
  } finally {
    mongoose.connection.close();
  }
}

checkCoupons();
