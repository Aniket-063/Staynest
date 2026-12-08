
const Razorpay = require('razorpay')
const crypto = require('crypto')
const mongoose = require('mongoose')

const Booking = require('../models/Booking.model')
const Listing = require('../models/Listing.model')

const { findConflict } = require('../utils/availability')
const { withListingLock } = require('../utils/bookingLock')
const { bookingEvents } = require('../utils/bookingEvents')

const LOCK_LEASE_MS = 2 * 60 * 1000

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
})

function calcNights(checkIn, checkOut) {
  return Math.ceil(
    (new Date(checkOut) - new Date(checkIn)) /
    (1000 * 60 * 60 * 24)
  )
}

function createError(message, statusCode, code) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}


// POST /api/payments/create-order
async function createOrder(req, res) {
  const { listingId, checkIn, checkOut, guests } = req.body

  if (!listingId || !checkIn || !checkOut || !guests) {
    return res.status(400).json({
      message: 'listingId, checkIn, checkOut and guests are required',
    })
  }

  if (!mongoose.isValidObjectId(listingId)) {
    return res.status(400).json({
      message: 'Invalid listing id',
    })
  }

  const listing = await Listing.findById(listingId)

  if (!listing) {
    return res.status(404).json({
      message: 'Listing not found',
    })
  }

  if (Number(guests) > listing.maxGuests) {
    return res.status(400).json({
      message: `Max ${listing.maxGuests} guests allowed`,
    })
  }

  const nights = calcNights(checkIn, checkOut)

  if (
    !Number.isFinite(new Date(checkIn).getTime()) ||
    !Number.isFinite(new Date(checkOut).getTime()) ||
    nights < 1
  ) {
    return res.status(400).json({
      message: 'Invalid dates. Minimum 1 night required.',
    })
  }

  // Cancel this user's previous pending bookings
  await Booking.updateMany(
    {
      listing: listingId,
      guest: req.user.id,
      status: 'pending',
    },
    {
      status: 'cancelled',
    }
  )

  // Only confirmed bookings block dates
  const conflict = await findConflict(
    listingId,
    checkIn,
    checkOut
  )

  if (conflict) {
    return res.status(409).json({
      message: 'These dates are already booked',
    })
  }

  const USD_TO_INR = Number(process.env.USD_TO_INR) || 90

  const subtotal = listing.price * nights
  const cleaningFee = 45
  const serviceFee = Math.round(subtotal * 0.12)

  const totalPrice = subtotal + cleaningFee + serviceFee
  const totalInr = Math.round(totalPrice * USD_TO_INR)
  const amountPaise = totalInr * 100

  const order = await razorpay.orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt: `staynest_${Date.now()}`,
  })

  const booking = await Booking.create({
    listing: listingId,
    guest: req.user.id,
    checkIn,
    checkOut,
    guests: Number(guests),
    totalPrice,
    razorpayOrderId: order.id,
    status: 'pending',
  })

  return res.json({
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
    bookingId: booking._id,
    breakdown: {
      nights,
      pricePerNight: listing.price,
      subtotal,
      cleaningFee,
      serviceFee,
      total: totalPrice,
      totalInr,
      rate: USD_TO_INR,
    },
  })
}


