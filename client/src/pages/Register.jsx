import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  Mail, Lock, Eye, EyeOff, User, Phone, 
  Building2, Leaf, Loader2, Navigation, Heart, MapPin, X, AlertCircle, CheckCircle
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import toast from 'react-hot-toast';
import useAuthStore from '../store/authStore';

// Component to handle map clicks for location picking
const LocationPicker = ({ onLocationSelect, currentPosition }) => {
  useMapEvents({
    click: async (e) => {
      const { lat, lng } = e.latlng;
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

const Register = () => {
  const [searchParams] = useSearchParams();
  const defaultRole = searchParams.get('role') || 'user';
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    role: defaultRole,
    businessName: '',
    location: { coordinates: [0, 0], address: '' }
  });

  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [mapCenter, setMapCenter] = useState([28.6139, 77.2090]);
  const { register, isLoading } = useAuthStore();
  const navigate = useNavigate();

  // Validation functions
  const validateName = (name) => {
    if (!name.trim()) return 'Full name is required';
    if (name.trim().length < 2) return 'Name must be at least 2 characters';
    if (name.trim().length > 50) return 'Name must be less than 50 characters';
    if (!/^[a-zA-Z\s]+$/.test(name.trim())) return 'Name can only contain letters and spaces';
    return '';
  };

  const validateEmail = (email) => {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!email) return 'Email is required';
    if (!emailRegex.test(email)) return 'Please enter a valid email address';
    return '';
  };

  const validatePhone = (phone, role) => {
    if (!phone) return 'Phone number is required';
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
    if (!/^(\+91)?[6-9]\d{9}$/.test(cleanPhone) && !/^\d{10}$/.test(cleanPhone)) {
      return 'Please enter a valid 10-digit Indian phone number';
    }
    return '';
  };

  const validatePassword = (password) => {
    if (!password) return 'Password is required';
    if (password.length < 6) return 'Password must be at least 6 characters';
    if (password.length > 50) return 'Password must be less than 50 characters';
    if (!/[A-Z]/.test(password)) return 'Password must contain at least one uppercase letter';
    if (!/[a-z]/.test(password)) return 'Password must contain at least one lowercase letter';
    if (!/[0-9]/.test(password)) return 'Password must contain at least one number';
    return '';
  };

  const validateConfirmPassword = (confirmPassword, password) => {
    if (!confirmPassword) return 'Please confirm your password';
    if (confirmPassword !== password) return 'Passwords do not match';
    return '';
  };

  const validateBusinessName = (businessName, role) => {
    if ((role === 'vendor' || role === 'ngo') && !businessName.trim()) {
      return role === 'vendor' ? 'Business name is required' : 'Organization name is required';
    }
    if (businessName && businessName.length > 100) return 'Name must be less than 100 characters';
    return '';
  };

  const validateLocation = (location, role) => {
    if (location.coordinates[0] === 0) {
      return 'Location is required';
    }
    return '';
  };

  const validateField = (name, value) => {
    switch (name) {
      case 'name': return validateName(value);
      case 'email': return validateEmail(value);
      case 'phone': return validatePhone(value, formData.role);
      case 'password': return validatePassword(value);
      case 'confirmPassword': return validateConfirmPassword(value, formData.password);
      case 'businessName': return validateBusinessName(value, formData.role);
      case 'location': return validateLocation(value, formData.role);
      default: return '';
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    if (touched[name]) {
      setErrors({ ...errors, [name]: validateField(name, value) });
    }
    // Re-validate confirm password when password changes
    if (name === 'password' && touched.confirmPassword) {
      setErrors(prev => ({ ...prev, confirmPassword: validateConfirmPassword(formData.confirmPassword, value) }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched({ ...touched, [name]: true });
    setErrors({ ...errors, [name]: validateField(name, value) });
  };

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation not supported');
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
          const newLocation = {
            coordinates: [longitude, latitude],
            address: data.display_name || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
          };
          setFormData(prev => ({ ...prev, location: newLocation }));
          setMapCenter([latitude, longitude]);
          setErrors(prev => ({ ...prev, location: '' }));
          toast.success('Location detected!');
        } catch {
          setFormData(prev => ({
            ...prev,
            location: { coordinates: [longitude, latitude], address: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` }
          }));
        }
        setGettingLocation(false);
      },
      () => {
        toast.error('Could not get location. Try picking on map.');
        setGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleMapLocationSelect = (location) => {
    setFormData(prev => ({ ...prev, location }));
    setErrors(prev => ({ ...prev, location: '' }));
    toast.success('Location selected from map!');
  };

  const clearLocation = () => {
    setFormData(prev => ({ ...prev, location: { coordinates: [0, 0], address: '' } }));
  };

  const validateForm = () => {
    const newErrors = {
      name: validateName(formData.name),
      email: validateEmail(formData.email),
      phone: validatePhone(formData.phone, formData.role),
      password: validatePassword(formData.password),
      confirmPassword: validateConfirmPassword(formData.confirmPassword, formData.password),
      businessName: validateBusinessName(formData.businessName, formData.role),
      location: validateLocation(formData.location, formData.role)
    };
    setErrors(newErrors);
    setTouched({ name: true, email: true, phone: true, password: true, confirmPassword: true, businessName: true, location: true });
    return !Object.values(newErrors).some(error => error);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error('Please fix the errors in the form');
      return;
    }
    const userData = {
      name: formData.name.trim(),
      email: formData.email.toLowerCase().trim(),
      password: formData.password,
      phone: formData.phone.replace(/[\s\-\(\)]/g, ''),
      role: formData.role,
      businessName: (formData.role === 'vendor' || formData.role === 'ngo') ? formData.businessName.trim() : undefined,
      location: formData.location.coordinates[0] !== 0 ? formData.location : undefined
    };
    const result = await register(userData);
    if (result.success) {
      toast.success('Account created successfully!');
      navigate('/dashboard');
    } else {
      toast.error(result.error || 'Registration failed');
    }
  };

  const getInputClassName = (fieldName) => {
    const baseClass = "w-full pl-11 pr-4 py-3 border rounded-xl focus:ring-2 transition-colors";
    if (touched[fieldName] && errors[fieldName]) {
      return `${baseClass} border-red-300 focus:ring-red-500 focus:border-red-500 bg-red-50`;
    }
    if (touched[fieldName] && !errors[fieldName] && formData[fieldName]) {
      return `${baseClass} border-green-300 focus:ring-green-500 focus:border-green-500 bg-green-50`;
    }
    return `${baseClass} border-gray-300 focus:ring-primary-500 focus:border-primary-500`;
  };

  // Password strength indicator
  const getPasswordStrength = () => {
    const password = formData.password;
    if (!password) return { strength: 0, label: '', color: '' };
    let strength = 0;
    if (password.length >= 6) strength++;
    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    if (strength <= 2) return { strength: 1, label: 'Weak', color: 'bg-red-500' };
    if (strength <= 4) return { strength: 2, label: 'Medium', color: 'bg-yellow-500' };
    return { strength: 3, label: 'Strong', color: 'bg-green-500' };
  };

  const passwordStrength = getPasswordStrength();

  return (
    <div className="animate-fadeIn">
      {/* Mobile Logo */}
      <div className="lg:hidden flex items-center justify-center gap-2 mb-6">
        <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center">
          <Leaf className="w-6 h-6 text-white" />
        </div>
        <span className="text-2xl font-bold text-gray-900">ResQ-Food</span>
      </div>

      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Create Account</h1>
        <p className="text-gray-600">Join the food rescue movement</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Role Selection */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: 'user', icon: User, label: 'User' },
            { value: 'vendor', icon: Building2, label: 'Vendor' },
            { value: 'ngo', icon: Heart, label: 'NGO' }
          ].map(role => (
            <button
              key={role.value}
              type="button"
              onClick={() => setFormData({ ...formData, role: role.value })}
              className={`p-3 rounded-xl border-2 text-center transition-all ${
                formData.role === role.value
                  ? 'border-primary-500 bg-primary-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <role.icon className="w-6 h-6 mx-auto mb-1" />
              <span className="text-sm font-medium">{role.label}</span>
            </button>
          ))}
        </div>

        <p className="text-xs text-gray-500 text-center">
          {formData.role === 'user' && '👤 Browse and claim food from vendors'}
          {formData.role === 'vendor' && '🏪 Post surplus food and manage claims'}
          {formData.role === 'ngo' && '❤️ Claim food for distribution to those in need'}
        </p>

        {/* Name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {formData.role === 'vendor' ? 'Your Name' : 'Full Name'} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <User className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${touched.name && errors.name ? 'text-red-400' : 'text-gray-400'}`} />
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              onBlur={handleBlur}
              className={getInputClassName('name')}
              placeholder="John Doe"
            />
            {touched.name && !errors.name && formData.name && (
              <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-500" />
            )}
          </div>
          {touched.name && errors.name && (
            <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
              <AlertCircle className="w-4 h-4" /> {errors.name}
            </p>
          )}
        </div>

        {/* Business/Organization Name */}
        {(formData.role === 'vendor' || formData.role === 'ngo') && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {formData.role === 'vendor' ? 'Business Name' : 'Organization Name'} <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Building2 className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${touched.businessName && errors.businessName ? 'text-red-400' : 'text-gray-400'}`} />
              <input
                type="text"
                name="businessName"
                value={formData.businessName}
                onChange={handleChange}
                onBlur={handleBlur}
                className={getInputClassName('businessName')}
                placeholder={formData.role === 'vendor' ? 'Your Restaurant/Shop Name' : 'Your NGO/Organization Name'}
              />
              {touched.businessName && !errors.businessName && formData.businessName && (
                <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-500" />
              )}
            </div>
            {touched.businessName && errors.businessName && (
              <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
                <AlertCircle className="w-4 h-4" /> {errors.businessName}
              </p>
            )}
          </div>
        )}

        {/* Email */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Email Address <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Mail className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${touched.email && errors.email ? 'text-red-400' : 'text-gray-400'}`} />
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              onBlur={handleBlur}
              className={getInputClassName('email')}
              placeholder="you@example.com"
            />
            {touched.email && !errors.email && formData.email && (
              <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-500" />
            )}
          </div>
          {touched.email && errors.email && (
            <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
              <AlertCircle className="w-4 h-4" /> {errors.email}
            </p>
          )}
        </div>

        {/* Phone */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Phone Number <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Phone className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${touched.phone && errors.phone ? 'text-red-400' : 'text-gray-400'}`} />
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              onBlur={handleBlur}
              className={getInputClassName('phone')}
              placeholder="9876543210"
            />
            {touched.phone && !errors.phone && formData.phone && (
              <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-500" />
            )}
          </div>
          {touched.phone && errors.phone && (
            <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
              <AlertCircle className="w-4 h-4" /> {errors.phone}
            </p>
          )}
          <p className="mt-1 text-xs text-gray-500">Enter 10-digit Indian mobile number</p>
        </div>

        {/* Location - Enhanced for Vendors */}
        {formData.role === 'vendor' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Business Location <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2 mb-2">
              <button
                type="button"
                onClick={getCurrentLocation}
                disabled={gettingLocation}
                className="flex-1 py-2 px-3 border-2 border-dashed border-primary-300 rounded-xl text-primary-600 hover:bg-primary-50 transition-colors flex items-center justify-center gap-2 text-sm"
              >
                {gettingLocation ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Getting...</>
                ) : (
                  <><Navigation className="w-4 h-4" /> Use GPS</>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowMap(!showMap)}
                className="flex-1 py-2 px-3 border-2 border-dashed border-blue-300 rounded-xl text-blue-600 hover:bg-blue-50 transition-colors flex items-center justify-center gap-2 text-sm"
              >
                <MapPin className="w-4 h-4" />
                {showMap ? 'Hide Map' : 'Pick on Map'}
              </button>
            </div>

            {showMap && (
              <div className="mb-2 rounded-xl overflow-hidden border border-gray-200">
                <div className="bg-blue-50 px-3 py-1 text-xs text-blue-700">
                  👆 Click on the map to select your business location
                </div>
                <div className="h-48">
                  <MapContainer center={mapCenter} zoom={13} style={{ height: '100%', width: '100%' }}>
                    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap' />
                    <LocationPicker 
                      onLocationSelect={handleMapLocationSelect}
                      currentPosition={formData.location.coordinates[0] !== 0 ? formData.location.coordinates : null}
                    />
                  </MapContainer>
                </div>
              </div>
            )}

            {formData.location.address ? (
              <div className="flex items-center gap-2 p-2 bg-green-50 border border-green-200 rounded-xl">
                <MapPin className="w-4 h-4 text-green-600 flex-shrink-0" />
                <span className="text-xs text-green-700 flex-1 truncate">{formData.location.address}</span>
                <button type="button" onClick={clearLocation} className="text-green-600 hover:text-green-800">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <p className="text-xs text-red-500 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Please provide your business location using GPS or map
              </p>
            )}
          </div>
        )}

        {/* Simple Location for User/NGO */}
        {formData.role !== 'vendor' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Your Location <span className="text-red-500">*</span>
            </label>
            <button
              type="button"
              onClick={getCurrentLocation}
              disabled={gettingLocation}
              className={`w-full py-3 px-4 border-2 border-dashed rounded-xl transition-colors flex items-center justify-center gap-2 ${
                formData.location.address 
                  ? 'border-green-400 bg-green-50 text-green-700'
                  : 'border-primary-300 text-primary-600 hover:bg-primary-50'
              }`}
            >
              {gettingLocation ? (
                <><Loader2 className="w-5 h-5 animate-spin" /> Getting location...</>
              ) : formData.location.address ? (
                <><Navigation className="w-5 h-5" /> ✓ Location Set</>
              ) : (
                <><Navigation className="w-5 h-5" /> Get Current Location</>
              )}
            </button>
            {formData.location.address ? (
              <p className="text-xs text-gray-500 mt-1 truncate">📍 {formData.location.address}</p>
            ) : (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Please provide your location
              </p>
            )}
          </div>
        )}

        {/* Password */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Password <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Lock className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${touched.password && errors.password ? 'text-red-400' : 'text-gray-400'}`} />
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              value={formData.password}
              onChange={handleChange}
              onBlur={handleBlur}
              className={`${getInputClassName('password')} pr-12`}
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {touched.password && errors.password && (
            <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
              <AlertCircle className="w-4 h-4" /> {errors.password}
            </p>
          )}
          {/* Password Strength Indicator */}
          {formData.password && (
            <div className="mt-2">
              <div className="flex gap-1 mb-1">
                {[1, 2, 3].map(level => (
                  <div key={level} className={`h-1 flex-1 rounded-full ${passwordStrength.strength >= level ? passwordStrength.color : 'bg-gray-200'}`} />
                ))}
              </div>
              <p className={`text-xs ${passwordStrength.strength === 1 ? 'text-red-600' : passwordStrength.strength === 2 ? 'text-yellow-600' : 'text-green-600'}`}>
                Password strength: {passwordStrength.label}
              </p>
            </div>
          )}
          <p className="mt-1 text-xs text-gray-500">Min 6 chars, 1 uppercase, 1 lowercase, 1 number</p>
        </div>

        {/* Confirm Password */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Confirm Password <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Lock className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${touched.confirmPassword && errors.confirmPassword ? 'text-red-400' : 'text-gray-400'}`} />
            <input
              type={showPassword ? 'text' : 'password'}
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              onBlur={handleBlur}
              className={getInputClassName('confirmPassword')}
              placeholder="••••••••"
            />
            {touched.confirmPassword && !errors.confirmPassword && formData.confirmPassword && (
              <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-500" />
            )}
          </div>
          {touched.confirmPassword && errors.confirmPassword && (
            <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
              <AlertCircle className="w-4 h-4" /> {errors.confirmPassword}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3 bg-primary-600 text-white rounded-xl font-semibold hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <><Loader2 className="w-5 h-5 animate-spin" /> Creating account...</>
          ) : (
            'Create Account'
          )}
        </button>
      </form>

      <p className="text-center mt-6 text-gray-600">
        Already have an account?{' '}
        <Link to="/login" className="text-primary-600 font-medium hover:text-primary-700">
          Sign in
        </Link>
      </p>
    </div>
  );
};

export default Register;
