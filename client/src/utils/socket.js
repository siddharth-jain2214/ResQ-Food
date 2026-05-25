import { io } from 'socket.io-client';

let socket = null;

export const initSocket = (token) => {
  if (socket) {
    socket.disconnect();
  }
  
  socket = io('/', {
    auth: { token },
    transports: ['websocket', 'polling']
  });
  
  socket.on('connect', () => {
    console.log('🔌 Socket connected');
  });
  
  socket.on('disconnect', () => {
    console.log('🔌 Socket disconnected');
  });
  
  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error);
  });
  
  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

// Join a chat room
export const joinChat = (listingId) => {
  if (socket) {
    socket.emit('join-chat', { listingId });
  }
};

// Leave a chat room
export const leaveChat = (listingId) => {
  if (socket) {
    socket.emit('leave-chat', { listingId });
  }
};

// Join location-based notifications
export const joinLocation = (latitude, longitude, radius = 5) => {
  if (socket) {
    socket.emit('join-location', { latitude, longitude, radius });
  }
};

// Update location
export const updateLocation = (latitude, longitude) => {
  if (socket) {
    socket.emit('update-location', { latitude, longitude });
  }
};

export default socket;
