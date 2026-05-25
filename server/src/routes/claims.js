const express = require('express');
const Claim = require('../models/Claim');
const FoodListing = require('../models/FoodListing');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Reservation time limit in minutes (1 hour)
const RESERVATION_TIME_LIMIT = 60;

// Helper function to calculate food saved and carbon impact
const calculateImpact = (quantity, unit) => {
  const kgConversions = {
    kg: 1,
    plates: 0.3,
    packets: 0.2,
    pieces: 0.1,
    liters: 1,
    servings: 0.25
  };
  
  const foodSavedKg = quantity * (kgConversions[unit] || 0.2);
  const carbonSavedKg = foodSavedKg * 2.5;
  
  return { foodSavedKg, carbonSavedKg };
};

// Helper to check and expire old reservations
const expireOldReservations = async () => {
  try {
    const expiredClaims = await Claim.find({
      status: 'reserved',
      reservationExpiry: { $lt: new Date() }
    });

    for (const claim of expiredClaims) {
      claim.status = 'expired';
      await claim.save();

      // Restore quantity to listing
      const listing = await FoodListing.findById(claim.listing);
      if (listing && listing.status !== 'expired' && listing.status !== 'cancelled' && listing.status !== 'completed') {
        listing.quantity += claim.quantityClaimed;
        listing.status = 'live';
        await listing.save();
      }
    }
  } catch (error) {
    console.error('Error expiring reservations:', error);
  }
};

// @route   GET /api/claims
// @desc    Get user's claims (as buyer or seller)
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    await expireOldReservations();
    
    const { status, as } = req.query;
    
    let query = {};
    
    if (as === 'seller') {
      query.vendor = req.user._id;
    } else {
      query.claimant = req.user._id;
    }
    
    if (status) {
      if (status === 'active') {
        query.status = 'reserved';
      } else if (status === 'completed') {
        query.status = 'completed';
      } else if (status === 'history') {
        query.status = { $in: ['completed', 'expired', 'cancelled'] };
      } else {
        query.status = status;
      }
    }
    
    const claims = await Claim.find(query)
      .populate('listing', 'title category imageUrl location price isFree unit quantity expiryTime')
      .populate('claimant', 'name phone email')
      .populate('vendor', 'name businessName phone email')
      .sort({ createdAt: -1 });
    
    res.json(claims);
  } catch (error) {
    console.error('Error fetching claims:', error);
    res.status(500).json({ message: 'Error fetching claims', error: error.message });
  }
});

// @route   GET /api/claims/:id
// @desc    Get single claim
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id)
      .populate('listing')
      .populate('claimant', 'name phone email')
      .populate('vendor', 'name businessName phone email location');
    
    if (!claim) {
      return res.status(404).json({ message: 'Claim not found' });
    }
    
    if (claim.claimant._id.toString() !== req.user._id.toString() && 
        claim.vendor._id.toString() !== req.user._id.toString() &&
        req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to view this claim' });
    }
    
    res.json(claim);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching claim', error: error.message });
  }
});

