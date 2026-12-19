import { DUPLICATE_IMAGE_OVERRIDES } from './listingImageReplacements'

const IMAGE_OVERRIDES = {
  'Luxury Beachfront Villa': {
    0: '/images/listings/bali-villa-bedroom.jpg',
  },
  'Bali Jungle Treehouse': {
    0: 'https://images.pexels.com/photos/9657966/pexels-photo-9657966.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Tropical Beach Bungalow': {
    0: 'https://images.pexels.com/photos/36765626/pexels-photo-36765626/free-photo-of-luxury-poolside-at-tropical-resort-in-phuket.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Greek Island Stone Cottage': {
    0: 'https://images.pexels.com/photos/37847601/pexels-photo-37847601/free-photo-of-sunny-poolside-at-greek-island-villa.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Maldives Overwater Bungalow': {
    0: 'https://images.pexels.com/photos/30037427/pexels-photo-30037427/free-photo-of-luxurious-overwater-bungalow-with-infinity-pool-at-sunset.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Mexican Beachfront Casita': {
    0: 'https://images.pexels.com/photos/36701718/pexels-photo-36701718/free-photo-of-luxury-beach-resort-in-tulum-mexico.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Spanish Olive Grove Villa': {
    0: 'https://images.pexels.com/photos/33892897/pexels-photo-33892897/free-photo-of-rustic-stone-house-amidst-olive-trees-in-summer.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Icelandic Glacier Dome': {
    0: 'https://images.pexels.com/photos/35548336/pexels-photo-35548336/free-photo-of-snowy-winter-glamping-in-the-mountains.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Alpine Ski Cabin': {
    0: 'https://images.pexels.com/photos/33455688/pexels-photo-33455688.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Modern City Loft': {
    0: 'https://images.pexels.com/photos/8092188/pexels-photo-8092188.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Berlin Industrial Warehouse Loft': {
    0: 'https://images.pexels.com/photos/6587865/pexels-photo-6587865.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Toronto Downtown Condo': {
    0: 'https://images.pexels.com/photos/39986042/pexels-photo-39986042/free-photo-of-modern-balcony-overlooking-toronto-skyline.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Cape Town Sea View Flat': {
    0: 'https://images.pexels.com/photos/32565845/pexels-photo-32565845/free-photo-of-modern-waterfront-apartments-in-cape-town.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Moroccan Riad Oasis': {
    0: 'https://images.pexels.com/photos/31356126/pexels-photo-31356126.png?cs=srgb&dl=pexels-achraf-borkadi-440724799-31356126.jpg&fm=jpg',
  },
  'Colorado Riverfront Cabin': {
    0: 'https://images.pexels.com/photos/10613315/pexels-photo-10613315.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Amsterdam Canal House': {
    0: 'https://images.pexels.com/photos/29435351/pexels-photo-29435351/free-photo-of-scenic-amsterdam-canal-houses-reflection-view.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  'Parisian Chic Apartment': {
    1: '/images/listings/paris-apartment.jpg',
  },
}

export function getListingImages(listing) {
  const images = listing?.images?.length
    ? [...listing.images]
    : ['https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=600&q=80']

  const overrides = {
    ...IMAGE_OVERRIDES[listing?.title],
    ...DUPLICATE_IMAGE_OVERRIDES[listing?.title],
  }

  for (const [index, image] of Object.entries(overrides)) {
    if (images[Number(index)]) images[Number(index)] = image
  }

  return images
}
