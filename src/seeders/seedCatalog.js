// Catalog seeder for Electrova backend
// Seeds MongoDB from the real Electrova frontend catalog data.
// Idempotent: uses findOneAndUpdate({ id }) with upsert so it is safe to re-run.

const mongoose = require('mongoose');
const crypto = require('crypto');
require('../config/env');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Banner = require('../models/Banner');
const User = require('../models/User');
const Review = require('../models/Review');
const Coupon = require('../models/Coupon');

// Canonical product prices are stored in USD (matching frontend data + currency hook).
const products = [
  { id: 'prod-airpods-pro-2', name: 'AirPods Pro (2nd Gen)', slug: 'airpods-pro-2nd-gen', category: 'Wireless Earbuds', categorySlug: 'wireless-earbuds', subCategory: 'anc', brand: 'Apple', price: 249.0, originalPrice: 299.0, rating: 4.9, reviewCount: 382, isNew: true, isBestSeller: true, image: '/images/banners/Wireless Earbuds with Charging Case.png' },
  { id: 'prod-sony-wh-ch720n', name: 'Sony WH-CH720N Headphones', slug: 'sony-wh-ch720n-headphones', category: 'Headphones', categorySlug: 'headphones', subCategory: 'anc', brand: 'Sony', price: 149.0, originalPrice: 199.0, rating: 4.8, reviewCount: 230, description: 'Enjoy detailed wireless audio with active noise cancelling in a lightweight over-ear design made for everyday listening.', highlights: ['Active noise cancelling', 'Lightweight over-ear comfort', 'Bluetooth wireless connectivity', 'Sony WH-CH720N model'], isNew: true, isBestSeller: true, image: '/images/banners/RGB Wireless Headphones on Transparent Background.png' },
  { id: 'prod-sleek-power-bank', name: 'Electrova Magnetic Power Bank', slug: 'electrova-magnetic-power-bank', category: 'Power Banks', categorySlug: 'power-banks', subCategory: 'magsafe', brand: 'Electrova', price: 89.0, originalPrice: 119.0, rating: 4.7, reviewCount: 185, isNew: true, isBestSeller: true, image: '/images/banners/Sleek Wireless Power Bank.png' },
  { id: 'prod-glossy-smartwatch', name: 'Electrova Pulse Smartwatch', slug: 'electrova-pulse-smartwatch', category: 'Smart Watches', categorySlug: 'smart-watches', subCategory: 'amoled', brand: 'Electrova', price: 199.0, originalPrice: 249.0, rating: 4.9, reviewCount: 412, isNew: true, isBestSeller: true, image: '/images/banners/Glossy Smartwatch Fitness Display.png' },
  { id: 'prod-futuristic-smartwatch', name: 'Electrova Horizon Fit Watch', slug: 'electrova-horizon-fit-watch', category: 'Smart Watches', categorySlug: 'smart-watches', subCategory: 'fitness', brand: 'Electrova', price: 179.0, originalPrice: 219.0, rating: 4.8, reviewCount: 270, isNew: true, isBestSeller: true, image: '/images/banners/Futuristic White Smartwatch Display.png' },
  { id: 'prod-wireless-audio-collection', name: 'Electrova Bass Capsule Speaker', slug: 'electrova-bass-capsule-speaker', category: 'Bluetooth Speakers', categorySlug: 'bluetooth-speakers', subCategory: 'portable', brand: 'Electrova', price: 129.0, originalPrice: 159.0, rating: 4.7, reviewCount: 156, isNew: true, isBestSeller: true, image: '/images/banners/Premium Wireless Audio Tech Collection.png' },
  { id: 'prod-apex-smartwatch-pro', name: 'Electrova Apex Smartwatch Pro', slug: 'electrova-apex-smartwatch-pro', category: 'Smart Watches', categorySlug: 'smart-watches', subCategory: 'rugged', brand: 'Apple', price: 229.0, originalPrice: 279.0, rating: 4.9, reviewCount: 318, isNew: false, isBestSeller: true, image: '/images/banners/Glossy Smartwatch Fitness Display.png' },
  { id: 'prod-studio-earbuds-anc', name: 'Electrova Studio ANC Earbuds', slug: 'electrova-studio-anc-earbuds', category: 'Wireless Earbuds', categorySlug: 'wireless-earbuds', subCategory: 'tws', brand: 'Electrova', price: 159.0, originalPrice: 199.0, rating: 4.8, reviewCount: 294, isNew: false, isBestSeller: true, image: '/images/banners/Wireless Earbuds with Charging Case.png' },
  { id: 'prod-jbl-tune-buds', name: 'JBL Tune Flex Earbuds', slug: 'jbl-tune-flex-earbuds', category: 'Wireless Earbuds', categorySlug: 'wireless-earbuds', subCategory: 'sports', brand: 'JBL', price: 119.0, originalPrice: 149.0, rating: 4.6, reviewCount: 120, isNew: false, isBestSeller: false, image: '/images/banners/Wireless Earbuds with Charging Case.png' },
  { id: 'prod-samsung-galaxy-buds', name: 'Samsung Galaxy Buds2 Pro', slug: 'samsung-galaxy-buds2-pro', category: 'Wireless Earbuds', categorySlug: 'wireless-earbuds', subCategory: 'tws', brand: 'Samsung', price: 129.0, originalPrice: 169.0, rating: 4.7, reviewCount: 98, isNew: false, isBestSeller: false, image: '/images/banners/Wireless Earbuds with Charging Case.png' },
  { id: 'prod-anker-soundcore-buds', name: 'Anker Soundcore Liberty 4', slug: 'anker-soundcore-liberty-4', category: 'Wireless Earbuds', categorySlug: 'wireless-earbuds', subCategory: 'gaming', brand: 'Anker', price: 89.0, originalPrice: 129.0, rating: 4.8, reviewCount: 110, isNew: false, isBestSeller: false, image: '/images/banners/Wireless Earbuds with Charging Case.png' },
  { id: 'prod-rgb-gaming-headset', name: 'Electrova RGB Pro Headset', slug: 'electrova-rgb-pro-headset', category: 'Headphones', categorySlug: 'headphones', subCategory: 'gaming', brand: 'Electrova', price: 169.0, originalPrice: 209.0, rating: 4.8, reviewCount: 175, isNew: false, isBestSeller: false, image: '/images/banners/RGB Wireless Headphones on Transparent Background.png' },
  { id: 'prod-jbl-live-660nc', name: 'JBL Live 660NC Wireless', slug: 'jbl-live-660nc-wireless', category: 'Headphones', categorySlug: 'headphones', subCategory: 'studio', brand: 'JBL', price: 139.0, originalPrice: 179.0, rating: 4.7, reviewCount: 142, isNew: false, isBestSeller: false, image: '/images/banners/RGB Wireless Headphones on Transparent Background.png' },
  { id: 'prod-jbl-flip-6', name: 'JBL Flip 6 Portable Speaker', slug: 'jbl-flip-6-portable-speaker', category: 'Bluetooth Speakers', categorySlug: 'bluetooth-speakers', subCategory: 'waterproof', brand: 'JBL', price: 109.0, originalPrice: 139.0, rating: 4.8, reviewCount: 204, isNew: false, isBestSeller: false, image: '/images/banners/Premium Wireless Audio Tech Collection.png' },
  { id: 'prod-anker-powercore-20k', name: 'Anker 737 PowerCore 24K', slug: 'anker-737-powercore-24k', category: 'Power Banks', categorySlug: 'power-banks', subCategory: 'fast-pd', brand: 'Anker', price: 119.0, originalPrice: 149.0, rating: 4.9, reviewCount: 265, isNew: false, isBestSeller: false, image: '/images/banners/Sleek Wireless Power Bank.png' },
  { id: 'prod-magsafe-3in1-stand', name: 'Electrova 3-in-1 MagSafe Dock', slug: 'electrova-3in1-magsafe-dock', category: 'Wireless Chargers', categorySlug: 'wireless-chargers', subCategory: 'stands', brand: 'Electrova', price: 79.0, originalPrice: 99.0, rating: 4.8, reviewCount: 164, isNew: false, isBestSeller: false, image: '/images/banners/Sleek Wireless Power Bank.png' },
  { id: 'prod-anker-qi2-pad', name: 'Anker MagGo Qi2 Charging Pad', slug: 'anker-maggo-qi2-charging-pad', category: 'Wireless Chargers', categorySlug: 'wireless-chargers', subCategory: 'pads', brand: 'Anker', price: 49.0, originalPrice: 69.0, rating: 4.7, reviewCount: 132, isNew: false, isBestSeller: false, image: '/images/banners/Sleek Wireless Power Bank.png' },
  { id: 'prod-magsafe-armor-case', name: 'Electrova MagSafe Armor Case', slug: 'electrova-magsafe-armor-case', category: 'Mobile Accessories', categorySlug: 'mobile-accessories', subCategory: 'cases', brand: 'Electrova', price: 39.0, originalPrice: 55.0, rating: 4.8, reviewCount: 189, isNew: false, isBestSeller: false, image: '/images/banners/Wireless Tech Showcase with Marble Platforms.png' },
  { id: 'prod-smart-desk-hub', name: 'Electrova Smart Desk Hub', slug: 'electrova-smart-desk-hub', category: 'Smart Gadgets', categorySlug: 'smart-gadgets', subCategory: 'desk', brand: 'Electrova', price: 99.0, originalPrice: 129.0, rating: 4.7, reviewCount: 118, isNew: false, isBestSeller: false, image: '/images/banners/Futuristic White Smartwatch Display.png' },
];