// @route   POST /api/claims
// @desc    Create a new claim (reserve food) - with race condition prevention
// @access  Private (Users, Vendors, NGOs - NOT Admin)
router.post('/', protect, async (req, res) => {
  try {
    // Admin cannot claim food
    if (req.user.role === 'admin') {
      return res.status(403).json({ message: 'Admin account cannot claim food' });
    }
    
    const { listingId, quantity } = req.body;
    
    if (!listingId || !quantity) {
      return res.status(400).json({ message: 'Listing ID and quantity are required' });
    }

    const claimQuantity = parseInt(quantity);
    if (!claimQuantity || claimQuantity < 1) {
      return res.status(400).json({ message: 'Please select a valid quantity' });
    }

    // Clean up expired reservations first
    await expireOldReservations();
    
    // CHECK: User can only have ONE active reservation at a time
    const existingActiveReservation = await Claim.findOne({
      claimant: req.user._id,
      status: 'reserved'
    }).populate('listing', 'title');
    
    if (existingActiveReservation) {
      return res.status(400).json({ 
        message: `You already have an active reservation for "${existingActiveReservation.listing?.title || 'another item'}". Please complete or cancel it first.`,
        hasExistingReservation: true
      });
    }
    
    // ATOMIC OPERATION: Use findOneAndUpdate to prevent race conditions
    // This atomically checks conditions AND updates in one operation
    const listing = await FoodListing.findOneAndUpdate(
      {
        _id: listingId,
        status: 'live',
        quantity: { $gte: claimQuantity },
        expiryTime: { $gt: new Date() }
      },
      {
        $inc: { quantity: -claimQuantity }
      },
      { 
        new: true // Return the updated document
      }
    ).populate('vendor', 'name businessName');
    
    // If no listing found or conditions not met
    if (!listing) {
      // Check why it failed to give proper error message
      const checkListing = await FoodListing.findById(listingId);
      
      if (!checkListing) {
        return res.status(404).json({ message: 'Listing not found' });
      }
      if (checkListing.status !== 'live') {
        return res.status(400).json({ message: 'This listing is no longer available' });
      }
      if (new Date() > new Date(checkListing.expiryTime)) {
        checkListing.status = 'expired';
        await checkListing.save();
        return res.status(400).json({ message: 'This listing has expired' });
      }
      if (checkListing.quantity < claimQuantity) {
        return res.status(400).json({ 
          message: `Only ${checkListing.quantity} ${checkListing.unit} available. Someone may have just reserved some. Please try with a smaller quantity.`,
          availableQuantity: checkListing.quantity
        });
      }
      return res.status(400).json({ message: 'Unable to reserve. Please try again.' });
    }
    
    // Can't claim own listing - rollback if needed
    if (listing.vendor._id.toString() === req.user._id.toString()) {
      // Restore the quantity
      await FoodListing.findByIdAndUpdate(listingId, { $inc: { quantity: claimQuantity } });
      return res.status(400).json({ message: 'You cannot claim your own listing' });
    }
    
    // Calculate impact
    const { foodSavedKg, carbonSavedKg } = calculateImpact(claimQuantity, listing.unit);
    
    // Create reservation expiry time (1 hour from now)
    const reservationExpiry = new Date(Date.now() + RESERVATION_TIME_LIMIT * 60 * 1000);
    
    // Create the claim
    const claim = await Claim.create({
      listing: listingId,
      claimant: req.user._id,
      vendor: listing.vendor._id,
      quantityClaimed: claimQuantity,
      reservationExpiry,
      foodSavedKg,
      carbonSavedKg,
      status: 'reserved'
    });
    
    // If all quantity claimed, mark listing as reserved
    if (listing.quantity <= 0) {
      await FoodListing.findByIdAndUpdate(listingId, { status: 'reserved' });
    }
    
    // Populate and return
    const populatedClaim = await Claim.findById(claim._id)
      .populate('listing', 'title category imageUrl location price isFree unit expiryTime')
      .populate('vendor', 'name businessName phone email');
    
    // Emit socket events for real-time updates
    const io = req.app.get('io');
    if (io) {
      // Notify vendor
      io.emit('new-claim', {
        vendorId: listing.vendor._id,
        claim: populatedClaim,
        message: `${req.user.name} reserved ${claimQuantity} ${listing.unit} of "${listing.title}"`
      });
      
      // Notify all users to refresh listings (real-time update)
      io.emit('listing-updated', {
        listingId: listingId,
        newQuantity: listing.quantity,
        status: listing.quantity <= 0 ? 'reserved' : 'live'
      });
    }
    
    res.status(201).json({ 
      message: `Reserved successfully! Pick up within 1 hour.`,
      claim: populatedClaim
    });
  } catch (error) {
    console.error('Error creating claim:', error);
    res.status(500).json({ message: 'Error creating claim', error: error.message });
  }
});

