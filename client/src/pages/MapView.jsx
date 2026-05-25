import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { Loader2, Navigation, RefreshCw } from 'lucide-react';
import L from 'leaflet';
import toast from 'react-hot-toast';
import api from '../utils/api';
import useAuthStore from '../store/authStore';
import { formatPrice, formatTimeRemaining, getCategoryIcon } from '../utils/helpers';
import { getSocket } from '../utils/socket';

// Fix for default marker icons in React-Leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Custom marker icon
const createCustomIcon = (category) => {
  const emoji = getCategoryIcon(category);
  return L.divIcon({
    html: `<div style="font-size: 24px; background: white; border-radius: 50%; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.2);">${emoji}</div>`,
    className: 'custom-marker',
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -40]
  });
};

// Component to handle map center updates
const MapController = ({ center }) => {
  const map = useMap();
  
  useEffect(() => {
    if (center) {
      map.setView(center, 13);
    }
  }, [center, map]);
  
  return null;
};

const MapView = () => {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState(null);
  const [gettingLocation, setGettingLocation] = useState(false);
  const { user } = useAuthStore();
  
  // Default center (Delhi)
  const defaultCenter = [28.6139, 77.2090];

  useEffect(() => {
    fetchListings();
    
    // Real-time updates via Socket.io
    const socket = getSocket();
    if (socket) {
      socket.on('new-listing', () => fetchListings());
      socket.on('listing-updated', () => fetchListings());
      socket.on('listing-deleted', () => fetchListings());
      socket.on('claim-created', () => fetchListings());
      socket.on('claim-completed', () => fetchListings());
      socket.on('claim-cancelled', () => fetchListings());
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
  }, []);

  const fetchListings = async () => {
    setLoading(true);
    try {
      const response = await api.get('/listings/map');
      setListings(response.data);
    } catch (error) {
      toast.error('Failed to load map data');
    } finally {
      setLoading(false);
    }
  };

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation not supported');
      return;
    }

    setGettingLocation(true);
    
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setUserLocation([latitude, longitude]);
        toast.success('Location found!');
        setGettingLocation(false);
      },
      (error) => {
        toast.error('Could not get your location');
        setGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-64px)] relative">
      {/* Controls */}
      <div className="absolute top-4 left-4 z-[1000] flex gap-2">
        <button
          onClick={getCurrentLocation}
          disabled={gettingLocation}
          className="px-4 py-2 bg-white rounded-lg shadow-md font-medium flex items-center gap-2 hover:bg-gray-50"
        >
          {gettingLocation ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Navigation className="w-5 h-5" />
          )}
          My Location
        </button>
        
        <button
          onClick={fetchListings}
          className="px-4 py-2 bg-white rounded-lg shadow-md font-medium flex items-center gap-2 hover:bg-gray-50"
        >
          <RefreshCw className="w-5 h-5" />
          Refresh
        </button>
      </div>

      {/* Listing Count */}
      <div className="absolute top-4 right-4 z-[1000] px-4 py-2 bg-white rounded-lg shadow-md">
        <span className="font-medium text-gray-900">{listings.length}</span>
        <span className="text-gray-500 ml-1">listings available</span>
      </div>

      {/* Map */}
      <MapContainer
        center={userLocation || defaultCenter}
        zoom={12}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        
        <MapController center={userLocation} />

        {/* User Location Marker */}
        {userLocation && (
          <Marker 
            position={userLocation}
            icon={L.divIcon({
              html: `<div style="width: 20px; height: 20px; background: #3b82f6; border: 3px solid white; border-radius: 50%; box-shadow: 0 2px 8px rgba(0,0,0,0.3);"></div>`,
              className: 'user-marker',
              iconSize: [20, 20],
              iconAnchor: [10, 10]
            })}
          >
            <Popup>
              <strong>You are here</strong>
            </Popup>
          </Marker>
        )}

        {/* Food Listing Markers */}
        {listings.map((listing) => {
          if (!listing.location?.coordinates || 
              listing.location.coordinates[0] === 0 || 
              listing.location.coordinates[1] === 0) {
            return null;
          }

          return (
            <Marker
              key={listing._id}
              position={[listing.location.coordinates[1], listing.location.coordinates[0]]}
              icon={createCustomIcon(listing.category)}
            >
              <Popup>
                <div className="min-w-[200px]">
                  <h3 className="font-semibold text-gray-900 mb-1">{listing.title}</h3>
                  <p className="text-sm text-gray-500 mb-2">
                    {listing.vendor?.businessName || listing.vendor?.name}
                  </p>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium">
                      {listing.quantity} {listing.unit}
                    </span>
                    <span className={`px-2 py-1 rounded text-sm font-medium ${
                      listing.isFree ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                    }`}>
                      {formatPrice(listing.price)}
                    </span>
                  </div>
                  <p className="text-xs text-orange-600 mb-3">
                    ⏰ {formatTimeRemaining(listing.expiryTime)}
                  </p>
                  <Link
                    to={`/listings/${listing._id}`}
                    className="block w-full py-2 bg-primary-600 text-white text-center rounded-lg text-sm font-medium hover:bg-primary-700"
                  >
                    View Details
                  </Link>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* No Listings Message */}
      {listings.length === 0 && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-[1000] bg-white px-6 py-4 rounded-xl shadow-lg text-center">
          <p className="text-gray-600 mb-2">No food available right now</p>
          {user?.role === 'vendor' ? (
            <Link
              to="/create-listing"
              className="text-primary-600 font-medium hover:text-primary-700"
            >
              Be the first to post!
            </Link>
          ) : (
            <p className="text-sm text-gray-500">Check back later for new listings</p>
          )}
        </div>
      )}
    </div>
  );
};

export default MapView;
