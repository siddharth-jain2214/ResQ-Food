const express = require('express');
const User = require('../models/User');
const FoodListing = require('../models/FoodListing');
const Claim = require('../models/Claim');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();

// All routes require admin access
router.use(protect, adminOnly);

// @route   GET /api/admin/stats
// @desc    Get platform statistics
// @access  Admin
router.get('/stats', async (req, res) => {
  try {
    const [
      totalUsers,
      totalVendors,
      totalListings,
      activeListings,
      totalClaims,
      completedClaims
    ] = await Promise.all([
      User.countDocuments({ role: { $ne: 'admin' } }),
      User.countDocuments({ role: 'vendor' }),
      FoodListing.countDocuments(),
      FoodListing.countDocuments({ status: 'live', expiryTime: { $gt: new Date() } }),
      Claim.countDocuments(),
      Claim.countDocuments({ status: 'completed' })
    ]);

    // Calculate total impact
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

    res.json({
      users: {
        total: totalUsers,
        vendors: totalVendors,
        regular: totalUsers - totalVendors
      },
      listings: {
        total: totalListings,
        active: activeListings
      },
      claims: {
        total: totalClaims,
        completed: completedClaims
      },
      impact: impactStats[0] || { totalFoodSaved: 0, totalMeals: 0, totalCarbonSaved: 0 }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching stats', error: error.message });
  }
});

// @route   GET /api/admin/users
// @desc    Get all users
// @access  Admin
router.get('/users', async (req, res) => {
  try {
    const users = await User.find()
      .select('-password')
      .sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching users', error: error.message });
  }
});

// @route   DELETE /api/admin/users/:id
// @desc    Delete a user
// @access  Admin
router.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Cannot delete admin users' });
    }
    
    // Delete user's listings
    await FoodListing.deleteMany({ vendor: user._id });
    
    // Delete user's claims
    await Claim.deleteMany({ $or: [{ claimant: user._id }, { vendor: user._id }] });
    
    // Delete user
    await User.findByIdAndDelete(req.params.id);
    
    res.json({ message: 'User and all associated data deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting user', error: error.message });
  }
});

// @route   PUT /api/admin/users/:id/toggle-status
// @desc    Activate/Deactivate a user
// @access  Admin
router.put('/users/:id/toggle-status', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Cannot modify admin users' });
    }
    
    user.isActive = !user.isActive;
    await user.save();
    
    res.json({ 
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      user 
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating user', error: error.message });
  }
});

// @route   GET /api/admin/listings
// @desc    Get all listings
// @access  Admin
router.get('/listings', async (req, res) => {
  try {
    const listings = await FoodListing.find()
      .populate('vendor', 'name email businessName')
      .sort({ createdAt: -1 });
    res.json(listings);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching listings', error: error.message });
  }
});

// @route   DELETE /api/admin/listings/:id
// @desc    Delete a listing
// @access  Admin
router.delete('/listings/:id', async (req, res) => {
  try {
    const listing = await FoodListing.findById(req.params.id);
    
    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }
    
    // Cancel any active claims
    await Claim.updateMany(
      { listing: listing._id, status: 'reserved' },
      { status: 'cancelled' }
    );
    
    // Delete the listing
    await FoodListing.findByIdAndDelete(req.params.id);
    
    res.json({ message: 'Listing deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting listing', error: error.message });
  }
});

// @route   GET /api/admin/claims
// @desc    Get all claims
// @access  Admin
router.get('/claims', async (req, res) => {
  try {
    const claims = await Claim.find()
      .populate('listing', 'title')
      .populate('claimant', 'name email')
      .populate('vendor', 'name email businessName')
      .sort({ createdAt: -1 });
    res.json(claims);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching claims', error: error.message });
  }
});

// @route   DELETE /api/admin/claims/:id
// @desc    Delete a claim
// @access  Admin
router.delete('/claims/:id', async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id);
    
    if (!claim) {
      return res.status(404).json({ message: 'Claim not found' });
    }
    
    // If claim was reserved, restore listing quantity
    if (claim.status === 'reserved') {
      const listing = await FoodListing.findById(claim.listing);
      if (listing) {
        listing.quantity += claim.quantityClaimed;
        if (listing.status === 'reserved') {
          listing.status = 'live';
        }
        await listing.save();
      }
    }
    
    await Claim.findByIdAndDelete(req.params.id);
    
    res.json({ message: 'Claim deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting claim', error: error.message });
  }
});

module.exports = router;
