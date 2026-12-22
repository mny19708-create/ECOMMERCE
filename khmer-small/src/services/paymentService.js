// src/services/paymentService.js
import api from './api';

export const paymentService = {
  async generateKhqr(orderId) {
    const res = await api.post('/payments/khqr/generate', { orderId });
    return res.data?.data ?? res.data;
  },

  async checkKhqr(orderId) {
    const res = await api.post('/payments/khqr/check', { orderId });
    return res.data?.data ?? res.data;
  },

  async getOrderStatus(orderId) {
    const res = await api.get(`/orders/${orderId}/status`);
    return res.data?.data ?? res.data;
  }
};

export default paymentService;