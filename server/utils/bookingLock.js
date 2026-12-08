
const crypto = require('crypto')
const Listing = require('../models/Listing.model')

const LOCK_LEASE_MS = 2 * 60 * 1000
const LOCK_WAIT_MS = 20 * 1000
const LOCK_RETRY_MS = 100
const LOCK_RENEW_INTERVAL_MS = 30 * 1000

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// Renew the lock before it expires
async function renewLock(listingId, token) {
  const result = await Listing.updateOne(
    {
      _id: listingId,
      bookingLockToken: token,
      bookingLockUntil: { $gt: new Date() },
    },
    {
      $set: {
        bookingLockUntil: new Date(Date.now() + LOCK_LEASE_MS),
      },
    }
  )

  return result.modifiedCount === 1
}

async function withListingLock(listingId, callback) {
  const token = crypto.randomUUID()
  const deadline = Date.now() + LOCK_WAIT_MS

  // Try acquiring the lock
  while (Date.now() < deadline) {
    const now = new Date()

    const acquired = await Listing.findOneAndUpdate(
      {
        _id: listingId,
        $or: [
          { bookingLockUntil: { $exists: false } },
          { bookingLockUntil: null },
          { bookingLockUntil: { $lte: now } },
        ],
      },
      {
        $set: {
          bookingLockToken: token,
          bookingLockUntil: new Date(Date.now() + LOCK_LEASE_MS),
        },
      },
      {
        new: true,
        projection: { _id: 1 },
      }
    )

    if (acquired) {
      let renewalTimer
      let renewalFailed = false
      let renewalInProgress = false

      // Verify that this request still owns the lock
      async function assertLockOwned(session = null) {
        if (renewalFailed) {
          const error = new Error('Booking lock renewal failed')
          error.statusCode = 503
          error.code = 'BOOKING_LOCK_LOST'
          throw error
        }

        let query = Listing.findOne({
          _id: listingId,
          bookingLockToken: token,
          bookingLockUntil: { $gt: new Date() },
        }).select('_id')

        if (session) {
          query = query.session(session)
        }

        const owned = await query.lean()

        if (!owned) {
          const error = new Error(
            'Booking lock lost. Please retry.'
          )
          error.statusCode = 503
          error.code = 'BOOKING_LOCK_LOST'
          throw error
        }

        return true
      }

      try {
        // Automatically renew the lock every 30 seconds
        renewalTimer = setInterval(async () => {
          if (renewalInProgress || renewalFailed) return

          renewalInProgress = true

          try {
            const renewed = await renewLock(listingId, token)

            if (!renewed) {
              renewalFailed = true
            }
          } catch (error) {
            renewalFailed = true
          } finally {
            renewalInProgress = false
          }
        }, LOCK_RENEW_INTERVAL_MS)

        // Execute the booking/payment operation
        const result = await callback({
          token,
          assertLockOwned,
        })

        // Do not perform another ownership check here.
        // The final ownership check must happen inside
        // the booking confirmation transaction.

        return result

      } finally {
        // Stop automatic lock renewal
        if (renewalTimer) {
          clearInterval(renewalTimer)
        }

        // Release only the lock owned by this request
        await Listing.updateOne(
          {
            _id: listingId,
            bookingLockToken: token,
          },
          {
            $unset: {
              bookingLockToken: 1,
              bookingLockUntil: 1,
            },
          }
        )
      }
    }

    await delay(LOCK_RETRY_MS)
  }

  // Lock could not be acquired within the waiting period
  const error = new Error(
    'Another booking is being processed. Please retry.'
  )

  error.statusCode = 503
  error.code = 'BOOKING_LOCK_TIMEOUT'

  throw error
}

module.exports = {
  withListingLock,
}
