import { create } from 'zustand';
import api from '../utils/api';

const useClaimStore = create((set, get) => ({
  claims: [],
  vendorClaims: [],
  currentClaim: null,
  isLoading: false,
  error: null,

  // Fetch user's claims
  fetchClaims: async (status = '') => {
    set({ isLoading: true });
    try {
      const url = status ? `/claims?status=${status}` : '/claims';
      const response = await api.get(url);
      set({ claims: response.data, isLoading: false });
    } catch (error) {
      set({ error: error.response?.data?.message, isLoading: false });
    }
  },

  // Fetch vendor's received claims
  fetchVendorClaims: async (status = '') => {
    set({ isLoading: true });
    try {
      const url = status ? `/claims?role=vendor&status=${status}` : '/claims?role=vendor';
      const response = await api.get(url);
      set({ vendorClaims: response.data, isLoading: false });
    } catch (error) {
      set({ error: error.response?.data?.message, isLoading: false });
    }
  },

  // Fetch single claim
  fetchClaim: async (id) => {
    set({ isLoading: true });
    try {
      const response = await api.get(`/claims/${id}`);
      set({ currentClaim: response.data, isLoading: false });
      return response.data;
    } catch (error) {
      set({ error: error.response?.data?.message, isLoading: false });
      return null;
    }
  },

  // Create claim (reserve food)
  createClaim: async (listingId, quantity, notes = '') => {
    set({ isLoading: true });
    try {
      const response = await api.post('/claims', { listingId, quantity, notes });
      set((state) => ({
        claims: [response.data.claim, ...state.claims],
        isLoading: false
      }));
      return { success: true, claim: response.data.claim, message: response.data.message };
    } catch (error) {
      set({ isLoading: false });
      return { success: false, error: error.response?.data?.message };
    }
  },

  // Complete claim (vendor confirms pickup)
  completeClaim: async (id, pickupCode = '') => {
    set({ isLoading: true });
    try {
      const response = await api.put(`/claims/${id}/complete`, { pickupCode });
      set((state) => ({
        vendorClaims: state.vendorClaims.map(c => c._id === id ? response.data.claim : c),
        currentClaim: response.data.claim,
        isLoading: false
      }));
      return { success: true, message: response.data.message };
    } catch (error) {
      set({ isLoading: false });
      return { success: false, error: error.response?.data?.message };
    }
  },

  // Cancel claim
  cancelClaim: async (id) => {
    set({ isLoading: true });
    try {
      const response = await api.put(`/claims/${id}/cancel`);
      set((state) => ({
        claims: state.claims.map(c => c._id === id ? response.data.claim : c),
        vendorClaims: state.vendorClaims.map(c => c._id === id ? response.data.claim : c),
        isLoading: false
      }));
      return { success: true };
    } catch (error) {
      set({ isLoading: false });
      return { success: false, error: error.response?.data?.message };
    }
  },

  clearCurrentClaim: () => set({ currentClaim: null })
}));

export default useClaimStore;
