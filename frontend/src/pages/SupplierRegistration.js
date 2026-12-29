import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  X,
  CheckCircle,
  AlertCircle,
  Phone,
  User,
  FileText,
  Wrench
} from 'lucide-react';
import { supplierService } from '../services/supplierService';

const createEmptyForm = () => ({
  name: '',
  phone: '',
  contact_person: '',
  remarks: ''
});

export const SupplierRegistration = () => {
  const navigate = useNavigate();
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState(createEmptyForm);
  const [editingId, setEditingId] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const nameInputRef = useRef(null);

  const loadSuppliers = async () => {
    try {
      setLoading(true);
      const res = await supplierService.getSuppliers();
      if (res && res.success && Array.isArray(res.data)) {
        setSuppliers(res.data);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load suppliers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
    const handleSync = () => loadSuppliers();
    window.addEventListener('supplierUpdated', handleSync);
    return () => window.removeEventListener('supplierUpdated', handleSync);
  }, []);

  const showSuccess = (msg) => {
    setErrorMessage('');
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 4000);
  };

  const resetForm = () => {
    setFormData(createEmptyForm());
    setEditingId(null);
    setErrorMessage('');
  };

  const handleAddNew = () => {
    resetForm();
    setTimeout(() => nameInputRef.current?.focus(), 0);
  };

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errorMessage) setErrorMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanName = formData.name.trim().replace(/\s+/g, ' ');
    const cleanPhone = formData.phone.replace(/\D/g, '').trim();
    const cleanContact = formData.contact_person.trim();
    const cleanRemarks = formData.remarks.trim();

    if (!cleanName) {
      setErrorMessage('Supplier Name is required.');
      return;
    }
    if (!cleanPhone) {
      setErrorMessage('Phone Number is required.');
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      setErrorMessage('Phone Number must be exactly 10 digits.');
      return;
    }

    const isDuplicate = suppliers.some(
      (s) => s.name.trim().toLowerCase() === cleanName.toLowerCase() && s.id !== editingId
    );
    if (isDuplicate) {
      setErrorMessage(`Supplier "${cleanName}" already exists.`);
      return;
    }

    const payload = {
      name: cleanName,
      phone: cleanPhone,
      contact_person: cleanContact,
      remarks: cleanRemarks
    };

    try {
      setSaving(true);
      const res = editingId
        ? await supplierService.updateSupplier(editingId, payload)
        : await supplierService.createSupplier(payload);

      if (res && res.success) {
        await loadSuppliers();
        showSuccess(
          editingId
            ? `Supplier "${res.data.name}" updated successfully!`
            : `Supplier "${res.data.name}" registered successfully!`
        );
        resetForm();
      } else {
        setErrorMessage(res?.message || 'Failed to save supplier.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save supplier.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (supplier) => {
    setEditingId(supplier.id);
    setFormData({
      name: supplier.name || '',
      phone: String(supplier.phone || '').replace(/\D/g, '').slice(0, 10),
      contact_person: supplier.contact_person || '',
      remarks: supplier.remarks || ''
    });
    setErrorMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => nameInputRef.current?.focus(), 100);
  };

  const handleDelete = async (supplier) => {
    if (!window.confirm(`Delete supplier "${supplier.name}"?`)) return;
    try {
      setLoading(true);
      const res = await supplierService.deleteSupplier(supplier.id);
      if (res && res.success) {
        if (editingId === supplier.id) {
          resetForm();
        }
        await loadSuppliers();
        showSuccess(`Supplier "${supplier.name}" deleted successfully!`);
      } else {
        setErrorMessage(res?.message || 'Failed to delete supplier.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete supplier.');
    } finally {
      setLoading(false);
    }
  };

  const filteredSuppliers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) =>
      (s.name || '').toLowerCase().includes(q) ||
      (s.phone || '').toLowerCase().includes(q) ||
      (s.contact_person || '').toLowerCase().includes(q) ||
      (s.remarks || '').toLowerCase().includes(q)
    );
  }, [suppliers, searchQuery]);

  return (
    <div style={{ padding: '0.5rem 0' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
            Supplier Registration
          </h1>
          <p style={{ fontSize: '0.88rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>
            Register and manage Fitting suppliers with 10-digit phone number validation
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => navigate('/fitting/bike-models')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.6rem 1.15rem',
              fontSize: '0.88rem',
              fontWeight: 600,
              borderRadius: '999px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              cursor: 'pointer'
            }}
          >
            <Wrench size={15} />
            Bike Models &amp; Supplied Parts
          </button>
          <button
            type="button"
            className="btn-save-pill"
            onClick={handleAddNew}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.6rem 1.25rem', fontSize: '0.88rem' }}
          >
            <Plus size={16} />
            Add New Supplier
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {successMessage && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          backgroundColor: '#ecfdf5',
          color: '#065f46',
          border: '1px solid #a7f3d0',
          borderRadius: '8px',
          padding: '0.75rem 1rem',
          marginBottom: '1.25rem',
          fontSize: '0.9rem',
          fontWeight: 500
        }}>
          <CheckCircle size={18} />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          backgroundColor: '#fef2f2',
          color: '#991b1b',
          border: '1px solid #fecaca',
          borderRadius: '8px',
          padding: '0.75rem 1rem',
          marginBottom: '1.25rem',
          fontSize: '0.9rem',
          fontWeight: 500
        }}>
          <AlertCircle size={18} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Supplier Registration Form */}
      <div className="table-card" style={{ padding: '1.5rem', marginBottom: '1.75rem', overflow: 'visible' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
            {editingId ? 'Edit Supplier' : 'New Supplier Registration'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="btn-clear-link"
              style={{ fontSize: '0.85rem' }}
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: '1.15rem',
            marginBottom: '1.5rem'
          }}>
            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Supplier Name *</legend>
              <input
                ref={nameInputRef}
                type="text"
                name="name"
                value={formData.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                className="outlined-input"
                placeholder="Enter supplier name"
              />
            </fieldset>

            <div>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Phone Number (10 Digits) *</legend>
                <input
                  type="tel"
                  name="phone"
                  inputMode="numeric"
                  maxLength={10}
                  pattern="\d{10}"
                  value={formData.phone}
                  onChange={(e) => handleFieldChange('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
                  className="outlined-input"
                  placeholder="Enter 10-digit phone number"
                />
              </fieldset>
              <div style={{
                fontSize: '0.75rem',
                marginTop: '0.25rem',
                paddingLeft: '0.25rem',
                color: formData.phone.length === 10 ? '#059669' : '#64748b'
              }}>
                {formData.phone.length}/10 digits
              </div>
            </div>

            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Contact Person</legend>
              <input
                type="text"
                name="contact_person"
                value={formData.contact_person}
                onChange={(e) => handleFieldChange('contact_person', e.target.value)}
                className="outlined-input"
                placeholder="Enter contact person name"
              />
            </fieldset>

            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Remarks</legend>
              <input
                type="text"
                name="remarks"
                value={formData.remarks}
                onChange={(e) => handleFieldChange('remarks', e.target.value)}
                className="outlined-input"
                placeholder="Optional remarks or notes"
              />
            </fieldset>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button
              type="submit"
              disabled={saving}
              className="btn-save-pill"
              style={{ padding: '0.65rem 1.75rem', fontSize: '0.9rem' }}
            >
              {saving ? 'Saving...' : editingId ? 'Update Supplier' : 'Save Supplier'}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="btn-clear-link"
            >
              Clear
            </button>
          </div>
        </form>
      </div>

      {/* Suppliers Table */}
      <div className="table-card">
        <div className="receipt-search-banner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div className="receipt-search-box" style={{ flex: 1 }}>
            <Search size={18} color="rgba(255,255,255,0.8)" />
            <input
              type="text"
              placeholder="Search suppliers by name, 10-digit phone, contact person, or remarks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex' }}
              >
                <X size={15} />
              </button>
            )}
          </div>
          <span style={{ color: '#ffffff', fontSize: '0.84rem', fontWeight: 600 }}>
            {filteredSuppliers.length} {filteredSuppliers.length === 1 ? 'supplier' : 'suppliers'}
          </span>
        </div>

        <div className="table-responsive">
          <table className="karoda-table">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>S.NO</th>
                <th>SUPPLIER NAME</th>
                <th>PHONE NUMBER</th>
                <th>CONTACT PERSON</th>
                <th>BIKE MODELS</th>
                <th>REMARKS</th>
                <th style={{ textAlign: 'center', width: '130px' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading && suppliers.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                    Loading suppliers...
                  </td>
                </tr>
              ) : filteredSuppliers.length > 0 ? (
                filteredSuppliers.map((supplier, idx) => {
                  const modelCount = Array.isArray(supplier.model_parts) ? supplier.model_parts.length : 0;
                  return (
                    <tr key={supplier.id}>
                      <td style={{ color: '#64748b', fontWeight: 600 }}>{idx + 1}</td>
                      <td style={{ fontWeight: 600, color: '#0f172a' }}>{supplier.name}</td>
                      <td>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#334155' }}>
                          <Phone size={13} color="#64748b" />
                          <span>{supplier.phone || '—'}</span>
                        </div>
                      </td>
                      <td>
                        {supplier.contact_person ? (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#334155' }}>
                            <User size={13} color="#64748b" />
                            <span>{supplier.contact_person}</span>
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>—</span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => navigate(`/fitting/bike-models?supplierId=${supplier.id}`)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.25rem 0.65rem',
                            borderRadius: '999px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: modelCount > 0 ? '#eef2ff' : '#f8fafc',
                            color: modelCount > 0 ? '#4338ca' : '#475569',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          <Wrench size={12} />
                          {modelCount > 0
                            ? `${modelCount} ${modelCount === 1 ? 'Model' : 'Models'}`
                            : 'Assign Models'}
                        </button>
                      </td>
                      <td>
                        {supplier.remarks ? (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#475569' }}>
                            <FileText size={13} color="#64748b" />
                            <span>{supplier.remarks}</span>
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>—</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          <button
                            type="button"
                            title="Edit Supplier"
                            onClick={() => handleEdit(supplier)}
                            style={{
                              border: '1px solid #cbd5e1',
                              background: '#ffffff',
                              color: '#1e293b',
                              borderRadius: '6px',
                              padding: '0.35rem 0.55rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center'
                            }}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            title="Delete Supplier"
                            onClick={() => handleDelete(supplier)}
                            style={{
                              border: '1px solid #fecaca',
                              background: '#fef2f2',
                              color: '#dc2626',
                              borderRadius: '6px',
                              padding: '0.35rem 0.55rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center'
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                    {searchQuery
                      ? `No suppliers matching "${searchQuery}".`
                      : 'No suppliers found. Use the form above to register a supplier.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default SupplierRegistration;
