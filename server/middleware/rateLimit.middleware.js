const rateLimit = require('express-rate-limit')

// Limit cross hone par JSON mein message ke saath retryAfter (seconds) bhi bhejta hai
const make = (windowMs, max, message, extra = {}) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      const resetTime = req.rateLimit?.resetTime
      const retryAfter = resetTime
        ? Math.max(1, Math.ceil((new Date(resetTime) - Date.now()) / 1000))
        : Math.ceil(windowMs / 1000)
      res.status(429).json({ message, retryAfter })
    },
    ...extra,
  })

const min = 60 * 1000
module.exports = {
  apiLimiter:      make(15 * min, 300, 'Too many requests. Please try again later.'),
  loginLimiter:    make(15 * min, 5, 'Too many failed login attempts.', { skipSuccessfulRequests: true }),
  registerLimiter: make(60 * min, 10, 'Too many sign-ups from this network. Try again later.'),
  resendLimiter:   make(60 * min, 5, 'Too many verification emails requested. Try again later.'),
  chatLimiter:     make(min, 10, 'You are sending messages too fast. Please slow down.'),
}