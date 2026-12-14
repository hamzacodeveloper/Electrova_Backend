// Admin category routes
const express = require('express');
const {
  listCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/adminCategoryController');
const { validate } = require('../middleware/validate');
const { validateCategoryCreate, validateCategoryUpdate } = require('../validators/categoryValidator');

const router = express.Router();

router.route('/').get(listCategories).post(validate(validateCategoryCreate), createCategory);
router.route('/:id').get(getCategory).put(validate(validateCategoryUpdate), updateCategory).delete(deleteCategory);

module.exports = router;
