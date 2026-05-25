const express = require('express');
const Rating = require('../models/Rating');
const Claim = require('../models/Claim');
const { protect } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/ratings/vendor/:vendorId
// @desc    Get all ratings for a vendor
// @access  Public
router.get('/vendor/:vendorId', async (req, res) => {
  try {
    const ratings = await Rating.find({ vendor: req.params.vendorId })
      .populate('claimant', 'name profileImage')
      .populate('listing', 'title category')
      .sort({ createdAt: -1 });
    
    // Calculate average
    const stats = await Rating.aggregate([
      { $match: { vendor: require('mongoose').Types.ObjectId(req.params.vendorId) } },
      {
        $group: {
          _id: null,
          averageRating: { $avg: '$rating' },
          averageFoodQuality: { $avg: '$foodQuality' },
          averageAccuracy: { $avg: '$accuracy' },
          averageCommunication: { $avg: '$communication' },
          totalRatings: { $sum: 1 }
        }
      }
    ]);
    
    res.json({
      ratings,
      stats: stats[0] || {
        averageRating: 0,
        averageFoodQuality: 0,
        averageAccuracy: 0,
        averageCommunication: 0,
        totalRatings: 0
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching ratings', error: error.message });
  }
});

// @route   GET /api/ratings/my-ratings
// @desc    Get ratings given by current user
// @access  Private
router.get('/my-ratings', protect, async (req, res) => {
  try {
    const ratings = await Rating.find({ claimant: req.user._id })
      .populate('vendor', 'name businessName profileImage')
      .populate('listing', 'title category')
      .sort({ createdAt: -1 });
    
    res.json(ratings);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching your ratings', error: error.message });
  }
});

// @route   POST /api/ratings
// @desc    Create a rating
// @access  Private
router.post('/', protect, async (req, res) => {
  try {
    const { claimId, rating, comment, foodQuality, accuracy, communication } = req.body;
    
    // Get the claim
    const claim = await Claim.findById(claimId).populate('listing');
    
    if (!claim) {
      return res.status(404).json({ message: 'Claim not found' });
    }
    
    // Verify the user is the claimant
    if (claim.claimant.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only rate claims you made' });
    }
    
    // Verify claim is completed
    if (claim.status !== 'completed') {
      return res.status(400).json({ message: 'You can only rate completed pickups' });
    }
    
    // Check if already rated
    const existingRating = await Rating.findOne({ claim: claimId });
    if (existingRating) {
      return res.status(400).json({ message: 'You have already rated this pickup' });
    }
    
    // Create rating
    const newRating = await Rating.create({
      vendor: claim.vendor,
      claimant: req.user._id,
      listing: claim.listing._id,
      claim: claimId,
      rating,
      comment,
      foodQuality,
      accuracy,
      communication
    });
    
    const populatedRating = await Rating.findById(newRating._id)
      .populate('vendor', 'name businessName')
      .populate('listing', 'title');
    
    res.status(201).json({ message: 'Rating submitted successfully', rating: populatedRating });
  } catch (error) {
    console.error('Error creating rating:', error);
    res.status(500).json({ message: 'Error creating rating', error: error.message });
  }
});

// @route   GET /api/ratings/can-rate/:claimId
// @desc    Check if user can rate a claim
// @access  Private
router.get('/can-rate/:claimId', protect, async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.claimId);
    
    if (!claim) {
      return res.json({ canRate: false, reason: 'Claim not found' });
    }
    
    if (claim.claimant.toString() !== req.user._id.toString()) {
      return res.json({ canRate: false, reason: 'Not your claim' });
    }
    
    if (claim.status !== 'completed') {
      return res.json({ canRate: false, reason: 'Claim not completed' });
    }
    
    const existingRating = await Rating.findOne({ claim: req.params.claimId });
    if (existingRating) {
      return res.json({ canRate: false, reason: 'Already rated' });
    }
    
    res.json({ canRate: true });
  } catch (error) {
    res.status(500).json({ message: 'Error checking rating eligibility', error: error.message });
  }
});

module.exports = router;
