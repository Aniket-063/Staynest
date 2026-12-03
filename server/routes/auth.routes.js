const router = require('express').Router()
const {
  register,
  login,
  verifyEmail,
  resendVerification,
  getMe,
  updateMe,
} = require('../controllers/auth.controller')
const { protect } = require('../middleware/auth.middleware')
const { validateRegister, validateLogin } = require('../middleware/validate.middleware')
const { loginLimiter, registerLimiter, resendLimiter } = require('../middleware/rateLimit.middleware')

router.post('/register', registerLimiter, validateRegister, register)
router.post('/login',    loginLimiter,    validateLogin,    login)
router.get ('/verify-email', verifyEmail)
router.post('/verify-email', verifyEmail)
router.post('/resend-verification', resendLimiter, resendVerification)
router.get ('/me',       protect,          getMe)
router.put ('/me',       protect,          updateMe)

module.exports = router