// GET /api/payments/availability/:listingId/wait
async function waitForAvailability(req, res) {
  try {
    const { listingId } = req.params
    const { checkIn, checkOut } = req.query

    // 1. Validate listing ID
    if (!mongoose.isValidObjectId(listingId)) {
      return res.status(400).json({
        message: 'Invalid listing id',
      })
    }

    // 2. Validate dates
    if (!checkIn || !checkOut) {
      return res.status(400).json({
        message: 'Check-in and check-out dates are required',
      })
    }

    const startDate = new Date(checkIn)
    const endDate = new Date(checkOut)

    if (
      !Number.isFinite(startDate.getTime()) ||
      !Number.isFinite(endDate.getTime()) ||
      endDate <= startDate
    ) {
      return res.status(400).json({
        message: 'Invalid booking dates',
      })
    }

    // 3. Check listing exists
    const listing = await Listing.findById(listingId).select('_id')

    if (!listing) {
      return res.status(404).json({
        message: 'Listing not found',
      })
    }

    let settled = false
    let timeout

    // 4. Cleanup listener and timeout
    function cleanup() {
      clearTimeout(timeout)

      bookingEvents.removeListener(
        'bookingConfirmed',
        handleBookingConfirmed
      )
    }

    // 5. Send response only once
    function finish(data, statusCode = 200) {
      if (settled || res.writableEnded || res.destroyed) {
        return
      }

      settled = true
      cleanup()

      return res.status(statusCode).json(data)
    }

    // 6. Handle booking confirmation event
    async function handleBookingConfirmed(event) {
      if (String(event.listingId) !== String(listingId)) {
        return
      }

      // Check date overlap
      const eventOverlaps =
        new Date(event.checkIn) < endDate &&
        new Date(event.checkOut) > startDate

      if (!eventOverlaps) {
        return
      }

      try {
        // Verify actual booking in MongoDB
        const conflict = await findConflict(
          listingId,
          startDate,
          endDate
        )

        if (conflict) {
          finish({
            available: false,
            message: 'These dates are already booked',
          })
        }
      } catch (error) {
        console.error('Long polling event error:', error)

        finish({
          message: 'Unable to check availability',
        }, 500)
      }
    }

    // 7. Register listener before database check
    bookingEvents.on(
      'bookingConfirmed',
      handleBookingConfirmed
    )

    // 8. Cleanup if browser disconnects
    res.on('close', () => {
      if (!res.writableEnded) {
        settled = true
        cleanup()
      }
    })

    // 9. Wait maximum 25 seconds
    timeout = setTimeout(async () => {
      try {
        const conflict = await findConflict(
          listingId,
          startDate,
          endDate
        )

        finish({
          available: !conflict,
          message: conflict
            ? 'These dates are already booked'
            : 'Dates are still available',
          timedOut: true,
        })
      } catch (error) {
        console.error('Long polling timeout error:', error)

        finish({
          message: 'Unable to check availability',
        }, 500)
      }
    }, 25000)

    // 10. Check current availability immediately
    const conflict = await findConflict(
      listingId,
      startDate,
      endDate
    )

    if (conflict) {
      return finish({
        available: false,
        message: 'These dates are already booked',
      })
    }

    // No response here.
    // Request remains pending until an event or timeout.

  } catch (error) {
    console.error('Wait availability error:', error)

    if (!res.headersSent && !res.writableEnded) {
      return res.status(500).json({
        message: 'Unable to check availability',
      })
    }
  }
}


