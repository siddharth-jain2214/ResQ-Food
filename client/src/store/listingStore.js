import { create } from 'zustand';
import api from '../utils/api';

const useListingStore = create((set, get) => ({
  listings: [],
  myListings: [],
  currentListing: null,
  isLoading: false,
  error: null,
  filters: {
    category: '',
    isFree: false,
    isVegetarian: false,
    radius: 10
  },

  // Fetch all listings
  fetchListings: async (params = {}) => {
    set({ isLoading: true });
    try {
      const queryParams = new URLSearchParams();
      const filters = get().filters;
      
      if (filters.category) queryParams.append('category', filters.category);
      if (filters.isFree) queryParams.append('isFree', 'true');
      if (filters.isVegetarian) queryParams.append('isVegetarian', 'true');
      if (params.longitude) queryParams.append('longitude', params.longitude);
      if (params.latitude) queryParams.append('latitude', params.latitude);
      queryParams.append('radius', filters.radius);
      
      const response = await api.get(`/listings?${queryParams}`);
      set({ listings: response.data, isLoading: false });
    } catch (error) {
      set({ error: error.response?.data?.message, isLoading: false });
    }
  },

  // Fetch listings for map
  fetchMapListings: async (params = {}) => {
    try {
      const queryParams = new URLSearchParams();
      if (params.longitude) queryParams.append('longitude', params.longitude);
      if (params.latitude) queryParams.append('latitude', params.latitude);
      if (params.radius) queryParams.append('radius', params.radius);
      
      const response = await api.get(`/listings/map?${queryParams}`);
      set({ listings: response.data });
      return response.data;
    } catch (error) {
      console.error('Error fetching map listings:', error);
      return [];
    }
  },

  // Fetch my listings (vendor)
  fetchMyListings: async (status = '') => {
    set({ isLoading: true });
    try {
      const url = status ? `/listings/my-listings?status=${status}` : '/listings/my-listings';
      const response = await api.get(url);
      set({ myListings: response.data, isLoading: false });
    } catch (error) {
      set({ error: error.response?.data?.message, isLoading: false });
    }
  },

  // Fetch single listing
  fetchListing: async (id) => {
    set({ isLoading: true });
    try {
      const response = await api.get(`/listings/${id}`);
      set({ currentListing: response.data, isLoading: false });
      return response.data;
    } catch (error) {
      set({ error: error.response?.data?.message, isLoading: false });
      return null;
    }
  },

  // Create listing
  createListing: async (listingData) => {
    set({ isLoading: true });
    try {
      const response = await api.post('/listings', listingData);
      set((state) => ({
        myListings: [response.data.listing, ...state.myListings],
        isLoading: false
      }));
      return { success: true, listing: response.data.listing };
    } catch (error) {
      set({ isLoading: false });
      return { success: false, error: error.response?.data?.message };
    }
  },

  // Update listing
  updateListing: async (id, updateData) => {
    set({ isLoading: true });
    try {
      const response = await api.put(`/listings/${id}`, updateData);
      set((state) => ({
        myListings: state.myListings.map(l => l._id === id ? response.data.listing : l),
        currentListing: response.data.listing,
        isLoading: false
      }));
      return { success: true };
    } catch (error) {
      set({ isLoading: false });
      return { success: false, error: error.response?.data?.message };
    }
  },

  // Delete listing
  deleteListing: async (id) => {
    try {
      await api.delete(`/listings/${id}`);
      set((state) => ({
        myListings: state.myListings.filter(l => l._id !== id),
        listings: state.listings.filter(l => l._id !== id)
      }));
      return { success: true };
    } catch (error) {
      return { success: false, error: error.response?.data?.message };
    }
  },

  // Set filters
  setFilters: (newFilters) => {
    set((state) => ({
      filters: { ...state.filters, ...newFilters }
    }));
  },

  // Clear current listing
  clearCurrentListing: () => set({ currentListing: null }),

  // Add new listing from socket
  addListingFromSocket: (listing) => {
    set((state) => ({
      listings: [listing, ...state.listings]
    }));
  }
}));

export default useListingStore;
