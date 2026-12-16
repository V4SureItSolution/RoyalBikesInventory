import { fetchWithAuth } from './api';
import { API_ENDPOINTS } from '../constants/apiEndpoints';

export const fittingService = {
  async getFittings(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const query = new URLSearchParams(cleanParams).toString();
    const url = `${API_ENDPOINTS.FITTINGS.BASE}${query ? `?${query}` : ''}`;
    return await fetchWithAuth(url);
  },

  async getFittingStocks() {
    return await fetchWithAuth(API_ENDPOINTS.FITTINGS.STOCK);
  },

  async updateFittingStockThreshold(stockId, minStockLevel) {
    return await fetchWithAuth(API_ENDPOINTS.FITTINGS.STOCK_BY_ID(stockId), {
      method: 'PUT',
      body: JSON.stringify({ min_stock_level: minStockLevel })
    });
  },

  async getFittingById(id) {
    return await fetchWithAuth(API_ENDPOINTS.FITTINGS.BY_ID(id));
  },

  async createFitting(fittingData) {
    return await fetchWithAuth(API_ENDPOINTS.FITTINGS.BASE, {
      method: 'POST',
      body: JSON.stringify(fittingData)
    });
  },

  async updateFitting(id, fittingData) {
    return await fetchWithAuth(API_ENDPOINTS.FITTINGS.BY_ID(id), {
      method: 'PUT',
      body: JSON.stringify(fittingData)
    });
  },

  async billFitting(id, billData) {
    return await fetchWithAuth(API_ENDPOINTS.FITTINGS.BILL(id), {
      method: 'POST',
      body: JSON.stringify(billData)
    });
  },

  async cancelFittingBill(id) {
    return await fetchWithAuth(API_ENDPOINTS.FITTINGS.CANCEL_BILL(id), {
      method: 'POST'
    });
  },

  async deleteFitting(id) {
    return await fetchWithAuth(API_ENDPOINTS.FITTINGS.BY_ID(id), {
      method: 'DELETE'
    });
  }
};
