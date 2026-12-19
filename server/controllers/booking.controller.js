const Booking = require('../models/Booking.model')
const Listing = require('../models/Listing.model')

async function getMyBookings(req, res) {
  const cutoff = new Date(Date.now() - 15 * 60 * 1000)
  const bookings = await Booking.find({
    guest: req.user.id,
    $or: [{ status: { $ne: 'pending' } }, { createdAt: { $gte: cutoff } }],
  }).populate('listing', 'title images location price host').sort({ createdAt: -1 }).lean()
  res.json(bookings)
}

async function getBooking(req, res) {
  const booking = await Booking.findById(req.params.id).populate('listing', 'title images location price host').populate('guest', 'name email')
  if (!booking) return res.status(404).json({ message: 'Booking not found' })
  const isGuest = booking.guest._id.toString() === req.user.id
  const isHost  = booking.listing.host?.toString() === req.user.id
  if (!isGuest && !isHost) return res.status(403).json({ message: 'Not authorised' })
  res.json(booking)
}

async function cancelBooking(req, res) {
  const booking = await Booking.findById(req.params.id)
  if (!booking) return res.status(404).json({ message: 'Booking not found' })
  if (booking.guest.toString() !== req.user.id) return res.status(403).json({ message: 'Only the guest can cancel this booking' })
  if (booking.status === 'cancelled') return res.status(400).json({ message: 'Booking is already cancelled' })
  booking.status = 'cancelled'
  await booking.save()
  res.json(booking)
}

async function getHostBookings(req, res) {
  const listings = await Listing.find({ host: req.user.id }).select('_id').lean()
  const listingIds = listings.map(l => l._id)
  const bookings = await Booking.find({ listing: { $in: listingIds } }).populate('listing', 'title images price').populate('guest', 'name email avatar').sort({ createdAt: -1 }).lean()
  res.json(bookings)
}

module.exports = { getMyBookings, getBooking, cancelBooking, getHostBookings }
