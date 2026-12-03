const router = require('express').Router()
const { chat } = require('../controllers/chat.controller')
const { protect } = require('../middleware/auth.middleware')
const { chatLimiter } = require('../middleware/rateLimit.middleware')


router.post('/', protect, chatLimiter, chat)

module.exports = router