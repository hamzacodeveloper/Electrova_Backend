// Admin product routes
const express = require('express');
const {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
} = require('../controllers/adminProductController');
const { validate } = require('../middleware/validate');
const { validateProductCreate, validateProductUpdate, validateStockAdjust } = require('../validators/productValidator');

const router = express.Router();

router.route('/').get(listProducts).post(validate(validateProductCreate), createProduct);
router.post('/:id/stock', validate(validateStockAdjust), adjustStock);
router.route('/:id').get(getProduct).put(validate(validateProductUpdate), updateProduct).delete(deleteProduct);

module.exports = router;
