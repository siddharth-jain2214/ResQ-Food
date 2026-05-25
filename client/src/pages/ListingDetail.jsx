import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  MapPin, Clock, User, Phone, Mail, Loader2,
  ArrowLeft, ShoppingBag, Minus, Plus
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import toast from 'react-hot-toast';
import api from '../utils/api';
import useAuthStore from '../store/authStore';
import { formatTimeRemaining, formatPrice, getCategoryIcon } from '../utils/helpers';

const ListingDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuthStore();
  
  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [claimQuantity, setClaimQuantity] = useState(1);
  const [showClaimModal, setShowClaimModal] = useState(false);

  useEffect(() => {
    fetchListing();
  }, [id]);

  const fetchListing = async () => {
    try {
      const response = await api.get(`/listings/${id}`);
      setListing(response.data);
      setClaimQuantity(1);
    } catch (error) {
      toast.error('Listing not found');
      navigate('/listings');
    } finally {
      setLoading(false);
    }
  };

  const handleClaim = async () => {
    if (!isAuthenticated) {
      toast.error('Please login to claim food');
      navigate('/login');
      return;
    }

    if (listing.vendor._id === user._id) {
      toast.error('You cannot claim your own listing');
      return;
    }

    setClaiming(true);
    
    try {
      const response = await api.post('/claims', {
        listingId: listing._id,
        quantity: claimQuantity
      });
      
      toast.success(response.data.message || `Reserved ${claimQuantity} ${listing.unit}! Pick up within 1 hour.`);
      setShowClaimModal(false);
      navigate('/my-claims');
    } catch (error) {
      const errorMsg = error.response?.data?.message || 'Failed to claim';
      toast.error(errorMsg);
      setShowClaimModal(false);
      
      // If user has existing reservation, redirect to My Claims
      if (error.response?.data?.hasExistingReservation) {
        setTimeout(() => {
          if (confirm('Would you like to view your active reservation?')) {
            navigate('/my-claims');
          }
        }, 500);
      }
    } finally {
      setClaiming(false);
    }
  };

  const incrementQuantity = () => {
    if (claimQuantity < listing.quantity) {
      setClaimQuantity(prev => prev + 1);
    }
  };

  const decrementQuantity = () => {
    if (claimQuantity > 1) {
      setClaimQuantity(prev => prev - 1);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  if (!listing) {
    return null;
  }

  const isExpired = new Date() > new Date(listing.expiryTime);
  const isOwner = user && listing.vendor._id === user._id;
  const isAdmin = user?.role === 'admin';
  const canClaim = !isExpired && listing.quantity > 0 && listing.status === 'live' && !isOwner && !isAdmin;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Back Button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
      >
        <ArrowLeft className="w-5 h-5" />
        Back
      </button>

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        {/* Image */}
        <div className="aspect-video bg-gray-100 relative">
          {listing.imageUrl ? (
            <img
              src={listing.imageUrl}
              alt={listing.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-8xl">
              {getCategoryIcon(listing.category)}
            </div>
          )}
          
          {/* Status Badge */}
          <div className="absolute top-4 left-4 flex gap-2">
            <span className={`px-4 py-2 rounded-full text-sm font-semibold ${
              listing.isFree 
                ? 'bg-green-500 text-white' 
                : 'bg-white text-gray-900 shadow'
            }`}>
              {formatPrice(listing.price)}
            </span>
            
            {listing.isVegetarian && (
              <span className="px-3 py-2 bg-green-100 text-green-700 rounded-full text-sm font-medium">
                🌱 Veg
              </span>
            )}
          </div>

          {/* Time Remaining */}
          <div className="absolute top-4 right-4">
            <span className={`px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1 ${
              isExpired ? 'bg-red-500 text-white' : 'bg-orange-500 text-white'
            }`}>
              <Clock className="w-4 h-4" />
              {isExpired ? 'Expired' : formatTimeRemaining(listing.expiryTime)}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-2">{listing.title}</h1>
              <p className="text-gray-500">
                {listing.quantity} {listing.unit} available
              </p>
            </div>
            
            {listing.originalPrice > listing.price && (
              <div className="text-right">
                <p className="text-sm text-gray-400 line-through">₹{listing.originalPrice}</p>
                <p className="text-lg font-bold text-green-600">
                  {Math.round((1 - listing.price / listing.originalPrice) * 100)}% OFF
                </p>
              </div>
            )}
          </div>

          {listing.description && (
            <p className="text-gray-600 mb-6">{listing.description}</p>
          )}

          {/* Vendor Info */}
          <div className="bg-gray-50 rounded-xl p-4 mb-6">
            <h3 className="font-semibold text-gray-900 mb-3">Pickup From</h3>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-gray-600">
                <User className="w-4 h-4" />
                <span>{listing.vendor.businessName || listing.vendor.name}</span>
              </div>
              {listing.vendor.phone && (
                <div className="flex items-center gap-2 text-gray-600">
                  <Phone className="w-4 h-4" />
                  <span>{listing.vendor.phone}</span>
                </div>
              )}
              {listing.vendor.email && (
                <div className="flex items-center gap-2 text-gray-600">
                  <Mail className="w-4 h-4" />
                  <span>{listing.vendor.email}</span>
                </div>
              )}
              <div className="flex items-start gap-2 text-gray-600">
                <MapPin className="w-4 h-4 mt-0.5" />
                <span>{listing.location.address}</span>
              </div>
            </div>
          </div>

          {/* Map */}
          {listing.location.coordinates[0] !== 0 && (
            <div className="h-48 rounded-xl overflow-hidden mb-6">
              <MapContainer
                center={[listing.location.coordinates[1], listing.location.coordinates[0]]}
                zoom={15}
                style={{ height: '100%', width: '100%' }}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; OpenStreetMap'
                />
                <Marker position={[listing.location.coordinates[1], listing.location.coordinates[0]]}>
                  <Popup>{listing.title}</Popup>
                </Marker>
              </MapContainer>
            </div>
          )}

          {/* Claim Button */}
          {canClaim && (
            <button
              onClick={() => setShowClaimModal(true)}
              className="w-full py-4 bg-primary-600 text-white rounded-xl font-semibold hover:bg-primary-700 transition-colors flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-5 h-5" />
              Reserve This Food
            </button>
          )}

          {isExpired && (
            <div className="w-full py-4 bg-gray-100 text-gray-500 rounded-xl text-center font-medium">
              This listing has expired
            </div>
          )}

          {listing.quantity <= 0 && !isExpired && (
            <div className="w-full py-4 bg-orange-100 text-orange-600 rounded-xl text-center font-medium">
              All items have been reserved
            </div>
          )}

          {isOwner && (
            <div className="w-full py-4 bg-blue-100 text-blue-600 rounded-xl text-center font-medium">
              This is your listing
            </div>
          )}

          {isAdmin && (
            <div className="w-full py-4 bg-purple-100 text-purple-600 rounded-xl text-center font-medium">
              Admin accounts cannot claim food
            </div>
          )}
        </div>
      </div>

      {/* Claim Modal */}
      {showClaimModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Reserve Food</h2>
            
            <div className="mb-6">
              <p className="text-gray-600 mb-4">
                How many {listing.unit} do you want to reserve?
              </p>
              
              <div className="flex items-center justify-center gap-4">
                <button
                  onClick={decrementQuantity}
                  disabled={claimQuantity <= 1}
                  className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 disabled:opacity-50"
                >
                  <Minus className="w-5 h-5" />
                </button>
                
                <span className="text-3xl font-bold text-gray-900 w-16 text-center">
                  {claimQuantity}
                </span>
                
                <button
                  onClick={incrementQuantity}
                  disabled={claimQuantity >= listing.quantity}
                  className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 disabled:opacity-50"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
              
              <p className="text-center text-sm text-gray-500 mt-2">
                {listing.quantity} {listing.unit} available
              </p>
            </div>

            <div className="bg-gray-50 rounded-xl p-4 mb-6">
              <div className="flex justify-between mb-2">
                <span className="text-gray-600">Price per {listing.unit}</span>
                <span className="font-medium">{formatPrice(listing.price)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span className="text-primary-600">
                  {listing.isFree ? 'FREE' : `₹${listing.price * claimQuantity}`}
                </span>
              </div>
            </div>

            <div className="bg-orange-50 rounded-xl p-4 mb-6">
              <p className="text-sm text-orange-700">
                ⏰ You'll have <strong>1 hour</strong> to pick up after reserving. 
                If not picked up, the reservation will be cancelled automatically.
              </p>
              <p className="text-xs text-orange-600 mt-2">
                ⚠️ Note: You can only have one active reservation at a time.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowClaimModal(false)}
                className="flex-1 py-3 border border-gray-300 rounded-xl font-medium hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleClaim}
                disabled={claiming}
                className="flex-1 py-3 bg-primary-600 text-white rounded-xl font-semibold hover:bg-primary-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {claiming ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Reserving...
                  </>
                ) : (
                  'Confirm Reservation'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ListingDetail;