const categories = [
  { slug: 'smart-watches', name: 'Smart Watches', image: '/images/banners/Glossy Smartwatch Fitness Display.png' },
  { slug: 'headphones', name: 'Headphones', image: '/images/banners/RGB Wireless Headphones on Transparent Background.png' },
  { slug: 'wireless-earbuds', name: 'Wireless Earbuds', image: '/images/banners/Wireless Earbuds with Charging Case.png' },
  { slug: 'bluetooth-speakers', name: 'Bluetooth Speakers', image: '/images/banners/Futuristic White Smartwatch Display.png' },
  { slug: 'power-banks', name: 'Power Banks', image: '/images/banners/Sleek Wireless Power Bank.png' },
  { slug: 'wireless-chargers', name: 'Wireless Chargers', image: '/images/banners/Sleek Wireless Power Bank.png' },
  { slug: 'mobile-accessories', name: 'Mobile Accessories', image: '/images/banners/Wireless Tech Showcase with Marble Platforms.png' },
  { slug: 'smart-gadgets', name: 'Smart Gadgets', image: '/images/banners/Futuristic White Smartwatch Display.png' },
  { slug: 'more', name: 'More Categories', image: '/images/banners/Premium Wireless Audio Tech Collection.png' },
];

const banners = [
  { order: 1, title: 'Modern Smartwatch Showcase', subtitle: 'Explore the latest in wearable tech', ctaText: 'Shop Now', ctaLink: '/products', image: '/images/banners/Premium Wireless Audio Tech Collection.png', isActive: true },
  { order: 2, title: 'Modern Tech Showcase', subtitle: 'Premium audio for every moment', ctaText: 'Explore Now', ctaLink: '/categories/headphones', image: '/images/banners/RGB Wireless Headphones on Transparent Background.png', isActive: true },
  { order: 3, title: 'Premium Earbuds and Headphones', subtitle: 'Immersive sound, all day long', ctaText: 'Shop Now', ctaLink: '/categories/wireless-earbuds', image: '/images/banners/Wireless Earbuds with Charging Case.png', isActive: true },
  { order: 4, title: 'Power On The Go', subtitle: 'Reliable power for your devices', ctaText: 'Shop Now', ctaLink: '/categories/power-banks', image: '/images/banners/Sleek Wireless Power Bank.png', isActive: true },
  { order: 5, title: 'Fitness Smartwatch', subtitle: 'Track every step in style', ctaText: 'Shop Now', ctaLink: '/categories/smart-watches', image: '/images/banners/Glossy Smartwatch Fitness Display.png', isActive: true },
  { order: 6, title: 'Futuristic Smartwatch', subtitle: 'Your health companion', ctaText: 'Shop Now', ctaLink: '/categories/smart-watches', image: '/images/banners/Futuristic White Smartwatch Display.png', isActive: true },
];

