// Admin user routes
const express = require('express');
const { listUsers, getUser, updateUser, deactivateUser, deleteUser } = require('../controllers/adminUserController');
const { validate } = require('../middleware/validate');
const { validateUserUpdate, validateUserDeactivate } = require('../validators/userValidator');

const router = express.Router();

router.route('/').get(listUsers);
router.route('/:id').get(getUser).put(validate(validateUserUpdate), updateUser).delete(deleteUser);
router.post('/:id/deactivate', validate(validateUserDeactivate), deactivateUser);

module.exports = router;
