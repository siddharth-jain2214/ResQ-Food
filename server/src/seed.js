const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

// Models
const User = require('./models/User');
const FoodListing = require('./models/FoodListing');
const Claim = require('./models/Claim');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/resqfood';

const seedData = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');
    
    // Clear ALL existing data for fresh start
    await User.deleteMany({});
    await FoodListing.deleteMany({});
    await Claim.deleteMany({});
    console.log('Cleared all existing data');
    
    // Create only admin account
    const admin = await User.create({
      name: 'Admin',
      email: 'admin@resqfood.com',
      password: 'admin123',
      role: 'admin',
      phone: '+91 9999999999',
      isVerified: true,
      isActive: true
    });
    
    console.log('\n✅ Database reset successfully!');
    console.log('\n📧 Admin Account Created:');
    console.log('   Email: admin@resqfood.com');
    console.log('   Password: admin123');
    console.log('\n🚀 Now register genuine users through the website!');
    
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

seedData();
