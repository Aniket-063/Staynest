// Non-destructive fix: har listing ka rating & reviewCount asli reviews se recalculate karta hai.
// Kuch bhi delete nahi hota (listings, bookings, users, wishlists, reviews sab safe).
// Run: cd server && node fixReviewCounts.js
require('dotenv').config({ path: './.env' })
const mongoose = require('mongoose')
const Listing = require('./models/Listing.model')
const Review = require('./models/Review.model')

async function fixReviewCounts() {
  try {
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('✅ Connected to MongoDB')

    // 1. Asli reviews se har listing ka average aur count nikalo
    const stats = await Review.aggregate([
      { $group: { _id: '$listing', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
    ])
    const reviewedIds = stats.map(s => s._id)

    // 2. Jin listings ka koi asli review nahi hai, unhe 0 karo
    const zeroed = await Listing.updateMany(
      { _id: { $nin: reviewedIds } },
      { $set: { rating: 0, reviewCount: 0 } }
    )

    // 3. Jin listings par asli reviews hain, unhe sahi count/average do
    for (const s of stats) {
      await Listing.findByIdAndUpdate(s._id, {
        rating: Math.round(s.avgRating * 10) / 10,
        reviewCount: s.count,
      })
    }

    console.log(`🔧 ${zeroed.modifiedCount} listings ko 0 reviews par set kiya`)
    console.log(`⭐ ${stats.length} listings par asli reviews se rating/count update kiya`)
    for (const s of stats) {
      const l = await Listing.findById(s._id).select('title rating reviewCount').lean()
      console.log(`   - ${l?.title}: ${l?.rating} (${l?.reviewCount} review${l?.reviewCount !== 1 ? 's' : ''})`)
    }

    await mongoose.disconnect()
    console.log('🎉 Done! Kuch bhi delete nahi hua.')
  } catch (err) {
    console.error('❌ Error:', err)
    process.exit(1)
  }
}

fixReviewCounts()