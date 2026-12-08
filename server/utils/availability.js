
const Booking = require('../models/Booking.model')

// Pending booking dates ko block nahi karegi.
// Sirf confirmed bookings availability block karengi.

async function findConflict(listingId, checkIn, checkOut) {
  return Booking.findOne({
    listing: listingId,
    status: 'confirmed',

    // Date overlap condition
    checkIn: {
      $lt: new Date(checkOut),
    },

    checkOut: {
      $gt: new Date(checkIn),
    },
  })
}

module.exports = {
  findConflict,
}
