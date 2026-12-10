// Product controller for public catalog APIs
// Maps to frontend productService.js function contracts

const Product = require('../models/Product');
const asyncHandler = require('express-async-handler');

// @desc    Get all products with filters, search, sort, pagination
// @route   GET /api/v1/products
// @access  Public
const getProducts = asyncHandler(async (req, res) => {
  try {
    // Build query filter
    const query = {}; // Base query - no restrictions

    // Filter by category if provided
    if (req.query.category) {
      query.category = req.query.category;
    }

    // Filter by brand if provided
    if (req.query.brand) {
      query.brand = req.query.brand;
    }

    // Filter by isNew
    if (req.query.isNew === 'true') {
      query.isNew = true;
    }

    // Filter by isBestSeller
    if (req.query.isBestSeller === 'true') {
      query.isBestSeller = true;
    }

    // Only active products are exposed by the public catalog. The `active`
    // query is not client-controllable, so inactive items cannot be listed.
    query.active = { $ne: false };

    // Filter by price range (accept both price_min/price_max and minPrice/maxPrice)
    const minPrice = req.query.price_min ?? req.query.minPrice;
    const maxPrice = req.query.price_max ?? req.query.maxPrice;
    if (minPrice !== undefined || maxPrice !== undefined) {
      query.price = {};
      if (minPrice !== undefined && minPrice !== '') {
        query.price.$gte = Number(minPrice);
      }
      if (maxPrice !== undefined && maxPrice !== '') {
        query.price.$lte = Number(maxPrice);
      }
    }

    // Text search
    if (req.query.search) {
      query.$text = { $search: req.query.search };
    }

    // Sort option
    let sort = {};
    if (req.query.sort === 'price_low') {
      sort = { price: 1 };
    } else if (req.query.sort === 'price_high') {
      sort = { price: -1 };
    } else if (req.query.sort === 'newest') {
      sort = { createdAt: -1 };
    } else if (req.query.sort === 'popular') {
      sort = { rating: -1 };
    } else {
      sort = { createdAt: -1 }; // default
    }

    // Pagination (bounded to protect the API from oversized queries)
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 12, 1),
      100
    );
    const skip = (page - 1) * limit;

    // Execute query
    const products = await Product.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit);

    // Count total for pagination metadata
    const total = await Product.countDocuments(query);

    res.json({
      status: 'success',
      count: products.length,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      pagination: {
        count: products.length,
        total,
        page,
        pages: Math.ceil(total / limit) || 1,
        limit,
      },
      data: products,
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Server error while fetching products',
    });
  }
});

// @desc    Get single product by slug
// @route   GET /api/v1/products/:slug
// @access  Public
const getProductBySlug = asyncHandler(async (req, res) => {
  try {
    const product = await Product.findOne({
      slug: req.params.slug,
      active: { $ne: false },
    });

    if (!product) {
      return res.status(404).json({
        status: 'not found',
        message: 'Product not found',
      });
    }

    res.json({
      status: 'success',
      data: product,
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Server error while fetching product',
    });
  }
});

// @desc    Get products by category slug
// @route   GET /api/v1/products/category/:slug
// @access  Public
const getProductsByCategorySlug = asyncHandler(async (req, res) => {
  try {
    const categorySlug = req.params.slug;

    // Build category name mapping (same as in seedCatalog)
    const categoryMap = {
      'smart-watches': 'Smart Watches',
      'wireless-earbuds': 'Wireless Earbuds',
      'earbuds': 'Wireless Earbuds',
      'headphones': 'Headphones',
      'bluetooth-speakers': 'Bluetooth Speakers',
      'power-banks': 'Power Banks',
      'wireless-chargers': 'Wireless Chargers',
      'mobile-accessories': 'Mobile Accessories',
      'smart-gadgets': 'Smart Gadgets',
      'audio-tech': 'Audio Tech',
      'digital-electronics': 'Digital Electronics',
    };

    const categoryName = categoryMap[categorySlug];

    if (!categoryName) {
      return res.status(404).json({
        status: 'not found',
        message: 'Category not found',
      });
    }

    // Find products in this category
    const products = await Product.find({
      category: categoryName,
      active: { $ne: false },
    }).sort({ createdAt: -1 });

    const total = products.length;

    res.json({
      status: 'success',
      count: products.length,
      total,
      category: categoryName,
      data: products,
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Server error while fetching products by category',
    });
  }
});

// @desc    Get related products
// @route   GET /api/v1/products/:slug/related
// @access  Public
const getRelatedProducts = asyncHandler(async (req, res) => {
  try {
    const product = await Product.findOne({
      slug: req.params.slug,
      active: { $ne: false },
    });

    if (!product) {
      return res.status(404).json({
        status: 'not found',
        message: 'Product not found',
      });
    }

    // Find products in the same category, excluding current product
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 4, 1),
      20
    );
    const related = await Product.find({
      category: product.category,
      active: { $ne: false },
      _id: { $ne: product._id },
    })
      .limit(limit)
      .sort({ createdAt: -1 });

    res.json({
      status: 'success',
      count: related.length,
      data: related,
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Server error while fetching related products',
    });
  }
});

// @desc    Get product highlights
// @route   GET /api/v1/products/:slug/highlights
// @access  Public
const getProductHighlights = asyncHandler(async (req, res) => {
  try {
    const product = await Product.findOne({
      slug: req.params.slug,
      active: { $ne: false },
    });

    if (!product) {
      return res.status(404).json({
        status: 'not found',
        message: 'Product not found',
      });
    }

    res.json({
      status: 'success',
      count: (product.highlights || []).length,
      data: product.highlights || [],
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Server error while fetching product highlights',
    });
  }
});

// @desc    Get single product by stable frontend id
// @route   GET /api/v1/products/by-id/:id
// @access  Public
const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findOne({
    id: req.params.id,
    active: { $ne: false },
  });
  if (!product) {
    return res.status(404).json({ status: 'not found', message: 'Product not found' });
  }
  res.json({ status: 'success', data: product });
});

module.exports = {
  getProducts,
  getProductBySlug,
  getProductsByCategorySlug,
  getRelatedProducts,
  getProductHighlights,
  getProductById,
};