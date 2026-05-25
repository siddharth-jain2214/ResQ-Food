import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Clock, MapPin, Phone, User, Loader2, 
  CheckCircle, XCircle, AlertCircle, Package
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { formatPrice, getCategoryIcon } from '../utils/helpers';

const MyClaims = () => {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('active');
  const [cancelling, setCancelling] = useState(null);

  useEffect(() => {
    fetchClaims();
  }, [activeTab]);

  const fetchClaims = async () => {
    setLoading(true);
    try {
      const status = activeTab === 'active' ? 'active' : 'history';
      const response = await api.get(`/claims?as=buyer&status=${status}`);
      setClaims(response.data);
    } catch (error) {
      toast.error('Failed to fetch your reservations');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (claimId) => {
    if (!confirm('Are you sure you want to cancel this reservation?')) return;
    
    setCancelling(claimId);
    try {
      await api.put(`/claims/${claimId}/cancel`);
      toast.success('Reservation cancelled');
      fetchClaims();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to cancel');
    } finally {
      setCancelling(null);
    }
  };

  const getTimeRemaining = (expiryTime) => {
    const now = new Date();
    const expiry = new Date(expiryTime);
    const diff = expiry - now;
    
    if (diff <= 0) return 'Expired';
    
    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${minutes} min left`;
    
    const hours = Math.floor(minutes / 60);
    return `${hours}h ${minutes % 60}m left`;
  };

  const getStatusBadge = (claim) => {
    const isExpired = new Date() > new Date(claim.reservationExpiry);
    
    if (claim.status === 'completed') {
      return (
        <span className="flex items-center gap-1 px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium">
          <CheckCircle className="w-4 h-4" />
          Picked Up
        </span>
      );
    }
    
    if (claim.status === 'cancelled') {
      return (
        <span className="flex items-center gap-1 px-3 py-1 bg-gray-100 text-gray-600 rounded-full text-sm font-medium">
          <XCircle className="w-4 h-4" />
          Cancelled
        </span>
      );
    }
    
    if (claim.status === 'expired' || isExpired) {
      return (
        <span className="flex items-center gap-1 px-3 py-1 bg-red-100 text-red-600 rounded-full text-sm font-medium">
          <AlertCircle className="w-4 h-4" />
          Expired
        </span>
      );
    }
    
    return (
      <span className="flex items-center gap-1 px-3 py-1 bg-orange-100 text-orange-600 rounded-full text-sm font-medium">
        <Clock className="w-4 h-4" />
        {getTimeRemaining(claim.reservationExpiry)}
      </span>
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">My Reservations</h1>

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
          Active Pickups
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            activeTab === 'history'
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          History
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
        </div>
      ) : claims.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-2xl">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            {activeTab === 'active' ? 'No active reservations' : 'No history yet'}
          </h3>
          <p className="text-gray-500 mb-4">
            {activeTab === 'active' 
              ? 'Browse listings and reserve some food!' 
              : 'Your completed and cancelled reservations will appear here'}
          </p>
          {activeTab === 'active' && (
            <Link
              to="/listings"
              className="inline-block px-6 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700"
            >
              Browse Food
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {claims.map((claim) => {
            const isActive = claim.status === 'reserved' && new Date() < new Date(claim.reservationExpiry);
            
            return (
              <div
                key={claim._id}
                className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100"
              >
                <div className="flex">
                  {/* Image */}
                  <div className="w-32 h-32 bg-gray-100 flex-shrink-0">
                    {claim.listing?.imageUrl ? (
                      <img
                        src={claim.listing.imageUrl}
                        alt={claim.listing.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-4xl">
                        {getCategoryIcon(claim.listing?.category)}
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h3 className="font-semibold text-gray-900">
                          {claim.listing?.title || 'Listing unavailable'}
                        </h3>
                        <p className="text-sm text-gray-500">
                          {claim.quantityClaimed} {claim.listing?.unit} • {formatPrice(claim.listing?.price)}
                        </p>
                      </div>
                      {getStatusBadge(claim)}
                    </div>

                    {/* Vendor Info */}
                    <div className="text-sm text-gray-600 space-y-1 mb-3">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4" />
                        <span>{claim.vendor?.businessName || claim.vendor?.name}</span>
                      </div>
                      {claim.vendor?.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="w-4 h-4" />
                          <a href={`tel:${claim.vendor.phone}`} className="text-primary-600">
                            {claim.vendor.phone}
                          </a>
                        </div>
                      )}
                      {claim.listing?.location?.address && (
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4" />
                          <span className="truncate">{claim.listing.location.address}</span>
                        </div>
                      )}
                    </div>

                    {/* Pickup Code for Active Claims */}
                    {isActive && claim.pickupCode && (
                      <div className="bg-primary-50 rounded-lg p-3 mb-3">
                        <p className="text-xs text-primary-600 mb-1">Show this code to seller:</p>
                        <p className="text-2xl font-bold text-primary-700 tracking-wider">
                          {claim.pickupCode}
                        </p>
                      </div>
                    )}

                    {/* Actions */}
                    {isActive && (
                      <button
                        onClick={() => handleCancel(claim._id)}
                        disabled={cancelling === claim._id}
                        className="text-sm text-red-600 hover:text-red-700 font-medium"
                      >
                        {cancelling === claim._id ? 'Cancelling...' : 'Cancel Reservation'}
                      </button>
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

export default MyClaims;
