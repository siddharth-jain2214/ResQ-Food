const mongoose = require('mongoose');

const ratingSchema = new mongoose.Schema({
  vendor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  claimant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  listing: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FoodListing',
    required: true
  },
  claim: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Claim',
    required: true
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  comment: {
    type: String,
    trim: true,
    default: ''
  },
  // Rating categories
  foodQuality: {
    type: Number,
    min: 1,
    max: 5
  },
  accuracy: {
    type: Number,
    min: 1,
    max: 5
  },
  communication: {
    type: Number,
    min: 1,
    max: 5
  }
}, {
  timestamps: true
});

// Ensure one rating per claim
ratingSchema.index({ claim: 1 }, { unique: true });
ratingSchema.index({ vendor: 1 });

// Update vendor's average rating after save
ratingSchema.post('save', async function() {
  const Rating = this.constructor;
  const User = mongoose.model('User');
  
  const stats = await Rating.aggregate([
    { $match: { vendor: this.vendor } },
    {
      $group: {
        _id: '$vendor',
        averageRating: { $avg: '$rating' },
        totalRatings: { $sum: 1 }
      }
    }
  ]);
  
  if (stats.length > 0) {
    await User.findByIdAndUpdate(this.vendor, {
      averageRating: Math.round(stats[0].averageRating * 10) / 10,
      totalRatings: stats[0].totalRatings
    });
  }
});

module.exports = mongoose.model('Rating', ratingSchema);
