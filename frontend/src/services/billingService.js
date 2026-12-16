import { fetchWithAuth } from './api';
import { API_ENDPOINTS } from '../constants/apiEndpoints';

export const billingService = {
  async getFittingProducts(search = '') {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return await fetchWithAuth(`${API_ENDPOINTS.BILLING.PRODUCTS}${query}`);
  },

  async getBills(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const query = new URLSearchParams(cleanParams).toString();
    const url = `${API_ENDPOINTS.BILLING.BASE}${query ? `?${query}` : ''}`;
    return await fetchWithAuth(url);
  },

  async getBillById(id) {
    return await fetchWithAuth(API_ENDPOINTS.BILLING.BY_ID(id));
  },

  async createBill(billData) {
    return await fetchWithAuth(API_ENDPOINTS.BILLING.BASE, {
      method: 'POST',
      body: JSON.stringify(billData)
    });
  },

  async updateBill(id, billData) {
    return await fetchWithAuth(API_ENDPOINTS.BILLING.BY_ID(id), {
      method: 'PUT',
      body: JSON.stringify(billData)
    });
  },

  async cancelBill(id) {
    const res = await fetchWithAuth(API_ENDPOINTS.BILLING.CANCEL(id), {
      method: 'POST'
    });
    if (res && res.success) {
      window.dispatchEvent(new Event('fittingStockUpdated'));
    }
    return res;
  },

  async deleteBill(id) {
    const res = await fetchWithAuth(API_ENDPOINTS.BILLING.BY_ID(id), {
      method: 'DELETE'
    });
    if (res && res.success) {
      window.dispatchEvent(new Event('fittingStockUpdated'));
    }
    return res;
  },

  async recordPayment(id, paymentData) {
    return await fetchWithAuth(API_ENDPOINTS.BILLING.PAYMENTS(id), {
      method: 'POST',
      body: JSON.stringify(paymentData)
    });
  },

  async updatePaymentDetails(id, paymentData) {
    return await fetchWithAuth(API_ENDPOINTS.BILLING.PAYMENT_DETAILS(id), {
      method: 'PUT',
      body: JSON.stringify(paymentData)
    });
  }
};
