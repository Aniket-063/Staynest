const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')
const User = require('../models/User.model')

async function protect(req, res, next) {
  const authHeader = req.headers.authorization

  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      code: 'TOKEN_REQUIRED',
      message: 'Not authorized — no token',
    })
  }

  const token = authHeader.slice(7)
  let decoded

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    return res.status(401).json({
      success: false,
      code: 'INVALID_TOKEN',
      message: 'Not authorized — token invalid or expired',
    })
  }

  if (!decoded?.id || !mongoose.isValidObjectId(decoded.id)) {
    return res.status(401).json({
      success: false,
      code: 'INVALID_TOKEN',
      message: 'Not authorized — token subject is invalid',
    })
  }

  try {
    // Verify the account still exists. MongoDB automatically indexes _id.
    const user = await User.findById(decoded.id).select('-__v')

    if (!user) {
      return res.status(401).json({
        success: false,
        code: 'USER_NOT_FOUND',
        message: 'This account no longer exists. Please sign in again.',
      })
    }

    // Use current database data rather than stale JWT profile claims.
    req.user = user
    return next()
  } catch (error) {
    // A database outage is a server error, not an invalid-token response.
    return next(error)
  }
}

module.exports = { protect }
