import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Package, ShoppingBag, Plus, Clock, 
  Loader2, ArrowRight, Leaf, Users
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import useAuthStore from '../store/authStore';
import { formatPrice, formatTimeRemaining, getCategoryIcon } from '../utils/helpers';

const Dashboard = () => {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [myListings, setMyListings] = useState([]);
  const [myClaims, setMyClaims] = useState([]);
  const [pendingClaims, setPendingClaims] = useState([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    // Admin doesn't need this data
    if (user?.role === 'admin') {
      setLoading(false);
      return;
    }
    
    setLoading(true);
    try {
      const isVendor = user?.role === 'vendor';
      
      const promises = [
        api.get('/claims?as=buyer&status=active')
      ];
      
      if (isVendor) {
        promises.push(api.get('/listings/my-listings?status=active'));
        promises.push(api.get('/claims?as=seller&status=active'));
      }
      
      const results = await Promise.all(promises);
      
      setMyClaims(results[0].data.slice(0, 3));
      
      if (isVendor) {
        setMyListings(results[1].data.slice(0, 3));
        setPendingClaims(results[2].data.slice(0, 3));
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkPickedUp = async (claimId) => {
    try {
      await api.put(`/claims/${claimId}/complete`);
      toast.success('Marked as picked up!');
      fetchDashboardData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to complete pickup');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      {/* Welcome */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome, {user?.name}! 👋
        </h1>
        <p className="text-gray-500">Here's what's happening with your account</p>
      </div>

      {/* Quick Stats */}
      {user?.role === 'admin' ? (
        <div className="bg-purple-50 rounded-xl p-6 mb-8 text-center">
          <h2 className="text-lg font-semibold text-purple-900 mb-2">Admin Account</h2>
          <p className="text-purple-700">Use the Admin Panel to manage users, listings, and view platform statistics.</p>
        </div>
      ) : (
        <div className={`grid ${user?.role === 'vendor' ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-2'} gap-4 mb-8`}>
          {user?.role === 'vendor' && (
            <div className="bg-white rounded-xl p-4 shadow-sm">
              <Package className="w-8 h-8 text-primary-600 mb-2" />
              <p className="text-2xl font-bold text-gray-900">{myListings.length}</p>
              <p className="text-sm text-gray-500">Active Listings</p>
            </div>
          )}
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <ShoppingBag className="w-8 h-8 text-orange-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900">{myClaims.length}</p>
            <p className="text-sm text-gray-500">Active Pickups</p>
          </div>
          {user?.role === 'vendor' && (
            <div className="bg-white rounded-xl p-4 shadow-sm">
              <Users className="w-8 h-8 text-blue-500 mb-2" />
              <p className="text-2xl font-bold text-gray-900">{pendingClaims.length}</p>
              <p className="text-sm text-gray-500">Pending Claims</p>
            </div>
          )}
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <Leaf className="w-8 h-8 text-green-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900">{user?.totalMealsProvided || 0}</p>
            <p className="text-sm text-gray-500">Meals Saved</p>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      {user?.role !== 'admin' && (
        <div className="grid md:grid-cols-2 gap-4 mb-8">
          {user?.role === 'vendor' && (
            <Link
              to="/create-listing"
              className="flex items-center gap-4 p-4 bg-primary-50 rounded-xl hover:bg-primary-100 transition-colors"
            >
              <div className="w-12 h-12 bg-primary-600 rounded-xl flex items-center justify-center">
                <Plus className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Post Surplus Food</h3>
                <p className="text-sm text-gray-500">Share your extra food with others</p>
              </div>
            </Link>
          )}
          
          <Link
            to="/listings"
            className="flex items-center gap-4 p-4 bg-orange-50 rounded-xl hover:bg-orange-100 transition-colors"
          >
            <div className="w-12 h-12 bg-orange-500 rounded-xl flex items-center justify-center">
              <ShoppingBag className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Browse Food</h3>
              <p className="text-sm text-gray-500">Find available food near you</p>
            </div>
          </Link>
        </div>
      )}

      {/* Admin Quick Action */}
      {user?.role === 'admin' && (
        <div className="mb-8">
          <Link
            to="/admin"
            className="flex items-center gap-4 p-4 bg-purple-50 rounded-xl hover:bg-purple-100 transition-colors"
          >
            <div className="w-12 h-12 bg-purple-600 rounded-xl flex items-center justify-center">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Admin Panel</h3>
              <p className="text-sm text-gray-500">Manage users, listings, and platform</p>
            </div>
          </Link>
        </div>
      )}

      {/* Pending Claims (As Seller) - Vendors Only */}
      {user?.role === 'vendor' && pendingClaims.length > 0 && (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Pending Pickups (Buyers waiting)
            </h2>
            <Link to="/my-listings" className="text-primary-600 text-sm font-medium flex items-center gap-1">
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          
          <div className="space-y-3">
            {pendingClaims.map((claim) => (
              <div key={claim._id} className="bg-orange-50 border border-orange-200 rounded-xl p-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="font-medium text-gray-900">{claim.listing?.title}</h3>
                    <p className="text-sm text-gray-600">
                      {claim.quantityClaimed} {claim.listing?.unit} • {claim.claimant?.name}
                    </p>
                    <p className="text-xs text-gray-500">Code: {claim.pickupCode}</p>
                  </div>
                  <button
                    onClick={() => handleMarkPickedUp(claim._id)}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700"
                  >
                    Mark Picked Up
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* My Active Pickups (As Buyer) - Not for Admin */}
      {user?.role !== 'admin' && myClaims.length > 0 && (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Your Active Pickups
            </h2>
            <Link to="/my-claims" className="text-primary-600 text-sm font-medium flex items-center gap-1">
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          
          <div className="grid md:grid-cols-3 gap-4">
            {myClaims.map((claim) => (
              <div key={claim._id} className="bg-white rounded-xl shadow-sm p-4 border border-gray-100">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center text-2xl">
                    {getCategoryIcon(claim.listing?.category)}
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900">{claim.listing?.title}</h3>
                    <p className="text-sm text-gray-500">{claim.vendor?.businessName || claim.vendor?.name}</p>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">
                    {claim.quantityClaimed} {claim.listing?.unit}
                  </span>
                  <span className="text-sm text-orange-600 font-medium flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {formatTimeRemaining(claim.reservationExpiry)}
                  </span>
                </div>
                <div className="mt-2 p-2 bg-primary-50 rounded-lg text-center">
                  <p className="text-xs text-primary-600">Pickup Code</p>
                  <p className="text-lg font-bold text-primary-700">{claim.pickupCode}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* My Active Listings - Vendors Only */}
      {user?.role === 'vendor' && myListings.length > 0 && (
        <div>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Your Active Listings
            </h2>
            <Link to="/my-listings" className="text-primary-600 text-sm font-medium flex items-center gap-1">
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          
          <div className="grid md:grid-cols-3 gap-4">
            {myListings.map((listing) => (
              <Link
                key={listing._id}
                to={`/listings/${listing._id}`}
                className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100 hover:shadow-md transition-shadow"
              >
                <div className="h-32 bg-gray-100 flex items-center justify-center text-4xl">
                  {listing.imageUrl ? (
                    <img src={listing.imageUrl} alt={listing.title} className="w-full h-full object-cover" />
                  ) : (
                    getCategoryIcon(listing.category)
                  )}
                </div>
                <div className="p-4">
                  <h3 className="font-medium text-gray-900 mb-1">{listing.title}</h3>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-500">{listing.quantity} {listing.unit}</span>
                    <span className="font-medium text-primary-600">{formatPrice(listing.price)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Empty State - Not for Admin */}
      {user?.role !== 'admin' && myListings.length === 0 && myClaims.length === 0 && pendingClaims.length === 0 && (
        <div className="text-center py-12 bg-gray-50 rounded-2xl">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Get Started!</h3>
          <p className="text-gray-500 mb-4">
            {user?.role === 'vendor'
              ? 'Post your surplus food or browse available listings'
              : 'Browse available food listings near you'}
          </p>
          <div className="flex gap-4 justify-center">
            {user?.role === 'vendor' && (
              <Link
                to="/create-listing"
                className="px-6 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700"
              >
                Post Food
              </Link>
            )}
            <Link
              to="/listings"
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50"
            >
              Browse
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
