import { fetchWithAuth } from './api';
import { API_ENDPOINTS } from '../constants/apiEndpoints';

const DEFAULT_VENDORS = [
  { id: 1, name: 'ROYAL ENFIELD DISTRIBUTORS', phone: '04443537237', city: 'Chennai' },
  { id: 2, name: 'HARDEEP HONDA', phone: '9841000001', city: 'Chennai' },
  { id: 3, name: 'HERO MOTOCORP DEALERS', phone: '9841000002', city: 'Chennai' },
  { id: 4, name: 'SRI MOTORS', phone: '9841000003', city: 'Chennai' },
  { id: 5, name: 'MADRAS MOTORS', phone: '9841000004', city: 'Chennai' },
  { id: 6, name: 'RNS MOTORS', phone: '9841000005', city: 'Chennai' }
];

export const vendorService = {
  getStoredVendors() {
    try {
      const raw = localStorage.getItem('royalbikes_vendors');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((v, idx) =>
            typeof v === 'string'
              ? { id: idx + 1, name: v.toUpperCase(), phone: '', city: '' }
              : { id: v.id || idx + 1, name: String(v.name || '').toUpperCase(), phone: v.phone || '', city: v.city || '' }
          );
        }
      }
    } catch (e) {}
    return DEFAULT_VENDORS;
  },

  syncLocalStorageVendors(vendorsList) {
    try {
      localStorage.setItem('royalbikes_vendors', JSON.stringify(vendorsList));
      window.dispatchEvent(new Event('vendorUpdated'));
    } catch (e) {}
  },

  async getAllVendors() {
    const local = this.getStoredVendors();
    try {
      const res = await fetchWithAuth(API_ENDPOINTS.VENDORS.BASE);
      if (res && res.success && Array.isArray(res.data)) {
        const byName = new Map();
        res.data.forEach((v) => {
          const key = String(v.name || '').trim().toUpperCase();
          if (key) byName.set(key, v);
        });
        local.forEach((v) => {
          const key = String(v.name || '').trim().toUpperCase();
          if (key && !byName.has(key)) {
            byName.set(key, v);
          }
        });
        const merged = Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
        this.syncLocalStorageVendors(merged);
        return merged;
      }
    } catch (err) {
      console.warn('Fallback to stored vendors:', err);
    }
    return local;
  },

  async createVendor(vendorData) {
    const cleanName = String(vendorData.name || '').trim().toUpperCase();
    const payload = {
      name: cleanName,
      phone: String(vendorData.phone || '').trim(),
      city: String(vendorData.city || '').trim()
    };
    const res = await fetchWithAuth(API_ENDPOINTS.VENDORS.BASE, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res && res.success && res.data) {
      const current = this.getStoredVendors();
      const exists = current.some((v) => String(v.name || '').toUpperCase() === res.data.name.toUpperCase());
      const updated = exists ? current : [...current, res.data];
      this.syncLocalStorageVendors(updated);
    }
    return res;
  }
};
