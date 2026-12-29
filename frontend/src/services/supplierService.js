import { fetchWithAuth } from './api';
import { API_ENDPOINTS } from '../constants/apiEndpoints';

const notifySupplierChange = () => {
  try {
    window.dispatchEvent(new Event('supplierUpdated'));
  } catch (e) {}
};

export const supplierService = {
  async getSuppliers(search = '') {
    const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    return await fetchWithAuth(`${API_ENDPOINTS.SUPPLIERS.BASE}${query}`);
  },

  async createSupplier(supplierData) {
    const res = await fetchWithAuth(API_ENDPOINTS.SUPPLIERS.BASE, {
      method: 'POST',
      body: JSON.stringify(supplierData)
    });
    if (res && res.success) {
      notifySupplierChange();
    }
    return res;
  },

  async updateSupplier(id, supplierData) {
    const res = await fetchWithAuth(API_ENDPOINTS.SUPPLIERS.BY_ID(id), {
      method: 'PUT',
      body: JSON.stringify(supplierData)
    });
    if (res && res.success) {
      notifySupplierChange();
    }
    return res;
  },

  async updateSupplierModelParts(id, modelParts) {
    const res = await fetchWithAuth(API_ENDPOINTS.SUPPLIERS.MODEL_PARTS(id), {
      method: 'PUT',
      body: JSON.stringify({ model_parts: modelParts })
    });
    if (res && res.success) {
      notifySupplierChange();
    }
    return res;
  },

  async deleteSupplier(id) {
    const res = await fetchWithAuth(API_ENDPOINTS.SUPPLIERS.BY_ID(id), {
      method: 'DELETE'
    });
    if (res && res.success) {
      notifySupplierChange();
    }
    return res;
  }
};
