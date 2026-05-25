import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Plus, Clock, MapPin, Loader2, Trash2, 
  Package, CheckCircle, Users, Eye, History
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { formatPrice, formatTimeRemaining, getCategoryIcon } from '../utils/helpers';

const MyListings = () => {
  const [listings, setListings] = useState([]);
  const [pendingClaims, setPendingClaims] = useState([]);
  const [completedClaims, setCompletedClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('active');
  const [deleting, setDeleting] = useState(null);
  const [completing, setCompleting] = useState(null);

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch listings based on tab
      const listingsRes = await api.get(`/listings/my-listings?status=${activeTab}`);
      setListings(listingsRes.data);
      
      // Fetch pending claims (as seller) for active tab
      if (activeTab === 'active') {
        const claimsRes = await api.get('/claims?as=seller&status=active');
        setPendingClaims(claimsRes.data);
        setCompletedClaims([]);
      } 
      // Fetch completed claims (as seller) for completed/history tab
      else if (activeTab === 'completed') {
        const historyRes = await api.get('/claims?as=seller&status=history');
        setCompletedClaims(historyRes.data);
        setPendingClaims([]);
      } else {
        setPendingClaims([]);
        setCompletedClaims([]);
      }
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (listingId) => {
    if (!confirm('Delete this listing permanently?')) return;
    
    setDeleting(listingId);
    try {
      await api.delete(`/listings/${listingId}`);
      toast.success('Listing deleted');
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete');
    } finally {
      setDeleting(null);
    }
  };

  const handleTakeDown = async (listingId) => {
    if (!confirm('Take down this listing? (Food no longer available)')) return;
    
    setDeleting(listingId);
    try {
      await api.put(`/listings/${listingId}`, { status: 'cancelled' });
      toast.success('Listing taken down');
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to take down');
    } finally {
      setDeleting(null);
    }
  };

  const handleMarkPickedUp = async (claimId) => {
    if (!confirm('Confirm that the buyer has picked up the food?')) return;
    
    setCompleting(claimId);
    try {
      await api.put(`/claims/${claimId}/complete`);
      toast.success('Marked as picked up!');
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to complete');
    } finally {
      setCompleting(null);
    }
  };

  const handleCancelClaim = async (claimId) => {
    if (!confirm('Cancel this reservation? The food will be available again.')) return;
    
    try {
      await api.put(`/claims/${claimId}/cancel`);
      toast.success('Reservation cancelled');
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to cancel');
    }
  };

  const getTimeRemaining = (expiryTime) => {
    const now = new Date();
    const expiry = new Date(expiryTime);
    const diff = expiry - now;
    
    if (diff <= 0) return 'Expired';
    
    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${minutes}m`;
    
    const hours = Math.floor(minutes / 60);
    return `${hours}h ${minutes % 60}m`;
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Listings</h1>
        <Link
          to="/create-listing"
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700"
        >
          <Plus className="w-5 h-5" />
          Post Food
        </Link>
      </div>

      {/* Pending Claims Section - Active Tab */}
      {activeTab === 'active' && pendingClaims.length > 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Users className="w-5 h-5 text-orange-500" />
            Pending Pickups ({pendingClaims.length})
          </h2>
          
          <div className="space-y-3">
            {pendingClaims.map((claim) => (
              <div
                key={claim._id}
                className="bg-orange-50 border border-orange-200 rounded-xl p-4"
              >
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="font-semibold text-gray-900">{claim.listing?.title}</h3>
                    <p className="text-sm text-gray-600">
                      {claim.quantityClaimed} {claim.listing?.unit} reserved by <strong>{claim.claimant?.name}</strong>
                    </p>
                    {claim.claimant?.phone && (
                      <p className="text-sm text-gray-600">
                        📞 <a href={`tel:${claim.claimant.phone}`} className="text-primary-600">{claim.claimant.phone}</a>
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-sm text-orange-600 font-medium">
                      ⏰ {getTimeRemaining(claim.reservationExpiry)} left
                    </span>
                    <p className="text-xs text-gray-500 mt-1">
                      Code: <strong>{claim.pickupCode}</strong>
                    </p>
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <button
                    onClick={() => handleMarkPickedUp(claim._id)}
                    disabled={completing === claim._id}
                    className="flex-1 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {completing === claim._id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle className="w-4 h-4" />
                    )}
                    Mark Picked Up
                  </button>
                  <button
                    onClick={() => handleCancelClaim(claim._id)}
                    className="px-4 py-2 border border-gray-300 text-gray-600 rounded-lg font-medium hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Completed Claims History - Completed Tab */}
      {activeTab === 'completed' && completedClaims.length > 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <History className="w-5 h-5 text-green-500" />
            Pickup History ({completedClaims.length})
          </h2>
          
          <div className="space-y-3">
            {completedClaims.map((claim) => (
              <div
                key={claim._id}
                className={`rounded-xl p-4 border ${
                  claim.status === 'completed' 
                    ? 'bg-green-50 border-green-200' 
                    : claim.status === 'cancelled'
                    ? 'bg-gray-50 border-gray-200'
                    : 'bg-red-50 border-red-200'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-gray-900">{claim.listing?.title}</h3>
                    <p className="text-sm text-gray-600">
                      {claim.quantityClaimed} {claim.listing?.unit} • {claim.claimant?.name}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {claim.completedAt ? formatDate(claim.completedAt) : formatDate(claim.createdAt)}
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                    claim.status === 'completed' 
                      ? 'bg-green-100 text-green-700' 
                      : claim.status === 'cancelled'
                      ? 'bg-gray-100 text-gray-600'
                      : 'bg-red-100 text-red-600'
                  }`}>
                    {claim.status === 'completed' ? '✓ Picked Up' : 
                     claim.status === 'cancelled' ? 'Cancelled' : 'Expired'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setActiveTab('active')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            activeTab === 'active'
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          Active
        </button>
        <button
          onClick={() => setActiveTab('completed')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            activeTab === 'completed'
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          Completed
        </button>
        <button
          onClick={() => setActiveTab('expired')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            activeTab === 'expired'
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          Expired
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
        </div>
      ) : listings.length === 0 && (activeTab !== 'completed' || completedClaims.length === 0) ? (
        <div className="text-center py-12 bg-gray-50 rounded-2xl">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            No {activeTab} listings
          </h3>
          <p className="text-gray-500 mb-4">
            {activeTab === 'active' 
              ? 'Post your surplus food to help reduce waste!' 
              : `Your ${activeTab} listings will appear here`}
          </p>
          {activeTab === 'active' && (
            <Link
              to="/create-listing"
              className="inline-flex items-center gap-2 px-6 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700"
            >
              <Plus className="w-5 h-5" />
              Post Food
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {listings.length > 0 && (
            <h3 className="text-md font-medium text-gray-700">
              {activeTab === 'active' ? 'Your Active Listings' : 
               activeTab === 'completed' ? 'Completed/Reserved Listings' : 'Expired Listings'}
            </h3>
          )}
          {listings.map((listing) => {
            const isExpired = new Date() > new Date(listing.expiryTime);
            
            return (
              <div
                key={listing._id}
                className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100"
              >
                <div className="flex">
                  {/* Image */}
                  <div className="w-32 h-32 bg-gray-100 flex-shrink-0">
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
                  </div>

                  {/* Content */}
                  <div className="flex-1 p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <Link 
                          to={`/listings/${listing._id}`}
                          className="font-semibold text-gray-900 hover:text-primary-600"
                        >
                          {listing.title}
                        </Link>
                        <p className="text-sm text-gray-500">
                          {listing.quantity} {listing.unit} • {formatPrice(listing.price)}
                        </p>
                      </div>
                      
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                        listing.status === 'live' && !isExpired
                          ? 'bg-green-100 text-green-700'
                          : listing.status === 'completed'
                          ? 'bg-blue-100 text-blue-700'
                          : listing.status === 'reserved'
                          ? 'bg-orange-100 text-orange-700'
                          : 'bg-gray-100 text-gray-600'
                      }`}>
                        {listing.status === 'live' && isExpired ? 'Expired' : 
                         listing.status === 'reserved' ? 'Pending Pickup' :
                         listing.status === 'completed' ? 'Completed' : listing.status}
                      </span>
                    </div>

                    <div className="text-sm text-gray-600 space-y-1 mb-3">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        <span>
                          {isExpired ? 'Expired' : `Expires ${formatTimeRemaining(listing.expiryTime)}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4" />
                        <span className="truncate">{listing.location?.address}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4" />
                        <span>{listing.viewCount || 0} views</span>
                        {listing.claimCount > 0 && (
                          <span className="text-primary-600">• {listing.claimCount} claims</span>
                        )}
                        {listing.completedCount > 0 && (
                          <span className="text-green-600">• {listing.completedCount} picked up</span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    {activeTab === 'active' && !isExpired && (
                      <div className="flex gap-3">
                        <button
                          onClick={() => handleTakeDown(listing._id)}
                          disabled={deleting === listing._id}
                          className="text-sm text-orange-600 hover:text-orange-700 font-medium flex items-center gap-1"
                        >
                          Take Down
                        </button>
                        <button
                          onClick={() => handleDelete(listing._id)}
                          disabled={deleting === listing._id}
                          className="text-sm text-red-600 hover:text-red-700 font-medium flex items-center gap-1"
                        >
                          {deleting === listing._id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyListings;