const coupons = [
  { code: 'WELCOME10', description: '10% off your welcome order', type: 'percentage', value: 10, minOrderUsd: 0, perUserLimit: 1, active: true },
  { code: 'SAVE20', description: '20% off orders over $50', type: 'percentage', value: 20, minOrderUsd: 50, perUserLimit: 1, active: true },
  { code: 'FREESHIP', description: 'Free shipping', type: 'freeShipping', value: 0, minOrderUsd: 0, active: true },
];

async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/electrova';
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      family: 4,
    });
    console.log('✅ MongoDB connected for seeding');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    process.exit(1);
  }
}

async function seedCategories() {
  for (let i = 0; i < categories.length; i += 1) {
    const cat = categories[i];
    await Category.findOneAndUpdate(
      { slug: cat.slug },
      {
        $set: {
          name: cat.name,
          image: cat.image,
          description: `${cat.name} collection`,
          active: true,
          order: i,
        },
      },
      { upsert: true, new: true }
    );
  }
  console.log(`✅ Seeded ${categories.length} categories`);
}

async function seedProducts() {
  // Drop legacy unique index on sku (sku is optional; a non-sparse unique index
  // rejects multiple documents with a null/empty sku).
  await Product.collection.dropIndex('sku_1').catch(() => {});

  for (const p of products) {
    const discountPercentage =
      p.originalPrice && p.originalPrice > p.price
        ? Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)
        : 0;
    await Product.findOneAndUpdate(
      { id: p.id },
      {
        $set: {
          id: p.id,
          slug: p.slug,
          title: p.name,
          description: p.description || '',
          price: p.price,
          originalPrice: p.originalPrice,
          discountPercentage,
          rating: p.rating,
          reviewCount: p.reviewCount,
          isNew: p.isNew,
          isBestSeller: p.isBestSeller,
          active: true,
          brand: p.brand,
          category: p.category,
          subCategory: p.subCategory,
          highlights: p.highlights || [],
          image: p.image,
          stock: 100,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );
  }
  console.log(`✅ Seeded ${products.length} products`);
}

async function seedBanners() {
  for (const b of banners) {
    await Banner.findOneAndUpdate(
      { order: b.order },
      { $set: b },
      { upsert: true, new: true }
    );
  }
  console.log(`✅ Seeded ${banners.length} banners`);
}

async function seedCoupons() {
  for (const coupon of coupons) {
    await Coupon.findOneAndUpdate(
      { code: coupon.code },
      { $set: coupon },
      { upsert: true, new: true, runValidators: true }
    );
  }
  console.log(`✅ Seeded ${coupons.length} coupons`);
}

async function seedAdmin() {
  // Never commit or log admin credentials. Set SEED_ADMIN_EMAIL /
  // SEED_ADMIN_PASSWORD in the environment; if the password is omitted a
  // random one is generated and the account is recovered via the reset flow.
  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@electrova.com').toLowerCase().trim();
  const configuredPassword = process.env.SEED_ADMIN_PASSWORD;

  if (configuredPassword !== undefined && configuredPassword.length < 8) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 8 characters');
  }

  let admin = await User.findOne({ email });

  if (!admin) {
    const password =
      configuredPassword || crypto.randomBytes(24).toString('base64url');
    admin = await User.create({
      name: 'Electrova Admin',
      email,
      password,
      role: 'admin',
    });
    console.log(`✅ Seeded admin user ${email}`);
    if (!configuredPassword) {
      console.log(
        'ℹ️  Generated a random admin password. Set it with SEED_ADMIN_PASSWORD or use the password-reset flow.'
      );
    }
  } else if (configuredPassword) {
    // Environment value is authoritative when provided, so a leaked/known
    // password can be rotated by re-running the seeder.
    admin.password = configuredPassword;
    await admin.save();
    console.log(`✅ Updated admin password for ${email} from SEED_ADMIN_PASSWORD`);
  }

  return admin;
}

