// Admin banner routes
const express = require('express');
const {
  listBanners,
  getBanner,
  createBanner,
  updateBanner,
  deleteBanner,
  reorderBanners,
} = require('../controllers/adminBannerController');
const { validate } = require('../middleware/validate');
const { validateBannerCreate, validateBannerUpdate, validateBannerReorder } = require('../validators/bannerValidator');

const router = express.Router();

router.route('/').get(listBanners).post(validate(validateBannerCreate), createBanner);
router.put('/reorder', validate(validateBannerReorder), reorderBanners);
router.route('/:id').get(getBanner).put(validate(validateBannerUpdate), updateBanner).delete(deleteBanner);

module.exports = router;
