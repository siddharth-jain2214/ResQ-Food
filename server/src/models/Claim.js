const mongoose = require('mongoose');

const claimSchema = new mongoose.Schema({
  listing: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FoodListing',
    required: true
  },
  claimant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  vendor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['reserved', 'completed', 'expired', 'cancelled'],
    default: 'reserved'
  },
  quantityClaimed: {
    type: Number,
    required: true,
    min: 1
  },
  // Reservation expires after 30 minutes by default
  reservationExpiry: {
    type: Date,
    required: true
  },
  // Pickup confirmation
  pickupCode: {
    type: String,
    default: function() {
      return Math.random().toString(36).substring(2, 8).toUpperCase();
    }
  },
  completedAt: {
    type: Date
  },
  // For analytics
  foodSavedKg: {
    type: Number,
    default: 0
  },
  carbonSavedKg: {
    type: Number,
    default: 0
  },
  notes: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

// Index for efficient queries
claimSchema.index({ listing: 1, status: 1 });
claimSchema.index({ claimant: 1, status: 1 });
claimSchema.index({ vendor: 1, status: 1 });

module.exports = mongoose.model('Claim', claimSchema);
