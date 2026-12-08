
const EventEmitter = require('events')

// Central event emitter for booking availability changes
const bookingEvents = new EventEmitter()

// Emit an event whenever a booking gets confirmed
function emitBookingConfirmed(booking) {
  bookingEvents.emit('bookingConfirmed', {
    listingId: String(booking.listing),
    checkIn: new Date(booking.checkIn),
    checkOut: new Date(booking.checkOut),
  })
}

module.exports = {
  bookingEvents,
  emitBookingConfirmed,
}
