import { useEffect, useState } from 'react';
import { Leaf, Utensils, Cloud, Users, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import useAuthStore from '../store/authStore';

const Impact = () => {
  const [stats, setStats] = useState(null);
  const [myStats, setMyStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const { isAuthenticated } = useAuthStore();

  useEffect(() => {
    fetchStats();
  }, [isAuthenticated]);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const [impactRes, myImpactRes] = await Promise.all([
        api.get('/analytics/impact'),
        isAuthenticated ? api.get('/analytics/my-impact') : Promise.resolve({ data: null })
      ]);
      
      setStats(impactRes.data);
      setMyStats(myImpactRes.data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load impact data');
    } finally {
      setLoading(false);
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
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="text-center mb-12">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Community Impact</h1>
        <p className="text-gray-600 max-w-2xl mx-auto">
          Together, we're making a difference. Every meal rescued helps reduce food waste 
          and feeds someone in need.
        </p>
      </div>

      {/* Community Stats */}
      <div className="grid md:grid-cols-4 gap-6 mb-12">
        <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-2xl p-6 text-white">
          <Leaf className="w-10 h-10 mb-4 opacity-80" />
          <p className="text-4xl font-bold mb-1">
            {stats?.totalFoodSaved?.toFixed(1) || 0}
          </p>
          <p className="text-green-100">kg Food Saved</p>
        </div>
        
        <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl p-6 text-white">
          <Utensils className="w-10 h-10 mb-4 opacity-80" />
          <p className="text-4xl font-bold mb-1">
            {stats?.totalMeals || 0}
          </p>
          <p className="text-orange-100">Meals Provided</p>
        </div>
        
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 text-white">
          <Cloud className="w-10 h-10 mb-4 opacity-80" />
          <p className="text-4xl font-bold mb-1">
            {stats?.totalCarbonSaved?.toFixed(1) || 0}
          </p>
          <p className="text-blue-100">kg CO₂ Reduced</p>
        </div>
        
        <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl p-6 text-white">
          <Users className="w-10 h-10 mb-4 opacity-80" />
          <p className="text-4xl font-bold mb-1">
            {stats?.totalUsers || 0}
          </p>
          <p className="text-purple-100">Community Members</p>
        </div>
      </div>

      {/* My Impact (if logged in) */}
      {isAuthenticated && myStats && (
        <div className="bg-white rounded-2xl shadow-sm p-8 mb-12">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Your Impact</h2>
          
          <div className="grid md:grid-cols-2 gap-8">
            {/* As Buyer */}
            <div className="bg-gray-50 rounded-xl p-6">
              <h3 className="font-semibold text-gray-900 mb-4">As a Buyer</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Meals Claimed</span>
                  <span className="font-semibold">{myStats.asBuyer?.totalClaimed || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Food Saved</span>
                  <span className="font-semibold">{myStats.asBuyer?.foodSaved?.toFixed(1) || 0} kg</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">CO₂ Reduced</span>
                  <span className="font-semibold">{myStats.asBuyer?.carbonSaved?.toFixed(1) || 0} kg</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Active Pickups</span>
                  <span className="font-semibold text-orange-600">{myStats.activeClaims || 0}</span>
                </div>
              </div>
            </div>
            
            {/* As Seller */}
            <div className="bg-gray-50 rounded-xl p-6">
              <h3 className="font-semibold text-gray-900 mb-4">As a Seller</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Meals Provided</span>
                  <span className="font-semibold">{myStats.asSeller?.totalProvided || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Food Saved</span>
                  <span className="font-semibold">{myStats.asSeller?.foodSaved?.toFixed(1) || 0} kg</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">CO₂ Reduced</span>
                  <span className="font-semibold">{myStats.asSeller?.carbonSaved?.toFixed(1) || 0} kg</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Active Listings</span>
                  <span className="font-semibold text-green-600">{myStats.activeListings || 0}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Info Section */}
      <div className="bg-primary-50 rounded-2xl p-8">
        <h2 className="text-xl font-bold text-gray-900 mb-4">How We Calculate Impact</h2>
        <div className="grid md:grid-cols-3 gap-6 text-sm text-gray-600">
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">🍽️ Food Saved</h3>
            <p>We estimate food weight based on quantity and type. Each plate ≈ 0.3kg, each piece ≈ 0.1kg.</p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">🌱 CO₂ Reduced</h3>
            <p>Food waste produces ~2.5kg CO₂ per kg when decomposing. By rescuing food, we prevent these emissions.</p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">❤️ Meals Provided</h3>
            <p>Each claimed item counts as a meal provided to someone who needed it.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Impact;
