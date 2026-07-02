const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const authController = require('../controllers/authController');

router.use(authController.verifyToken);
router.get('/stats', dashboardController.getDashboardStats);

module.exports = router;