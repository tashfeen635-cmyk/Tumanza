import { connectDB } from './db';
import { SignatureProduct } from '@/models';

export const SIGNATURE_PRODUCT_ID = '000000000000000000000001';

export const DEFAULT_SIGNATURE_CONFIG = {
  enabled: true,
  published: true,
  sectionHeading: 'OUR SIGNATURE PRODUCT',
  mainHeading: 'Tumanza Shilajit',
  tagline: 'Pure Power from Gilgit-Baltistan',
  description:
    'Pure Himalayan resin harvested from the majestic peaks of Gilgit-Baltistan. Rich in 84+ fulvic trace minerals and bioactive compounds for unmatched cellular energy, stamina, and holistic vitality.',
  badge: 'PREMIUM QUALITY',
  price: 59.0,
  oldPrice: 79.0,
  stock: 'In Stock',
  category: 'Signature Product',
  urduName: 'خالص سلاجیت',
  images: ['/images/shilajit.png'],
  highlights: [
    { title: '84+ Minerals', subtitle: 'Fulvic & Humic Acid' },
    { title: 'Stamina & Energy', subtitle: 'Natural Cellular Vitality' },
    { title: 'Gilgit Harvest', subtitle: 'Authentic High-Altitude' },
    { title: 'Lab Tested Purity', subtitle: '100% Certified Safe' },
  ],
  showRatings: true,
  orderButtonText: 'Order Now',
  shippingText: 'Free Nationwide Shipping',
  paymentText: 'Secure Payment COD Available',
  returnText: '100% Authentic Guaranteed',
};

export async function getSignatureConfig() {
  await connectDB();

  let config = await SignatureProduct.findById(SIGNATURE_PRODUCT_ID).lean();
  if (config) return config;

  const existing = await SignatureProduct.findOne().sort({ updatedAt: -1 }).lean();
  const { _id, ...fields } = (existing || DEFAULT_SIGNATURE_CONFIG) as Record<string, any>;

  try {
    await SignatureProduct.updateOne(
      { _id: SIGNATURE_PRODUCT_ID },
      { $setOnInsert: fields },
      { upsert: true }
    );
  } catch (err: any) {
    if (err?.code !== 11000) throw err;
  }

  await SignatureProduct.deleteMany({ _id: { $ne: SIGNATURE_PRODUCT_ID } });
  config = await SignatureProduct.findById(SIGNATURE_PRODUCT_ID).lean();
  return config;
}

export async function getSignaturePayload() {
  const config = await getSignatureConfig();
  if (!config) return null;

  const mainImg = config.images?.[0] || '/images/shilajit.png';

  const product = {
    _id: config._id.toString(),
    name: config.mainHeading,
    urduName: config.urduName,
    category: config.category,
    price: config.price,
    oldPrice: config.oldPrice,
    stock: config.stock,
    image: mainImg,
    images: config.images,
    badge: config.badge,
    description: config.description,
    section: 'signature',
    rating: 5,
    reviewAvg: 5,
    reviewCount: 42,
  };

  return {
    ...config,
    _id: config._id.toString(),
    product,
  };
}
