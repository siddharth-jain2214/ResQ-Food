import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  MapPin, Clock, Leaf, Users, ArrowRight, 
  Utensils, Heart, Building2, ChevronRight
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { getCategoryIcon, formatTimeRemaining, formatPrice } from '../utils/helpers';

const Home = () => {
  const [stats, setStats] = useState(null);
  const [recentListings, setRecentListings] = useState([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, listingsRes] = await Promise.all([
          api.get('/analytics/impact').catch(() => ({ data: null })),
          api.get('/listings?limit=6').catch(() => ({ data: [] }))
        ]);
        setStats(statsRes.data);
        setRecentListings(listingsRes.data.slice(0, 6));
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to load home page data');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);
  
  const features = [
    {
      icon: MapPin,
      title: 'Find Food Nearby',
      description: 'Discover surplus food from restaurants and vendors in your area using our interactive map.'
    },
    {
      icon: Clock,
      title: 'Quick Pickup',
      description: 'Reserve food instantly with a 1-hour pickup window. No waiting, no waste.'
    },
    {
      icon: Heart,
      title: 'Make an Impact',
      description: 'Every meal you rescue helps reduce food waste and feeds someone in need.'
    }
  ];
  
  const howItWorks = [
    { step: 1, title: 'Browse', description: 'Find available food on the map or browse listings' },
    { step: 2, title: 'Reserve', description: 'Claim your food with a 1-hour pickup window' },
    { step: 3, title: 'Pickup', description: 'Collect your food and enjoy!' }
  ];
  
  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-primary-600 via-primary-700 to-primary-800 text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 relative">
          <div className="max-w-3xl">
            <h1 className="text-4xl md:text-5xl font-bold leading-tight mb-6">
              Save Food,<br />
              <span className="text-primary-200">Feed Communities</span>
            </h1>
            <p className="text-lg md:text-xl text-primary-100 mb-8 max-w-2xl">
              Connect with local restaurants and bakeries to rescue surplus food at discounted prices. 
              Reduce waste, save money, and make a difference.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4">
              <Link
                to="/map"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white text-primary-700 rounded-xl font-semibold hover:bg-primary-50 transition-colors"
              >
                <MapPin className="w-5 h-5" />
                Find Food Near Me
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary-500 text-white rounded-xl font-semibold hover:bg-primary-400 transition-colors border border-primary-400"
              >
                Get Started
                <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
      
      {/* Stats Section */}
      <section className="py-12 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { label: 'Food Saved', value: `${stats?.totalFoodSaved?.toFixed(1) || 0} kg`, icon: Leaf, color: 'text-green-600' },
              { label: 'Meals Provided', value: stats?.totalMeals || 0, icon: Utensils, color: 'text-orange-600' },
              { label: 'CO₂ Reduced', value: `${stats?.totalCarbonSaved?.toFixed(1) || 0} kg`, icon: Heart, color: 'text-blue-600' },
              { label: 'Active Listings', value: stats?.activeListings || recentListings.length, icon: Building2, color: 'text-purple-600' },
            ].map((stat, index) => (
              <div key={index} className="bg-white rounded-2xl p-6 shadow-sm">
                <stat.icon className={`w-8 h-8 ${stat.color} mb-3`} />
                <div className="text-2xl md:text-3xl font-bold text-gray-900">{stat.value}</div>
                <div className="text-sm text-gray-500">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
      
      {/* Features Section */}
      <section className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Why Choose ResQ-Food?
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              We make it easy to find and rescue surplus food while making a positive impact.
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <div key={index} className="bg-white rounded-2xl p-8 shadow-sm hover:shadow-md transition-shadow">
                <div className="w-14 h-14 bg-primary-100 rounded-xl flex items-center justify-center mb-6">
                  <feature.icon className="w-7 h-7 text-primary-600" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">{feature.title}</h3>
                <p className="text-gray-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      
      {/* Recent Listings */}
      {recentListings.length > 0 && (
        <section className="py-16 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900">
                Available Now
              </h2>
              <Link
                to="/listings"
                className="flex items-center gap-1 text-primary-600 font-medium hover:text-primary-700"
              >
                View All
                <ChevronRight className="w-5 h-5" />
              </Link>
            </div>
            
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {recentListings.map((listing) => (
                <Link
                  key={listing._id}
                  to={`/listings/${listing._id}`}
                  className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all"
                >
                  <div className="aspect-video bg-gray-100 relative">
                    {listing.imageUrl ? (
                      <img
                        src={listing.imageUrl}
                        alt={listing.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-4xl">
                        {getCategoryIcon(listing.category)}
                      </div>
                    )}
                    <div className="absolute top-3 left-3">
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                        listing.isFree 
                          ? 'bg-green-500 text-white' 
                          : 'bg-white text-gray-900'
                      }`}>
                        {formatPrice(listing.price)}
                      </span>
                    </div>
                  </div>
                  
                  <div className="p-5">
                    <h3 className="font-semibold text-gray-900 mb-1">{listing.title}</h3>
                    <p className="text-sm text-gray-500 mb-3">
                      {listing.vendor?.businessName || listing.vendor?.name}
                    </p>
                    
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">
                        {listing.quantity} {listing.unit}
                      </span>
                      <span className="text-orange-600 font-medium">
                        {formatTimeRemaining(listing.expiryTime)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
      
      {/* How It Works */}
      <section className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              How It Works
            </h2>
            <p className="text-lg text-gray-600">
              Rescuing food is as easy as 1-2-3
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            {howItWorks.map((item) => (
              <div key={item.step} className="text-center">
                <div className="w-16 h-16 bg-primary-600 text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-6">
                  {item.step}
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-gray-600">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      
      {/* CTA Section */}
      <section className="py-16 bg-gradient-to-r from-primary-600 to-primary-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
            Ready to Make a Difference?
          </h2>
          <p className="text-lg text-primary-100 mb-8 max-w-2xl mx-auto">
            Join our community today. Whether you have surplus food or looking for affordable meals, 
            there's a place for you.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/register?role=vendor"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white text-primary-700 rounded-xl font-semibold hover:bg-primary-50 transition-colors"
            >
              <Building2 className="w-5 h-5" />
              Register as Vendor
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary-500 text-white rounded-xl font-semibold hover:bg-primary-400 transition-colors border border-primary-400"
            >
              <Users className="w-5 h-5" />
              Sign Up as User
            </Link>
          </div>
        </div>
      </section>
      
      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 bg-primary-600 rounded-xl flex items-center justify-center">
                <Leaf className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-white">ResQ-Food</span>
            </div>
            
            <div className="flex gap-8 text-sm">
              <Link to="/map" className="hover:text-white transition-colors">Map</Link>
              <Link to="/listings" className="hover:text-white transition-colors">Browse</Link>
              <Link to="/impact" className="hover:text-white transition-colors">Impact</Link>
              <Link to="/register" className="hover:text-white transition-colors">Join Us</Link>
            </div>
            
            <p className="text-sm">
              © 2026 ResQ-Food
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
