import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  MapPin, Clock, IndianRupee, Package, 
  Loader2, Navigation, Image as ImageIcon, X, Upload, Link as LinkIcon, Search
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import toast from 'react-hot-toast';
import api from '../utils/api';

// Component to handle map clicks
const LocationPicker = ({ onLocationSelect, currentPosition }) => {
  useMapEvents({
    click: async (e) => {
      const { lat, lng } = e.latlng;
      
      // Reverse geocode to get address
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
        );
        const data = await response.json();
        onLocationSelect({
          coordinates: [lng, lat],
          address: data.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`
        });
      } catch {
        onLocationSelect({
          coordinates: [lng, lat],
          address: `${lat.toFixed(4)}, ${lng.toFixed(4)}`
        });
      }
    }
  });
  
  return currentPosition ? (
    <Marker position={[currentPosition[1], currentPosition[0]]} />
  ) : null;
};

const CreateListing = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [mapCenter, setMapCenter] = useState([28.6139, 77.2090]); // Default Delhi
  const [imageMode, setImageMode] = useState('search'); // 'upload', 'url', or 'search'
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const fileInputRef = useRef(null);
  
  // Image search states
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchingImages, setSearchingImages] = useState(false);
  
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'meals',
    quantity: 1,
    unit: 'plates',
    originalPrice: '',
    price: '',
    imageUrl: '',
    location: {
      coordinates: [0, 0],
      address: ''
    },
    expiryHours: 2,
    isVegetarian: true
  });

  const categories = [
    { value: 'meals', label: 'Meals', icon: '🍛' },
    { value: 'bakery', label: 'Bakery', icon: '🍞' },
    { value: 'snacks', label: 'Snacks', icon: '🍿' },
    { value: 'fruits', label: 'Fruits', icon: '🍎' },
    { value: 'vegetables', label: 'Vegetables', icon: '🥬' },
    { value: 'beverages', label: 'Beverages', icon: '🥤' },
    { value: 'other', label: 'Other', icon: '📦' }
  ];

  const units = ['plates', 'pieces', 'kg', 'packets', 'liters', 'servings'];

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser');
      return;
    }

    setGettingLocation(true);
    
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await response.json();
          
          const address = data.display_name || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
          
          setFormData(prev => ({
            ...prev,
            location: {
              coordinates: [longitude, latitude],
              address: address
            }
          }));
          
          setMapCenter([latitude, longitude]);
          toast.success('Location detected!');
        } catch (error) {
          setFormData(prev => ({
            ...prev,
            location: {
              coordinates: [longitude, latitude],
              address: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
            }
          }));
        }
        
        setGettingLocation(false);
      },
      (error) => {
        setGettingLocation(false);
        toast.error('Unable to get location. Please select on map or enter manually.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleMapLocationSelect = (location) => {
    setFormData(prev => ({
      ...prev,
      location: {
        coordinates: location.coordinates,
        address: location.address
      }
    }));
    toast.success('Location selected from map!');
  };

  const handleAddressChange = (e) => {
    setFormData(prev => ({
      ...prev,
      location: {
        ...prev.location,
        address: e.target.value
      }
    }));
  };

  // Image upload handler
  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }

    // Show preview
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target.result);
    reader.readAsDataURL(file);

    // Upload to server
    setUploadingImage(true);
    try {
      const formDataUpload = new FormData();
      formDataUpload.append('image', file);

      const response = await api.post('/upload', formDataUpload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setFormData(prev => ({ ...prev, imageUrl: response.data.imageUrl }));
      toast.success('Image uploaded!');
    } catch (error) {
      toast.error('Failed to upload image. You can use URL instead.');
      setImagePreview(null);
    } finally {
      setUploadingImage(false);
    }
  };

  const removeImage = () => {
    setFormData(prev => ({ ...prev, imageUrl: '' }));
    setImagePreview(null);
    setSearchResults([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Search images - using reliable food image sources
  const searchImages = async () => {
    if (!searchQuery.trim()) {
      toast.error('Please enter a search term');
      return;
    }

    setSearchingImages(true);
    setSearchResults([]);

    try {
      const query = searchQuery.toLowerCase().trim();
      
      // Predefined food images from reliable sources (Pexels, Pixabay CDN)
      const foodImageDatabase = {
        // Indian foods
        biryani: [
          'https://images.pexels.com/photos/7394819/pexels-photo-7394819.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/12737656/pexels-photo-12737656.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/9609838/pexels-photo-9609838.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        rice: [
          'https://images.pexels.com/photos/723198/pexels-photo-723198.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1516415/pexels-photo-1516415.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/4110256/pexels-photo-4110256.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        curry: [
          'https://images.pexels.com/photos/2474661/pexels-photo-2474661.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/7625056/pexels-photo-7625056.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/6260921/pexels-photo-6260921.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        roti: [
          'https://images.pexels.com/photos/5409020/pexels-photo-5409020.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/9797029/pexels-photo-9797029.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/6260918/pexels-photo-6260918.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        samosa: [
          'https://images.pexels.com/photos/9609842/pexels-photo-9609842.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/14477877/pexels-photo-14477877.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/8992923/pexels-photo-8992923.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        dal: [
          'https://images.pexels.com/photos/7625182/pexels-photo-7625182.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/6260919/pexels-photo-6260919.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/9797034/pexels-photo-9797034.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        // Common foods
        pizza: [
          'https://images.pexels.com/photos/315755/pexels-photo-315755.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1146760/pexels-photo-1146760.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/2147491/pexels-photo-2147491.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        burger: [
          'https://images.pexels.com/photos/1639557/pexels-photo-1639557.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/2983101/pexels-photo-2983101.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/3616956/pexels-photo-3616956.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        sandwich: [
          'https://images.pexels.com/photos/1647163/pexels-photo-1647163.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1603901/pexels-photo-1603901.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/2097090/pexels-photo-2097090.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        bread: [
          'https://images.pexels.com/photos/1775043/pexels-photo-1775043.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/2135/food-france-morning-breakfast.jpg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/209206/pexels-photo-209206.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        cake: [
          'https://images.pexels.com/photos/291528/pexels-photo-291528.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1721932/pexels-photo-1721932.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1414234/pexels-photo-1414234.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        pastry: [
          'https://images.pexels.com/photos/205961/pexels-photo-205961.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/2693447/pexels-photo-2693447.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1028714/pexels-photo-1028714.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        salad: [
          'https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/2097090/pexels-photo-2097090.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1059905/pexels-photo-1059905.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        fruits: [
          'https://images.pexels.com/photos/1132047/pexels-photo-1132047.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1128678/pexels-photo-1128678.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1300975/pexels-photo-1300975.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        vegetables: [
          'https://images.pexels.com/photos/1656663/pexels-photo-1656663.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/2255935/pexels-photo-2255935.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/2252584/pexels-photo-2252584.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        noodles: [
          'https://images.pexels.com/photos/1279330/pexels-photo-1279330.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/2347311/pexels-photo-2347311.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1907244/pexels-photo-1907244.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        pasta: [
          'https://images.pexels.com/photos/1437267/pexels-photo-1437267.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1527603/pexels-photo-1527603.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1256875/pexels-photo-1256875.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        soup: [
          'https://images.pexels.com/photos/539451/pexels-photo-539451.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1731535/pexels-photo-1731535.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/2474658/pexels-photo-2474658.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        snacks: [
          'https://images.pexels.com/photos/1583884/pexels-photo-1583884.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1618917/pexels-photo-1618917.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1893556/pexels-photo-1893556.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        drinks: [
          'https://images.pexels.com/photos/338713/pexels-photo-338713.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1194030/pexels-photo-1194030.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/2789328/pexels-photo-2789328.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        juice: [
          'https://images.pexels.com/photos/1536868/pexels-photo-1536868.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1132558/pexels-photo-1132558.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/96974/pexels-photo-96974.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        meal: [
          'https://images.pexels.com/photos/1640772/pexels-photo-1640772.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/262959/pexels-photo-262959.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1640773/pexels-photo-1640773.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
        food: [
          'https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/376464/pexels-photo-376464.jpeg?auto=compress&cs=tinysrgb&w=400',
          'https://images.pexels.com/photos/1099680/pexels-photo-1099680.jpeg?auto=compress&cs=tinysrgb&w=400',
        ],
      };

      // Find matching images
      let images = [];
      
      // Check for exact match first
      if (foodImageDatabase[query]) {
        images = foodImageDatabase[query];
      } else {
        // Check for partial matches
        for (const [key, urls] of Object.entries(foodImageDatabase)) {
          if (query.includes(key) || key.includes(query)) {
            images = [...images, ...urls];
          }
        }
      }

      // If no matches, use generic food images
      if (images.length === 0) {
        images = foodImageDatabase.food;
        toast('Showing general food images. Try: biryani, pizza, bread, cake, samosa', { icon: 'ℹ️' });
      }

      // Limit to 6 images
      setSearchResults(images.slice(0, 6));
    } catch (error) {
      toast.error('Failed to search images');
    } finally {
      setSearchingImages(false);
    }
  };

  const selectSearchImage = (imageUrl) => {
    setFormData(prev => ({ ...prev, imageUrl }));
    setImagePreview(imageUrl);
    toast.success('Image selected!');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!formData.title.trim()) {
      toast.error('Please enter a title');
      return;
    }
    
    if (!formData.location.address) {
      toast.error('Please provide pickup location');
      return;
    }
    
    if (formData.location.coordinates[0] === 0 && formData.location.coordinates[1] === 0) {
      toast.error('Please select location using GPS or map');
      return;
    }
    
    setLoading(true);
    
    try {
      const expiryTime = new Date(Date.now() + formData.expiryHours * 60 * 60 * 1000);
      
      const listingData = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        category: formData.category,
        quantity: parseInt(formData.quantity),
        unit: formData.unit,
        originalPrice: parseFloat(formData.originalPrice) || 0,
        price: parseFloat(formData.price) || 0,
        imageUrl: formData.imageUrl.trim(),
        location: formData.location,
        expiryTime: expiryTime.toISOString(),
        isVegetarian: formData.isVegetarian
      };
      
      await api.post('/listings', listingData);
      
      toast.success('Listing created successfully!');
      navigate('/my-listings');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create listing');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Post Surplus Food</h1>
      
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Title */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Food Title *
          </label>
          <input
            type="text"
            name="title"
            value={formData.title}
            onChange={handleChange}
            placeholder="e.g., Vegetable Biryani, Fresh Bread"
            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            required
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Description
          </label>
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Describe the food, serving size, etc."
            rows={3}
            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>

        {/* Category */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Category *
          </label>
          <div className="grid grid-cols-4 gap-2">
            {categories.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, category: cat.value }))}
                className={`p-3 rounded-xl border-2 text-center transition-all ${
                  formData.category === cat.value
                    ? 'border-primary-500 bg-primary-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <span className="text-2xl block mb-1">{cat.icon}</span>
                <span className="text-xs">{cat.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Veg / Non-Veg Toggle */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Food Type *
          </label>
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setFormData(prev => ({ ...prev, isVegetarian: true }))}
              className={`flex-1 py-3 px-4 rounded-xl border-2 font-medium transition-all flex items-center justify-center gap-2 ${
                formData.isVegetarian
                  ? 'border-green-500 bg-green-50 text-green-700'
                  : 'border-gray-200 text-gray-600 hover:border-gray-300'
              }`}
            >
              <span className="w-4 h-4 border-2 border-green-600 rounded-sm flex items-center justify-center">
                <span className="w-2 h-2 bg-green-600 rounded-full"></span>
              </span>
              Vegetarian
            </button>
            <button
              type="button"
              onClick={() => setFormData(prev => ({ ...prev, isVegetarian: false }))}
              className={`flex-1 py-3 px-4 rounded-xl border-2 font-medium transition-all flex items-center justify-center gap-2 ${
                !formData.isVegetarian
                  ? 'border-red-500 bg-red-50 text-red-700'
                  : 'border-gray-200 text-gray-600 hover:border-gray-300'
              }`}
            >
              <span className="w-4 h-4 border-2 border-red-600 rounded-sm flex items-center justify-center">
                <span className="w-2 h-2 bg-red-600 rounded-full"></span>
              </span>
              Non-Vegetarian
            </button>
          </div>
        </div>

        {/* Quantity & Unit */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Package className="w-4 h-4 inline mr-1" />
              Quantity *
            </label>
            <input
              type="number"
              name="quantity"
              value={formData.quantity}
              onChange={handleChange}
              min="1"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Unit
            </label>
            <select
              name="unit"
              value={formData.unit}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            >
              {units.map((unit) => (
                <option key={unit} value={unit}>{unit}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Price */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <IndianRupee className="w-4 h-4 inline mr-1" />
              Original Price
            </label>
            <input
              type="number"
              name="originalPrice"
              value={formData.originalPrice}
              onChange={handleChange}
              min="0"
              placeholder="0"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <IndianRupee className="w-4 h-4 inline mr-1" />
              Selling Price (0 = Free)
            </label>
            <input
              type="number"
              name="price"
              value={formData.price}
              onChange={handleChange}
              min="0"
              placeholder="0 for free"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
        </div>

        {/* Image Section */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            <ImageIcon className="w-4 h-4 inline mr-1" />
            Food Image (optional)
          </label>
          
          {/* Image Mode Toggle */}
          <div className="flex gap-2 mb-3">
            <button
              type="button"
              onClick={() => setImageMode('search')}
              className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                imageMode === 'search'
                  ? 'bg-primary-100 text-primary-700 border-2 border-primary-500'
                  : 'bg-gray-100 text-gray-600 border-2 border-transparent'
              }`}
            >
              <Search className="w-4 h-4" />
              Search
            </button>
            <button
              type="button"
              onClick={() => setImageMode('upload')}
              className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                imageMode === 'upload'
                  ? 'bg-primary-100 text-primary-700 border-2 border-primary-500'
                  : 'bg-gray-100 text-gray-600 border-2 border-transparent'
              }`}
            >
              <Upload className="w-4 h-4" />
              Upload
            </button>
            <button
              type="button"
              onClick={() => setImageMode('url')}
              className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                imageMode === 'url'
                  ? 'bg-primary-100 text-primary-700 border-2 border-primary-500'
                  : 'bg-gray-100 text-gray-600 border-2 border-transparent'
              }`}
            >
              <LinkIcon className="w-4 h-4" />
              URL
            </button>
          </div>

          {/* Selected Image Preview */}
          {formData.imageUrl && (
            <div className="relative mb-3">
              <img
                src={formData.imageUrl}
                alt="Selected food"
                className="w-full h-48 object-cover rounded-xl border border-gray-200"
              />
              <button
                type="button"
                onClick={removeImage}
                className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Search Mode */}
          {imageMode === 'search' && !formData.imageUrl && (
            <div>
              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), searchImages())}
                  placeholder="Search for food images (e.g., biryani, pizza, bread)"
                  className="flex-1 px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                />
                <button
                  type="button"
                  onClick={searchImages}
                  disabled={searchingImages}
                  className="px-4 py-3 bg-primary-600 text-white rounded-xl hover:bg-primary-700 disabled:opacity-50 flex items-center gap-2"
                >
                  {searchingImages ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Search className="w-5 h-5" />
                  )}
                </button>
              </div>

              {/* Search Results Grid */}
              {searchResults.length > 0 && (
                <div>
                  <p className="text-sm text-gray-500 mb-2">Click an image to select:</p>
                  <div className="grid grid-cols-3 gap-2">
                    {searchResults.map((img, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => selectSearchImage(img)}
                        className="aspect-square rounded-lg overflow-hidden border-2 border-transparent hover:border-primary-500 transition-all"
                      >
                        <img
                          src={img}
                          alt={`Option ${index + 1}`}
                          className="w-full h-full object-cover"
                          onError={(e) => e.target.parentElement.style.display = 'none'}
                        />
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-gray-400 mt-2">Images from Unsplash (free to use)</p>
                </div>
              )}

              {!searchResults.length && !searchingImages && (
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center">
                  <Search className="w-10 h-10 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-600">Search for food images</p>
                  <p className="text-xs text-gray-400 mt-1">Try: biryani, pizza, samosa, bread</p>
                </div>
              )}
            </div>
          )}

          {/* Upload Mode */}
          {imageMode === 'upload' && !formData.imageUrl && (
            <div>
              {imagePreview ? (
                <div className="relative">
                  <img
                    src={imagePreview}
                    alt="Food preview"
                    className="w-full h-48 object-cover rounded-xl border border-gray-200"
                  />
                  <button
                    type="button"
                    onClick={removeImage}
                    className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  {uploadingImage && (
                    <div className="absolute inset-0 bg-black/50 rounded-xl flex items-center justify-center">
                      <Loader2 className="w-8 h-8 animate-spin text-white" />
                    </div>
                  )}
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center cursor-pointer hover:border-primary-400 hover:bg-primary-50 transition-colors"
                >
                  <Upload className="w-10 h-10 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-600 font-medium">Click to upload photo</p>
                  <p className="text-xs text-gray-400 mt-1">JPG, PNG up to 5MB</p>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>
          )}

          {/* URL Mode */}
          {imageMode === 'url' && !formData.imageUrl && (
            <div>
              <input
                type="url"
                name="imageUrl"
                value={formData.imageUrl}
                onChange={handleChange}
                placeholder="https://example.com/food-image.jpg"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          )}
        </div>

        {/* Location Section */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            <MapPin className="w-4 h-4 inline mr-1" />
            Pickup Location *
          </label>
          
          {/* Location Options */}
          <div className="flex gap-2 mb-3">
            <button
              type="button"
              onClick={getCurrentLocation}
              disabled={gettingLocation}
              className="flex-1 py-3 px-4 border-2 border-dashed border-primary-300 rounded-xl text-primary-600 hover:bg-primary-50 transition-colors flex items-center justify-center gap-2"
            >
              {gettingLocation ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Getting...
                </>
              ) : (
                <>
                  <Navigation className="w-5 h-5" />
                  Use GPS
                </>
              )}
            </button>
            
            <button
              type="button"
              onClick={() => setShowMap(!showMap)}
              className="flex-1 py-3 px-4 border-2 border-dashed border-blue-300 rounded-xl text-blue-600 hover:bg-blue-50 transition-colors flex items-center justify-center gap-2"
            >
              <MapPin className="w-5 h-5" />
              {showMap ? 'Hide Map' : 'Pick on Map'}
            </button>
          </div>

          {/* Map for picking location */}
          {showMap && (
            <div className="mb-3 rounded-xl overflow-hidden border border-gray-200">
              <div className="bg-blue-50 px-3 py-2 text-sm text-blue-700">
                👆 Click on the map to select pickup location
              </div>
              <div className="h-64">
                <MapContainer
                  center={mapCenter}
                  zoom={13}
                  style={{ height: '100%', width: '100%' }}
                >
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; OpenStreetMap'
                  />
                  <LocationPicker 
                    onLocationSelect={handleMapLocationSelect}
                    currentPosition={formData.location.coordinates[0] !== 0 ? formData.location.coordinates : null}
                  />
                </MapContainer>
              </div>
            </div>
          )}
          
          {/* Address Input */}
          <div className="relative">
            <input
              type="text"
              value={formData.location.address}
              onChange={handleAddressChange}
              placeholder="Full address for pickup"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
            {formData.location.address && (
              <button
                type="button"
                onClick={() => setFormData(prev => ({
                  ...prev,
                  location: { coordinates: [0, 0], address: '' }
                }))}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
          
          {formData.location.coordinates[0] !== 0 && (
            <p className="text-xs text-green-600 mt-1">
              ✓ Location coordinates set
            </p>
          )}
        </div>

        {/* Expiry Time */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            <Clock className="w-4 h-4 inline mr-1" />
            Available for (hours) *
          </label>
          <select
            name="expiryHours"
            value={formData.expiryHours}
            onChange={handleChange}
            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          >
            <option value={1}>1 hour</option>
            <option value={2}>2 hours</option>
            <option value={3}>3 hours</option>
            <option value={4}>4 hours</option>
            <option value={6}>6 hours</option>
            <option value={12}>12 hours</option>
            <option value={24}>24 hours</option>
          </select>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 bg-primary-600 text-white rounded-xl font-semibold hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Creating...
            </>
          ) : (
            'Post Food Listing'
          )}
        </button>
      </form>
    </div>
  );
};

export default CreateListing;
