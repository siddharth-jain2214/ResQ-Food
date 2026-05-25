import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Filter, Loader2, MapPin, Clock, Package } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import useAuthStore from '../store/authStore';
import { formatPrice, formatTimeRemaining, getCategoryIcon } from '../utils/helpers';
import { getSocket } from '../utils/socket';

const Listings = () => {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [showFreeOnly, setShowFreeOnly] = useState(false);
  const { user } = useAuthStore();

  const categories = [
    { value: 'all', label: 'All' },
    { value: 'meals', label: '🍛 Meals' },
    { value: 'bakery', label: '🍞 Bakery' },
    { value: 'snacks', label: '🍿 Snacks' },
    { value: 'fruits', label: '🍎 Fruits' },
    { value: 'vegetables', label: '🥬 Vegetables' },
    { value: 'beverages', label: '🥤 Beverages' },
    { value: 'other', label: '📦 Other' }
  ];

  useEffect(() => {
    fetchListings();
    
    // Real-time updates via Socket.io
    const socket = getSocket();
    if (socket) {
      socket.on('new-listing', () => {
        fetchListings();
      });
      socket.on('listing-updated', () => {
        fetchListings();
      });
      socket.on('listing-deleted', () => {
        fetchListings();
      });
      socket.on('claim-created', () => {
        fetchListings();
      });
      socket.on('claim-completed', () => {
        fetchListings();
      });
      socket.on('claim-cancelled', () => {
        fetchListings();
      });
    }
    
    return () => {
      if (socket) {
        socket.off('new-listing');
        socket.off('listing-updated');
        socket.off('listing-deleted');
        socket.off('claim-created');
        socket.off('claim-completed');
        socket.off('claim-cancelled');
      }
    };
  }, [category, showFreeOnly]);

  const fetchListings = async () => {
    setLoading(true);
    try {
      let url = '/listings?';
      if (category !== 'all') url += `category=${category}&`;
      if (showFreeOnly) url += 'isFree=true&';
      if (search) url += `search=${search}&`;
      
      const response = await api.get(url);
      setListings(response.data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load listings');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchListings();
  };

  const filteredListings = listings.filter(listing => {
    if (!search) return true;
    return listing.title.toLowerCase().includes(search.toLowerCase()) ||
           listing.description?.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Available Food</h1>

      {/* Search & Filters */}
      <div className="bg-white rounded-xl shadow-sm p-4 mb-6">
        <form onSubmit={handleSearch} className="flex gap-3 mb-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search food..."
              className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700"
          >
            Search
          </button>
        </form>

        {/* Category Filters */}
        <div className="flex flex-wrap gap-2 mb-3">
          {categories.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setCategory(cat.value)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                category === cat.value
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Free Only Toggle */}
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={showFreeOnly}
            onChange={(e) => setShowFreeOnly(e.target.checked)}
            className="w-5 h-5 text-primary-600 rounded focus:ring-primary-500"
          />
          <span className="text-sm text-gray-600">Show free items only</span>
        </label>
      </div>

      {/* Results */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
        </div>
      ) : filteredListings.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-2xl">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No food available</h3>
          <p className="text-gray-500 mb-4">
            {search || category !== 'all' || showFreeOnly
              ? 'Try adjusting your filters'
              : 'Check back later for new listings'}
          </p>
          {user?.role === 'vendor' && (
            <Link
              to="/create-listing"
              className="inline-block px-6 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700"
            >
              Post Food
            </Link>
          )}
          {!user && (
            <Link
              to="/register"
              className="inline-block px-6 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700"
            >
              Sign Up to Get Started
            </Link>
          )}
        </div>
      ) : (
        <>
          <p className="text-sm text-gray-500 mb-4">{filteredListings.length} items found</p>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredListings.map((listing) => (
              <Link
                key={listing._id}
                to={`/listings/${listing._id}`}
                className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all"
              >
                {/* Image */}
                <div className="aspect-video bg-gray-100 relative">
                  {listing.imageUrl ? (
                    <img
                      src={listing.imageUrl}
                      alt={listing.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-5xl">
                      {getCategoryIcon(listing.category)}
                    </div>
                  )}
                  
                  {/* Price Badge */}
                  <div className="absolute top-3 left-3">
                    <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                      listing.isFree 
                        ? 'bg-green-500 text-white' 
                        : 'bg-white text-gray-900 shadow'
                    }`}>
                      {formatPrice(listing.price)}
                    </span>
                  </div>

                  {/* Veg Badge */}
                  {listing.isVegetarian && (
                    <div className="absolute top-3 right-3">
                      <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-medium">
                        🌱 Veg
                      </span>
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="p-4">
                  <h3 className="font-semibold text-gray-900 mb-1">{listing.title}</h3>
                  <p className="text-sm text-gray-500 mb-3">
                    {listing.vendor?.businessName || listing.vendor?.name}
                  </p>

                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-gray-600">
                      {listing.quantity} {listing.unit}
                    </span>
                    <span className="text-orange-600 font-medium flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {formatTimeRemaining(listing.expiryTime)}
                    </span>
                  </div>

                  {listing.location?.address && (
                    <div className="flex items-center gap-1 text-xs text-gray-400">
                      <MapPin className="w-3 h-3" />
                      <span className="truncate">{listing.location.address}</span>
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default Listings;
