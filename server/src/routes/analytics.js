const express = require('express');
const Claim = require('../models/Claim');
const FoodListing = require('../models/FoodListing');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/analytics/impact
// @desc    Get community impact statistics
// @access  Public
router.get('/impact', async (req, res) => {
  try {
    // Get completed claims stats
    const impactStats = await Claim.aggregate([
      { $match: { status: 'completed' } },
      {
        $group: {
          _id: null,
          totalFoodSaved: { $sum: '$foodSavedKg' },
          totalMeals: { $sum: '$quantityClaimed' },
          totalCarbonSaved: { $sum: '$carbonSavedKg' }
        }
      }
    ]);

    // Get active listings count
    const activeListings = await FoodListing.countDocuments({
      status: 'live',
      quantity: { $gt: 0 },
      expiryTime: { $gt: new Date() }
    });

    // Get user counts
    const totalUsers = await User.countDocuments({ role: { $ne: 'admin' } });
    const totalVendors = await User.countDocuments({ role: 'vendor' });

    const stats = impactStats[0] || { totalFoodSaved: 0, totalMeals: 0, totalCarbonSaved: 0 };

    res.json({
      totalFoodSaved: stats.totalFoodSaved || 0,
      totalMeals: stats.totalMeals || 0,
      totalCarbonSaved: stats.totalCarbonSaved || 0,
      activeListings,
      totalUsers,
      totalVendors
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching impact stats', error: error.message });
  }
});

// @route   GET /api/analytics/my-impact
// @desc    Get user's personal impact statistics
// @access  Private
router.get('/my-impact', protect, async (req, res) => {
  try {
    // Claims made by user
    const claimStats = await Claim.aggregate([
      { $match: { claimant: req.user._id, status: 'completed' } },
      {
        $group: {
          _id: null,
          totalClaimed: { $sum: '$quantityClaimed' },
          foodSaved: { $sum: '$foodSavedKg' },
          carbonSaved: { $sum: '$carbonSavedKg' }
        }
      }
    ]);

    // Listings created by user (if vendor)
    const listingStats = await Claim.aggregate([
      { $match: { vendor: req.user._id, status: 'completed' } },
      {
        $group: {
          _id: null,
          totalProvided: { $sum: '$quantityClaimed' },
          foodSaved: { $sum: '$foodSavedKg' },
          carbonSaved: { $sum: '$carbonSavedKg' }
        }
      }
    ]);

    const activeListings = await FoodListing.countDocuments({
      vendor: req.user._id,
      status: 'live',
      expiryTime: { $gt: new Date() }
    });

    const activeClaims = await Claim.countDocuments({
      claimant: req.user._id,
      status: 'reserved'
    });

    res.json({
      asBuyer: claimStats[0] || { totalClaimed: 0, foodSaved: 0, carbonSaved: 0 },
      asSeller: listingStats[0] || { totalProvided: 0, foodSaved: 0, carbonSaved: 0 },
      activeListings,
      activeClaims
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching your impact', error: error.message });
  }
});

module.exports = router;
