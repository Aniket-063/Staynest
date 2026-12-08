const express = require('express')
const router = express.Router()

const {
  createOrder,
  verifyPayment,
  waitForAvailability,
} = require('../controllers/payment.controller')

const { protect } = require('../middleware/auth.middleware')
const { validateBooking } = require('../middleware/validate.middleware')

router.get(
  '/availability/:listingId/wait',
  protect,
  waitForAvailability
)

router.post('/create-order', protect, validateBooking, createOrder)
router.post('/verify', protect, verifyPayment)

module.exports = router