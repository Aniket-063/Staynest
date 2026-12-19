import { useSearchParams } from 'react-router-dom'
import HeroSection from '../components/common/HeroSection'
import CategoryFilter from '../components/listing/CategoryFilter'
import PriceFilter from '../components/listing/PriceFilter'
import ListingGrid from '../components/listing/ListingGrid'
import { useListings } from '../hooks/useListings'
import MultiListingMap from '../components/map/MultiListingMap'

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  
  const category = searchParams.get('category') || ''
  const cityParam = searchParams.get('city') || ''
  const minPrice = searchParams.get('minPrice') || ''
  const maxPrice = searchParams.get('maxPrice') || ''
  const priceFilter = { minPrice, maxPrice }

  const updateFilters = updates => {
    const nextParams = new URLSearchParams(searchParams)
    Object.entries(updates).forEach(([key, value]) => {
      if (value) nextParams.set(key, value)
      else nextParams.delete(key)
    })
    setSearchParams(nextParams, { replace: true })
  }
  
  const filters = {
    ...(category && { category }),
    ...(cityParam && { city: cityParam }),
    ...priceFilter,
  }
  
  const { listings: apiListings, loading, error } = useListings(filters)
  
  const rawListings = apiListings?.listings ?? []
  
  const listings = rawListings.filter(l => {
    if (category && l.category !== category) return false
    if (cityParam && !l.location.city.toLowerCase().includes(cityParam.toLowerCase())) return false
    if (priceFilter.minPrice && l.price < Number(priceFilter.minPrice)) return false
    if (priceFilter.maxPrice && l.price > Number(priceFilter.maxPrice)) return false
    return true
  })
  
  const showLoading = loading && listings.length === 0
  
  return (
    <>
      <HeroSection />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters Row */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-8">
          <div className="flex-1 min-w-0">
            <CategoryFilter selected={category} onSelect={value => updateFilters({ category: value })} />
          </div>
          <div className="shrink-0">
            <PriceFilter minPrice={minPrice} maxPrice={maxPrice} onApply={updateFilters} />
          </div>
        </div>
        
        {/* Results Count */}
        {!showLoading && (
          <p className="text-sm text-gray-400 dark:text-slate-500 mb-5">
            {listings.length} {listings.length === 1 ? 'place' : 'places'} found
            {cityParam && ` near "${cityParam}"`}
          </p>
        )}
        
        {/* Grid (Full Width) */}
        <div className="mb-12">
          <ListingGrid
            listings={listings}
            loading={showLoading}
            error={error}
          />
        </div>
        
        {/* Map Section (At the bottom, full width) */}
        <div className="mt-8 border-t border-gray-100 dark:border-slate-800 pt-12">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Explore on Map</h2>
          <div className="h-[500px] w-full">
            <MultiListingMap listings={listings} />
          </div>
        </div>
      </div>
    </>
  )
}
