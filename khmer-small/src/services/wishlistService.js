// src/services/wishlistService.js
import api from './api';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const MOCK_KEY = 'mock_wishlist';

function readMockList() {
  try {
    const saved = localStorage.getItem(MOCK_KEY);
    if (!saved) {
      return [
        { id: 1, product_id: 1, name: 'ក្រមាខេត្តសៀមរាប', price: 45.0, image_url: null }
      ];
    }
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeMockList(items) {
  try {
    localStorage.setItem(MOCK_KEY, JSON.stringify(items));
  } catch (err) {
    console.warn('Failed to write mock wishlist:', err);
  }
}

export const wishlistService = {
  // ទាញយកបញ្ជី Wishlist ទាំងអស់
  getWishlist: async () => {
    if (USE_MOCK) {
      const items = readMockList();
      return { data: items, items };
    }
    const response = await api.get('/wishlist');
    return response.data;
  },

  // បន្ថែមផលិតផលចូល Wishlist
  addToWishlist: async (productId) => {
    const id = Number(productId) || productId;
    if (USE_MOCK) {
      const items = readMockList();
      const exists = items.some((i) => String(i.id) === String(id) || String(i.product_id) === String(id));
      if (!exists) {
        items.push({ id, product_id: id, added_at: new Date().toISOString() });
        writeMockList(items);
      }
      return { success: true, data: items, items };
    }
    const response = await api.post('/wishlist', { productId: id, product_id: id });
    return response.data;
  },

  // លុបផលិតផលចេញពី Wishlist
  removeFromWishlist: async (productId) => {
    const id = Number(productId) || productId;
    if (USE_MOCK) {
      const items = readMockList().filter(
        (i) => String(i.id) !== String(id) && String(i.product_id) !== String(id)
      );
      writeMockList(items);
      return { success: true, data: items, items };
    }
    const response = await api.delete(`/wishlist/${encodeURIComponent(id)}`);
    return response.data;
  },

  // Aliases for compatibility with stores/components
  getAll() {
    return this.getWishlist();
  },
  add(productId) {
    return this.addToWishlist(productId);
  },
  remove(productId) {
    return this.removeFromWishlist(productId);
  }
};

export default wishlistService;