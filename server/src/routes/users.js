const express = require('express');
const User = require('../models/User');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/users/vendors
// @desc    Get all vendors (for public listing)
// @access  Public
router.get('/vendors', async (req, res) => {
  try {
    const vendors = await User.find({ role: 'vendor', isActive: true })
      .select('name businessName businessType averageRating totalRatings location profileImage')
      .sort({ averageRating: -1 });
    
    res.json(vendors);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching vendors', error: error.message });
  }
});

// @route   GET /api/users/nearby
// @desc    Get users near a location (for notifications)
// @access  Private
router.get('/nearby', protect, async (req, res) => {
  try {
    const { longitude, latitude, radius = 5 } = req.query;
    
    if (!longitude || !latitude) {
      return res.status(400).json({ message: 'Longitude and latitude are required' });
    }
    
    const users = await User.find({
      'location': {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(longitude), parseFloat(latitude)]
          },
          $maxDistance: parseFloat(radius) * 1000 // Convert km to meters
        }
      },
      isActive: true,
      _id: { $ne: req.user._id }
    }).select('_id name role notificationRadius');
    
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching nearby users', error: error.message });
  }
});

// @route   GET /api/users/:id
// @desc    Get user by ID
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('-password');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching user', error: error.message });
  }
});

// @route   GET /api/users/:id/stats
// @desc    Get user statistics
// @access  Public
router.get('/:id/stats', async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('totalFoodSaved totalMealsProvided averageRating totalRatings');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching user stats', error: error.message });
  }
});

module.exports = router;