// POST /api/payments/verify
async function verifyPayment(req, res) {
  const {
    bookingId,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body

  if (
    !bookingId ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return res.status(400).json({
      message: 'Missing payment verification fields',
    })
  }

  if (!mongoose.isValidObjectId(bookingId)) {
    return res.status(400).json({
      message: 'Invalid booking id',
    })
  }

  // 1. Verify Razorpay signature
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex')

  const a = Buffer.from(expected)
  const b = Buffer.from(String(razorpay_signature))

  if (
    a.length !== b.length ||
    !crypto.timingSafeEqual(a, b)
  ) {
    return res.status(400).json({
      message: 'Payment verification failed — signature mismatch',
    })
  }

  // 2. Find booking belonging to this user and order
  const initialBooking = await Booking.findOne({
    _id: bookingId,
    guest: req.user.id,
    razorpayOrderId: razorpay_order_id,
  })

  if (!initialBooking) {
    return res.status(404).json({
      message: 'Booking not found for this payment',
    })
  }

  // 3. Handle duplicate verification requests
  if (initialBooking.status === 'confirmed') {
    if (
      initialBooking.razorpayPaymentId === razorpay_payment_id
    ) {
      const existingBooking = await Booking.findById(bookingId)
        .populate('listing', 'title images location price')

      return res.json(existingBooking)
    }

    return res.status(409).json({
      message: 'This booking is already confirmed',
    })
  }

  if (initialBooking.status !== 'pending') {
    return res.status(409).json({
      message: 'This booking is no longer pending',
    })
  }

  const listingId = initialBooking.listing

  try {
    // 4. Acquire listing lock
    await withListingLock(listingId, async ({
      token,
      assertLockOwned,
    }) => {
      const session = await mongoose.startSession()

      // Tracks whether this request actually confirmed the booking
      let newlyConfirmed = false

      try {
        await session.withTransaction(async () => {
          // 5. Verify lock ownership
          await assertLockOwned(session)

          const lockUpdate = await Listing.updateOne(
            {
              _id: listingId,
              bookingLockToken: token,
              bookingLockUntil: { $gt: new Date() },
            },
            {
              $set: {
                bookingLockUntil: new Date(
                  Date.now() + LOCK_LEASE_MS
                ),
              },
            },
            { session }
          )

          if (lockUpdate.matchedCount !== 1) {
            throw createError(
              'Booking lock lost. Please retry.',
              503,
              'BOOKING_LOCK_LOST'
            )
          }

          // 6. Fetch booking again inside transaction
          const currentBooking = await Booking.findOne({
            _id: bookingId,
            guest: req.user.id,
            razorpayOrderId: razorpay_order_id,
          }).session(session)

          if (!currentBooking) {
            throw createError(
              'Booking not found for this payment',
              404,
              'BOOKING_NOT_FOUND'
            )
          }

          // Idempotency check
          if (currentBooking.status === 'confirmed') {
            if (
              currentBooking.razorpayPaymentId === razorpay_payment_id
            ) {
              return
            }

            throw createError(
              'This booking is already confirmed',
              409,
              'BOOKING_ALREADY_CONFIRMED'
            )
          }

          if (currentBooking.status !== 'pending') {
            throw createError(
              'This booking is no longer pending',
              409,
              'BOOKING_NOT_PENDING'
            )
          }

          // 7. Check overlapping confirmed bookings
          const conflict = await Booking.findOne({
            _id: { $ne: currentBooking._id },
            listing: listingId,
            status: 'confirmed',
            checkIn: { $lt: currentBooking.checkOut },
            checkOut: { $gt: currentBooking.checkIn },
          }).session(session)

          if (conflict) {
            throw createError(
              'These dates are already booked',
              409,
              'DATES_ALREADY_BOOKED'
            )
          }

          // 8. Confirm pending booking
          const updatedBooking = await Booking.findOneAndUpdate(
            {
              _id: bookingId,
              guest: req.user.id,
              razorpayOrderId: razorpay_order_id,
              status: 'pending',
            },
            {
              $set: {
                status: 'confirmed',
                razorpayPaymentId: razorpay_payment_id,
              },
            },
            {
              new: true,
              session,
            }
          )

          if (!updatedBooking) {
            throw createError(
              'Booking could not be confirmed. Please retry.',
              409,
              'BOOKING_CONFIRMATION_FAILED'
            )
          }

          newlyConfirmed = true
        })

        // IMPORTANT:
        // withTransaction resolves only after successful commit.
        // Emit event AFTER commit, never inside the transaction.
        if (newlyConfirmed) {
          bookingEvents.emit('bookingConfirmed', {
            listingId: String(listingId),
            checkIn: new Date(initialBooking.checkIn),
            checkOut: new Date(initialBooking.checkOut),
          })
        }

      } finally {
        await session.endSession()
      }
    })

    // 9. Return confirmed booking after transaction commit
    const confirmedBooking = await Booking.findById(bookingId)
      .populate('listing', 'title images location price')

    if (
      !confirmedBooking ||
      confirmedBooking.status !== 'confirmed'
    ) {
      return res.status(409).json({
        message: 'Booking confirmation could not be completed',
      })
    }

    return res.json(confirmedBooking)

  } catch (error) {
    console.error('Payment verification error:', error)

    if (error.code === 'DATES_ALREADY_BOOKED') {
      return res.status(409).json({
        message: 'These dates are already booked',
      })
    }

    if (error.code === 'BOOKING_LOCK_TIMEOUT') {
      return res.status(503).json({
        message: 'Another booking is being processed. Please retry.',
      })
    }

    if (
      error.code === 'BOOKING_LOCK_LOST' ||
      error.code === 'BOOKING_CONFIRMATION_FAILED'
    ) {
      return res.status(error.statusCode || 503).json({
        message: error.message,
      })
    }

    if (
      error.code === 'BOOKING_ALREADY_CONFIRMED' ||
      error.code === 'BOOKING_NOT_PENDING'
    ) {
      return res.status(409).json({
        message: error.message,
      })
    }

    if (error.code === 'BOOKING_NOT_FOUND') {
      return res.status(404).json({
        message: error.message,
      })
    }

    return res.status(500).json({
      message: 'Payment verification could not be completed',
    })
  }
}


module.exports = {
  createOrder,
  verifyPayment,
  waitForAvailability,
}
