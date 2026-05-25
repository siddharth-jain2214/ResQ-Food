const jwt = require('jsonwebtoken');
const User = require('../models/User');

const socketHandler = (io) => {
  // Authentication middleware for socket connections
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        // Allow unauthenticated connections for public features
        socket.user = null;
        return next();
      }
      
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      
      if (!user) {
        return next(new Error('User not found'));
      }
      
      socket.user = user;
      next();
    } catch (error) {
      // Allow connection but mark as unauthenticated
      socket.user = null;
      next();
    }
  });
  
  io.on('connection', (socket) => {
    console.log(`🔌 Socket connected: ${socket.id}`);
    
    // Join user-specific room if authenticated
    if (socket.user) {
      socket.join(`user-${socket.user._id}`);
      
      // Join role-specific room
      if (socket.user.role === 'vendor') {
        socket.join(`vendor-${socket.user._id}`);
        socket.join('vendors');
      } else if (socket.user.role === 'ngo') {
        socket.join('ngos');
      }
      
      console.log(`👤 User ${socket.user.name} joined their rooms`);
    }
    
    // Join a chat room for a specific listing
    socket.on('join-chat', ({ listingId }) => {
      socket.join(`chat-${listingId}`);
      console.log(`💬 Socket ${socket.id} joined chat for listing ${listingId}`);
    });
    
    // Leave chat room
    socket.on('leave-chat', ({ listingId }) => {
      socket.leave(`chat-${listingId}`);
      console.log(`💬 Socket ${socket.id} left chat for listing ${listingId}`);
    });
    
    // Join location-based room for notifications
    socket.on('join-location', ({ latitude, longitude, radius }) => {
      // Create a grid-based room for approximate location
      // This is a simplified approach - in production, use geospatial indexing
      const latGrid = Math.floor(latitude * 10) / 10;
      const lngGrid = Math.floor(longitude * 10) / 10;
      const locationRoom = `location-${latGrid}-${lngGrid}`;
      
      socket.join(locationRoom);
      socket.locationRoom = locationRoom;
      socket.userLocation = { latitude, longitude, radius };
      
      console.log(`📍 Socket ${socket.id} joined location room ${locationRoom}`);
    });
    
    // Update location
    socket.on('update-location', ({ latitude, longitude }) => {
      if (socket.locationRoom) {
        socket.leave(socket.locationRoom);
      }
      
      const latGrid = Math.floor(latitude * 10) / 10;
      const lngGrid = Math.floor(longitude * 10) / 10;
      const locationRoom = `location-${latGrid}-${lngGrid}`;
      
      socket.join(locationRoom);
      socket.locationRoom = locationRoom;
      socket.userLocation = { ...socket.userLocation, latitude, longitude };
    });
    
    // Send message in chat
    socket.on('send-message', async ({ listingId, receiverId, content }) => {
      if (!socket.user) {
        socket.emit('error', { message: 'Authentication required' });
        return;
      }
      
      // Emit to chat room
      io.to(`chat-${listingId}`).emit('new-message', {
        sender: {
          _id: socket.user._id,
          name: socket.user.name,
          profileImage: socket.user.profileImage
        },
        content,
        listingId,
        createdAt: new Date()
      });
      
      // Notify receiver
      io.to(`user-${receiverId}`).emit('new-message-notification', {
        senderId: socket.user._id,
        senderName: socket.user.name,
        listingId,
        preview: content.substring(0, 50)
      });
    });
    
    // Typing indicator
    socket.on('typing', ({ listingId, isTyping }) => {
      socket.to(`chat-${listingId}`).emit('user-typing', {
        userId: socket.user?._id,
        userName: socket.user?.name,
        isTyping
      });
    });
    
    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`🔌 Socket disconnected: ${socket.id}`);
    });
  });
  
  // Helper function to notify nearby users about new listings
  io.notifyNearbyUsers = (listing) => {
    // Broadcast to all connected clients
    // In production, filter by location
    io.emit('new-listing-nearby', {
      listingId: listing._id,
      title: listing.title,
      category: listing.category,
      price: listing.price,
      isFree: listing.isFree,
      location: listing.location,
      vendorName: listing.vendor?.businessName || listing.vendor?.name
    });
  };
};

module.exports = socketHandler;
