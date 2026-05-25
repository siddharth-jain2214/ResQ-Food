const express = require('express');
const FoodListing = require('../models/FoodListing');
const Claim = require('../models/Claim');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Helper to check and update expired listings
const updateExpiredListings = async () => {
  try {
    await FoodListing.updateMany(
      { 
        status: { $in: ['live', 'reserved'] },
        expiryTime: { $lt: new Date() }
      },
      { status: 'expired' }
    );
  } catch (error) {
    console.error('Error updating expired listings:', error);
  }
};

// @route   GET /api/listings
// @desc    Get all active listings with filters
// @access  Public
router.get('/', async (req, res) => {
  try {
    await updateExpiredListings();
    
    const { 
      category, 
      isFree, 
      search
    } = req.query;
    
    // Build query - ONLY show live listings with quantity > 0 and not expired
    let query = { 
      status: 'live',
      quantity: { $gt: 0 },
      expiryTime: { $gt: new Date() }
    };
    
    if (category && category !== 'all') {
      query.category = category;
    }
    
    if (isFree === 'true') {
      query.isFree = true;
    }
    
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }
    
    const listings = await FoodListing.find(query)
      .populate('vendor', 'name businessName phone email location')
      .sort({ createdAt: -1 });
    
    res.json(listings);
  } catch (error) {
    console.error('Error fetching listings:', error);
    res.status(500).json({ message: 'Error fetching listings', error: error.message });
  }
});

// @route   GET /api/listings/map
// @desc    Get listings for map view
// @access  Public
router.get('/map', async (req, res) => {
  try {
    await updateExpiredListings();
    
    // Only show live listings with quantity > 0
    const listings = await FoodListing.find({
      status: 'live',
      quantity: { $gt: 0 },
      expiryTime: { $gt: new Date() }
    })
    .select('title category price isFree location expiryTime quantity unit vendor')
    .populate('vendor', 'name businessName')
    .limit(100);
    
    res.json(listings);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching map listings', error: error.message });
  }
});

// @route   GET /api/listings/my-listings
// @desc    Get current user's listings (as seller)
// @access  Private
router.get('/my-listings', protect, async (req, res) => {
  try {
    await updateExpiredListings();
    
    const { status } = req.query;
    
    let query = { vendor: req.user._id };
    
    if (status === 'active') {
      // Active = live and not expired
      query.status = 'live';
      query.expiryTime = { $gt: new Date() };
    } else if (status === 'completed') {
      // Completed = fully picked up OR currently reserved (pending pickup)
      query.status = { $in: ['completed', 'reserved'] };
    } else if (status === 'expired') {
      // Expired = expired, cancelled, or past expiry time
      query.$or = [
        { status: 'expired' },
        { status: 'cancelled' },
        { status: 'live', expiryTime: { $lt: new Date() } }
      ];
    }
    
    const listings = await FoodListing.find(query)
      .sort({ createdAt: -1 });
    
    // Get claim counts and details for each listing
    const listingsWithClaims = await Promise.all(
      listings.map(async (listing) => {
        const claimCount = await Claim.countDocuments({ 
          listing: listing._id,
          status: { $in: ['reserved', 'completed'] }
        });
        const completedCount = await Claim.countDocuments({
          listing: listing._id,
          status: 'completed'
        });
        return {
          ...listing.toObject(),
          claimCount,
          completedCount
        };
      })
    );
    
    res.json(listingsWithClaims);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching your listings', error: error.message });
  }
});

// @route   GET /api/listings/:id
// @desc    Get single listing
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const listing = await FoodListing.findById(req.params.id)
      .populate('vendor', 'name businessName phone email location');
    
    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }
    
    // Increment view count
    listing.viewCount = (listing.viewCount || 0) + 1;
    await listing.save();
    
    res.json(listing);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching listing', error: error.message });
  }
});

// @route   POST /api/listings
// @desc    Create a new listing
// @access  Private (Vendors only)
router.post('/', protect, async (req, res) => {
  try {
    if (req.user.role !== 'vendor') {
      return res.status(403).json({ message: 'Only vendors can post food listings' });
    }
    
    const {
      title,
      description,
      category,
      quantity,
      unit,
      originalPrice,
      price,
      imageUrl,
      location,
      expiryTime,
      isVegetarian
    } = req.body;
    
    if (!title || !category || !quantity || !location || !expiryTime) {
      return res.status(400).json({ message: 'Please fill all required fields' });
    }
    
    if (!location.coordinates || !location.address) {
      return res.status(400).json({ message: 'Please provide pickup location' });
    }
    
    const listing = await FoodListing.create({
      vendor: req.user._id,
      title,
      description: description || '',
      category,
      quantity: parseInt(quantity),
      unit: unit || 'plates',
      originalPrice: parseFloat(originalPrice) || 0,
      price: parseFloat(price) || 0,
      isFree: parseFloat(price) === 0,
      imageUrl: imageUrl || '',
      location: {
        type: 'Point',
        coordinates: location.coordinates,
        address: location.address
      },
      expiryTime: new Date(expiryTime),
      isVegetarian: isVegetarian !== false,
      status: 'live'
    });
    
    const io = req.app.get('io');
    if (io) {
      io.emit('new-listing', {
        listing: await listing.populate('vendor', 'name businessName'),
        message: `New food available: ${title}`
      });
    }
    
    res.status(201).json({ message: 'Listing created successfully', listing });
  } catch (error) {
    console.error('Error creating listing:', error);
    res.status(500).json({ message: 'Error creating listing', error: error.message });
  }
});

// @route   PUT /api/listings/:id
// @desc    Update a listing
// @access  Private (owner only)
router.put('/:id', protect, async (req, res) => {
  try {
    let listing = await FoodListing.findById(req.params.id);
    
    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }
    
    if (listing.vendor.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to update this listing' });
    }
    
    if (listing.status === 'completed') {
      return res.status(400).json({ message: 'Cannot update a completed listing' });
    }
    
    const updates = req.body;
    if (updates.price !== undefined) {
      updates.isFree = parseFloat(updates.price) === 0;
    }
    
    if (updates.location) {
      updates.location = {
        type: 'Point',
        coordinates: updates.location.coordinates,
        address: updates.location.address
      };
    }
    
    listing = await FoodListing.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );
    
    res.json({ message: 'Listing updated successfully', listing });
  } catch (error) {
    res.status(500).json({ message: 'Error updating listing', error: error.message });
  }
});

// @route   DELETE /api/listings/:id
// @desc    Delete a listing
// @access  Private (owner or admin)
router.delete('/:id', protect, async (req, res) => {
  try {
    const listing = await FoodListing.findById(req.params.id);
    
    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }
    
    if (listing.vendor.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this listing' });
    }
    
    // Cancel any active claims first
    await Claim.updateMany(
      { listing: listing._id, status: 'reserved' },
      { status: 'cancelled' }
    );
    
    await FoodListing.findByIdAndDelete(req.params.id);
    
    res.json({ message: 'Listing deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting listing', error: error.message });
  }
});

module.exports = router;