async function seedReviews() {
  const reviewSeeds = [
    {
      productId: 'prod-airpods-pro-2',
      name: 'Ayesha K.',
      email: 'ayesha.k@example.com',
      rating: 5,
      title: 'Excellent sound',
      text: 'Crisp audio and the noise cancelling works great on commutes.',
    },
    {
      productId: 'prod-airpods-pro-2',
      name: 'Bilal R.',
      email: 'bilal.r@example.com',
      rating: 4,
      title: 'Great fit',
      text: 'Comfortable for long sessions and the case is convenient.',
    },
    {
      productId: 'prod-glossy-smartwatch',
      name: 'Hina S.',
      email: 'hina.s@example.com',
      rating: 5,
      title: 'Beautiful display',
      text: 'The AMOLED screen is bright and the fitness tracking is accurate.',
    },
  ];

  for (const seed of reviewSeeds) {
    const product = await Product.findOne({ id: seed.productId });
    if (!product) continue;
    await Review.findOneAndUpdate(
      { product: product._id, name: seed.name },
      {
        $set: {
          product: product._id,
          productId: product.id,
          // Demo reviews must not claim a real account or verified purchase:
          // they are guest content moderated to approved, which keeps the
          // { user, product } unique index reserved for signed-in reviewers.
          user: null,
          name: seed.name,
          email: seed.email,
          rating: seed.rating,
          title: seed.title,
          text: seed.text,
          status: 'approved',
          isVerifiedPurchase: false,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );
  }
  console.log(`Seeded ${reviewSeeds.length} approved demo reviews`);
}

async function seedCatalog() {
  try {
    await connectDB();
    await seedCategories();
    await seedProducts();
    await seedBanners();
    await seedCoupons();
    await seedAdmin();
    await seedReviews();
    console.log('🌱 Catalog seeding complete!');
    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Seeding error:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  seedCatalog();
}

module.exports = seedCatalog;
