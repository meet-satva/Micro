const express = require('express');
const router = express.Router();
const subscriptionsController = require('../controllers/subscriptionsController');
const authController = require('../controllers/authController');

// All routes require authentication
router.use(authController.verifyToken);

// Subscription endpoints
router.get('/', subscriptionsController.getSubscriptions);
router.post('/', subscriptionsController.createSubscription);
router.get('/:id', subscriptionsController.getSubscription);
router.put('/:id', subscriptionsController.updateSubscription);
router.delete('/:id', subscriptionsController.deleteSubscription);

module.exports = router;