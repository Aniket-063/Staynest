const router = require('express').Router()
const ctrl   = require('../controllers/booking.controller')
const { protect }         = require('../middleware/auth.middleware')

router.use(protect) // All booking routes require auth

router.get ('/my',                             ctrl.getMyBookings)
router.get ('/host',                           ctrl.getHostBookings)
router.get ('/:id',                            ctrl.getBooking)
router.patch('/:id/cancel',                    ctrl.cancelBooking)

module.exports = router
