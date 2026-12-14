// Admin brand routes
const express = require('express');
const { listBrands, getBrand, createBrand, updateBrand, deleteBrand } = require('../controllers/adminBrandController');
const { validate } = require('../middleware/validate');
const { validateBrandCreate, validateBrandUpdate } = require('../validators/brandValidator');

const router = express.Router();

router.route('/').get(listBrands).post(validate(validateBrandCreate), createBrand);
router.route('/:id').get(getBrand).put(validate(validateBrandUpdate), updateBrand).delete(deleteBrand);

module.exports = router;