// @route   PUT /api/claims/:id/complete
// @desc    Mark claim as picked up (by vendor/seller)
// @access  Private (Vendor)
router.put('/:id/complete', protect, async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id)
      .populate('listing')
      .populate('claimant', 'name');
    
    if (!claim) {
      return res.status(404).json({ message: 'Claim not found' });
    }
    
    // Verify vendor owns this claim
    if (claim.vendor.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only the seller can mark this as picked up' });
    }
    
    if (claim.status !== 'reserved') {
      return res.status(400).json({ message: 'This claim is not in reserved status' });
    }
    
    // Update claim to completed
    claim.status = 'completed';
    claim.completedAt = new Date();
    await claim.save();
    
    // Check if listing should be marked as completed
    const listing = await FoodListing.findById(claim.listing._id);
    if (listing) {
      // Check if there are any remaining active reservations for this listing
      const activeReservations = await Claim.countDocuments({
        listing: listing._id,
        status: 'reserved'
      });
      
      // If no more quantity and no active reservations, mark as completed
      if (listing.quantity <= 0 && activeReservations === 0) {
        listing.status = 'completed';
        await listing.save();
      }
    }
    
    // Update user stats
    await User.findByIdAndUpdate(claim.vendor, {
      $inc: {
        totalFoodSaved: claim.foodSavedKg,
        totalMealsProvided: claim.quantityClaimed
      }
    });
    
    await User.findByIdAndUpdate(claim.claimant._id, {
      $inc: {
        totalMealsProvided: claim.quantityClaimed
      }
    });
    
    // Emit socket events for real-time updates
    const io = req.app.get('io');
    if (io) {
      io.emit('claim-completed', {
        claimantId: claim.claimant._id,
        vendorId: claim.vendor,
        claim,
        message: `Pickup of "${claim.listing.title}" confirmed!`
      });
      
      // Update listings for all users
      io.emit('listing-updated', {
        listingId: claim.listing._id,
        status: listing?.status
      });
    }
    
    res.json({ message: 'Pickup confirmed successfully!', claim });
  } catch (error) {
    console.error('Error completing claim:', error);
    res.status(500).json({ message: 'Error completing claim', error: error.message });
  }
});

// @route   PUT /api/claims/:id/cancel
// @desc    Cancel a claim (by buyer or seller)
// @access  Private
router.put('/:id/cancel', protect, async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id).populate('listing', 'title');
    
    if (!claim) {
      return res.status(404).json({ message: 'Claim not found' });
    }
    
    // Check authorization
    if (claim.claimant.toString() !== req.user._id.toString() && 
        claim.vendor.toString() !== req.user._id.toString() &&
        req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to cancel this claim' });
    }
    
    if (claim.status !== 'reserved') {
      return res.status(400).json({ message: 'Can only cancel active reservations' });
    }
    
    // Update claim to cancelled
    claim.status = 'cancelled';
    await claim.save();
    
    // Restore listing quantity atomically
    const listing = await FoodListing.findOneAndUpdate(
      { 
        _id: claim.listing._id,
        status: { $nin: ['expired', 'cancelled', 'completed'] }
      },
      { 
        $inc: { quantity: claim.quantityClaimed },
        $set: { status: 'live' }
      },
      { new: true }
    );
    
    // Emit socket events for real-time updates
    const io = req.app.get('io');
    if (io) {
      io.emit('claim-cancelled', {
        vendorId: claim.vendor,
        claimantId: claim.claimant,
        listingId: claim.listing._id,
        message: 'Reservation cancelled'
      });
      
      // Update listings for all users (quantity restored)
      io.emit('listing-updated', {
        listingId: claim.listing._id,
        newQuantity: listing?.quantity,
        status: 'live'
      });
    }
    
    res.json({ message: 'Reservation cancelled successfully', claim });
  } catch (error) {
    console.error('Error cancelling claim:', error);
    res.status(500).json({ message: 'Error cancelling claim', error: error.message });
  }
});

module.exports = router;
