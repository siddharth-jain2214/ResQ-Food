const mongoose = require('mongoose');

const foodListingSchema = new mongoose.Schema({
  vendor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true
  },
  description: {
    type: String,
    trim: true,
    default: ''
  },
  category: {
    type: String,
    enum: ['meals', 'bakery', 'fruits', 'vegetables', 'snacks', 'beverages', 'other'],
    required: true
  },
  quantity: {
    type: Number,
    required: [true, 'Quantity is required'],
    min: 1
  },
  unit: {
    type: String,
    enum: ['kg', 'plates', 'packets', 'pieces', 'liters', 'servings'],
    default: 'plates'
  },
  originalPrice: {
    type: Number,
    default: 0
  },
  price: {
    type: Number,
    default: 0 // 0 means free
  },
  isFree: {
    type: Boolean,
    default: false
  },
  imageUrl: {
    type: String,
    default: ''
  },
  // Location
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    },
    address: {
      type: String,
      required: true
    }
  },
  // Time constraints
  expiryTime: {
    type: Date,
    required: [true, 'Expiry time is required']
  },
  pickupStartTime: {
    type: Date
  },
  pickupEndTime: {
    type: Date
  },
  // Status
  status: {
    type: String,
    enum: ['live', 'reserved', 'completed', 'expired', 'cancelled'],
    default: 'live'
  },
  // Dietary info
  isVegetarian: {
    type: Boolean,
    default: true
  },
  allergens: [{
    type: String
  }],
  // Stats
  viewCount: {
    type: Number,
    default: 0
  },
  // For NGO bulk pickups
  minQuantityForNGO: {
    type: Number,
    default: 1
  }
}, {
  timestamps: true
});

// Index for geo queries and status filtering
foodListingSchema.index({ 'location': '2dsphere' });
foodListingSchema.index({ status: 1, expiryTime: 1 });
foodListingSchema.index({ vendor: 1, status: 1 });

// Virtual for checking if expired
foodListingSchema.virtual('isExpired').get(function() {
  return new Date() > this.expiryTime;
});

// Auto-expire listings
foodListingSchema.pre('find', function() {
  // This will be handled by a scheduled job or on-demand
});

module.exports = mongoose.model('FoodListing', foodListingSchema);
