import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  X,
  CheckCircle,
  AlertCircle,
  Check,
  ChevronDown,
  UserPlus,
  Phone
} from 'lucide-react';
import { supplierService } from '../services/supplierService';
import { productService } from '../services/productService';
import { fittingService } from '../services/fittingService';
import { BIKE_MODEL_SUGGESTIONS, FITTING_SUGGESTIONS } from '../constants/fittingConstants';

export const BikeModelsParts = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [suppliers, setSuppliers] = useState([]);
  const [masterParts, setMasterParts] = useState(FITTING_SUGGESTIONS);
  const [masterModels, setMasterModels] = useState(BIKE_MODEL_SUGGESTIONS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Selected supplier & model-part mappings
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [supplierSearch, setSupplierSearch] = useState('');
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
  const [modelMappings, setModelMappings] = useState([]); // [{ bike_model: string, parts: string[] }]

  // Multi-select dropdown states
  const [modelSearch, setModelSearch] = useState('');
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const [partSearchByModel, setPartSearchByModel] = useState({});
  const [openPartDropdownModel, setOpenPartDropdownModel] = useState(null);

  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const modelInputRef = useRef(null);
  const supplierDropdownRef = useRef(null);
  const modelDropdownRef = useRef(null);
  const partDropdownRefs = useRef({});

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (supplierDropdownRef.current && !supplierDropdownRef.current.contains(event.target)) {
        setShowSupplierDropdown(false);
      }
      if (modelDropdownRef.current && !modelDropdownRef.current.contains(event.target)) {
        setShowModelDropdown(false);
      }
      if (openPartDropdownModel) {
        const activePartEl = partDropdownRefs.current[openPartDropdownModel];
        if (activePartEl && !activePartEl.contains(event.target)) {
          setOpenPartDropdownModel(null);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openPartDropdownModel]);

  const loadSuppliers = async () => {
    try {
      setLoading(true);
      const res = await supplierService.getSuppliers();
      if (res && res.success && Array.isArray(res.data)) {
        setSuppliers(res.data);
        return res.data;
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load suppliers.');
    } finally {
      setLoading(false);
    }
    return [];
  };

  useEffect(() => {
    const init = async () => {
      const loaded = await loadSuppliers();
      const paramSupplierId = searchParams.get('supplierId');
      if (paramSupplierId && loaded.length > 0) {
        const match = loaded.find((s) => String(s.id) === String(paramSupplierId));
        if (match) {
          selectSupplierForEdit(match);
        }
      }
    };
    init();

    const loadMasterData = async () => {
      const partSet = new Map();
      FITTING_SUGGESTIONS.forEach((p) => partSet.set(p.toLowerCase(), p));
      const modelSet = new Map();
      BIKE_MODEL_SUGGESTIONS.forEach((m) => modelSet.set(m.toLowerCase(), m));

      try {
        const [prodRes, stockRes] = await Promise.all([
          productService.getProducts(),
          fittingService.getFittingStocks()
        ]);
        if (prodRes && prodRes.success && Array.isArray(prodRes.data)) {
          prodRes.data.forEach((p) => {
            const name = String(p.name || '').trim();
            if (name && !partSet.has(name.toLowerCase())) {
              partSet.set(name.toLowerCase(), name);
            }
          });
        }
        if (stockRes && stockRes.success && Array.isArray(stockRes.data)) {
          stockRes.data.forEach((s) => {
            const name = String(s.particulars || '').trim();
            if (name && !partSet.has(name.toLowerCase())) {
              partSet.set(name.toLowerCase(), name);
            }
          });
        }
      } catch (err) {
        console.warn('Error loading master parts/models:', err);
      }

      setMasterParts(Array.from(partSet.values()));
      setMasterModels(Array.from(modelSet.values()));
    };
    loadMasterData();
  }, []);

  const allAvailableModels = useMemo(() => {
    const map = new Map();
    masterModels.forEach((m) => map.set(m.toLowerCase(), m));
    suppliers.forEach((s) => {
      (s.model_parts || []).forEach((mp) => {
        const m = String(mp.bike_model || '').trim();
        if (m && !map.has(m.toLowerCase())) map.set(m.toLowerCase(), m);
      });
    });
    return Array.from(map.values());
  }, [masterModels, suppliers]);

  const allAvailableParts = useMemo(() => {
    const map = new Map();
    masterParts.forEach((p) => map.set(p.toLowerCase(), p));
    suppliers.forEach((s) => {
      (s.model_parts || []).forEach((mp) => {
        (mp.parts || []).forEach((p) => {
          const clean = String(p || '').trim();
          if (clean && !map.has(clean.toLowerCase())) map.set(clean.toLowerCase(), clean);
        });
      });
    });
    return Array.from(map.values());
  }, [masterParts, suppliers]);

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => String(s.id) === String(selectedSupplierId)) || null,
    [suppliers, selectedSupplierId]
  );

  const filteredSupplierOptions = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q)
    );
  }, [suppliers, supplierSearch]);

  const filteredModelOptions = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    if (!q) return allAvailableModels;
    return allAvailableModels.filter((m) => m.toLowerCase().includes(q));
  }, [allAvailableModels, modelSearch]);

  const showSuccess = (msg) => {
    setErrorMessage('');
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 4000);
  };

  const resetForm = () => {
    setSelectedSupplierId('');
    setSupplierSearch('');
    setModelMappings([]);
    setModelSearch('');
    setPartSearchByModel({});
    setShowSupplierDropdown(false);
    setShowModelDropdown(false);
    setOpenPartDropdownModel(null);
    setErrorMessage('');
  };

  const selectSupplierForEdit = (supplier) => {
    setSelectedSupplierId(String(supplier.id));
    setSupplierSearch(`${supplier.name} (${supplier.phone || ''})`);
    setShowSupplierDropdown(false);
    setModelMappings(
      Array.isArray(supplier.model_parts)
        ? supplier.model_parts.map((mp) => ({
            bike_model: mp.bike_model,
            parts: Array.isArray(mp.parts) ? [...mp.parts] : []
          }))
        : []
    );
    setModelSearch('');
    setPartSearchByModel({});
    setErrorMessage('');
  };

  const toggleModelSelection = (modelName) => {
    const clean = modelName.trim().replace(/\s+/g, ' ');
    if (!clean) return;
    setModelMappings((prev) => {
      const exists = prev.some((m) => m.bike_model.toLowerCase() === clean.toLowerCase());
      if (exists) {
        return prev.filter((m) => m.bike_model.toLowerCase() !== clean.toLowerCase());
      }
      return [...prev, { bike_model: clean, parts: [] }];
    });
  };

  const removeModelRow = (modelName) => {
    setModelMappings((prev) =>
      prev.filter((m) => m.bike_model.toLowerCase() !== modelName.toLowerCase())
    );
  };

  const togglePartForModel = (modelName, partName) => {
    const cleanPart = partName.trim().replace(/\s+/g, ' ');
    if (!cleanPart) return;
    setModelMappings((prev) =>
      prev.map((m) => {
        if (m.bike_model.toLowerCase() !== modelName.toLowerCase()) return m;
        const exists = m.parts.some((p) => p.toLowerCase() === cleanPart.toLowerCase());
        return {
          ...m,
          parts: exists
            ? m.parts.filter((p) => p.toLowerCase() !== cleanPart.toLowerCase())
            : [...m.parts, cleanPart]
        };
      })
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!selectedSupplier) {
      setErrorMessage('Please select a registered Supplier.');
      return;
    }

    const emptyPartsModel = modelMappings.find((m) => m.parts.length === 0);
    if (emptyPartsModel) {
      setErrorMessage(`Please select at least one Part Name for "${emptyPartsModel.bike_model}".`);
      return;
    }

    const payload = modelMappings.map((m) => ({
      bike_model: m.bike_model,
      parts: m.parts
    }));

    try {
      setSaving(true);
      const res = await supplierService.updateSupplierModelParts(selectedSupplier.id, payload);
      if (res && res.success) {
        await loadSuppliers();
        showSuccess(`Bike Models & Supplied Parts saved for "${selectedSupplier.name}"!`);
        resetForm();
      } else {
        setErrorMessage(res?.message || 'Failed to save bike models & parts.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save bike models & parts.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearSupplierMappings = async (supplier) => {
    if (!window.confirm(`Remove all bike models & supplied parts for "${supplier.name}"?`)) return;
    try {
      setLoading(true);
      const res = await supplierService.updateSupplierModelParts(supplier.id, []);
      if (res && res.success) {
        if (String(selectedSupplierId) === String(supplier.id)) {
          setModelMappings([]);
        }
        await loadSuppliers();
        showSuccess(`Cleared bike models & parts for "${supplier.name}".`);
      } else {
        setErrorMessage(res?.message || 'Failed to clear bike models & parts.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to clear bike models & parts.');
    } finally {
      setLoading(false);
    }
  };

  const filteredSuppliers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) => {
      const baseMatch =
        (s.name || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q);
      const mappingMatch = (s.model_parts || []).some(
        (mp) =>
          (mp.bike_model || '').toLowerCase().includes(q) ||
          (mp.parts || []).some((p) => p.toLowerCase().includes(q))
      );
      return baseMatch || mappingMatch;
    });
  }, [suppliers, searchQuery]);

  return (
    <div style={{ padding: '0.5rem 0' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
            Bike Models &amp; Supplied Parts
          </h1>
          <p style={{ fontSize: '0.88rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>
            Assign one or more bike models and supplied spare parts to each registered supplier
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/fitting/supplier')}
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
          <UserPlus size={15} />
          Supplier Registration
        </button>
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

      {/* Bike Models & Supplied Parts Form */}
      <div className="table-card" style={{ padding: '1.5rem', marginBottom: '1.75rem', overflow: 'visible' }}>
        <form onSubmit={handleSubmit}>
          {/* Select Registered Supplier */}
          <div ref={supplierDropdownRef} style={{ position: 'relative', marginBottom: '1.25rem' }}>
            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Select Registered Supplier *</legend>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="text"
                  autoComplete="off"
                  value={supplierSearch}
                  onFocus={() => setShowSupplierDropdown(true)}
                  onChange={(e) => {
                    setSupplierSearch(e.target.value);
                    setSelectedSupplierId('');
                    setShowSupplierDropdown(true);
                  }}
                  className="outlined-input"
                  placeholder={suppliers.length === 0 ? 'No suppliers registered yet...' : 'Search and select supplier by name or phone...'}
                />
                {selectedSupplierId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    title="Clear Selection"
                    style={{ border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer', display: 'flex' }}
                  >
                    <X size={16} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowSupplierDropdown((prev) => !prev)}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', padding: 0 }}
                >
                  <ChevronDown size={16} color="#64748b" style={{ flexShrink: 0 }} />
                </button>
              </div>
            </fieldset>

            {showSupplierDropdown && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                zIndex: 80,
                backgroundColor: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
                marginTop: '4px',
                maxHeight: '220px',
                overflowY: 'auto'
              }}>
                {filteredSupplierOptions.length > 0 ? (
                  filteredSupplierOptions.map((s) => {
                    const isSelected = String(s.id) === String(selectedSupplierId);
                    return (
                      <div
                        key={s.id}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          selectSupplierForEdit(s);
                        }}
                        style={{
                          padding: '0.6rem 0.9rem',
                          borderBottom: '1px solid #f1f5f9',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          backgroundColor: isSelected ? '#eef2ff' : '#ffffff',
                          fontSize: '0.86rem'
                        }}
                      >
                        <div>
                          <span style={{ fontWeight: 600, color: '#0f172a' }}>{s.name}</span>
                          {s.phone && (
                            <span style={{ color: '#64748b', marginLeft: '0.6rem', fontSize: '0.8rem' }}>
                              ({s.phone})
                            </span>
                          )}
                        </div>
                        {isSelected && <Check size={15} color="#4f46e5" />}
                      </div>
                    );
                  })
                ) : (
                  <div style={{ padding: '0.75rem 0.9rem', fontSize: '0.84rem', color: '#64748b' }}>
                    No matching suppliers. Register one in Supplier Registration first.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Supplied Bike Models & Spare Parts Section */}
          <div style={{
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            padding: '1.15rem',
            backgroundColor: '#f8fafc',
            marginBottom: '1.35rem',
            opacity: selectedSupplier ? 1 : 0.65
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                  {selectedSupplier ? `Models & Parts for ${selectedSupplier.name}` : 'Bike Models & Supplied Parts'}
                </h3>
                <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.15rem 0 0 0' }}>
                  Select one or more bike models, then assign multiple spare parts to each model
                </p>
              </div>
              <button
                type="button"
                disabled={!selectedSupplier}
                onClick={() => {
                  setShowModelDropdown(true);
                  setTimeout(() => modelInputRef.current?.focus(), 0);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.45rem 0.9rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: selectedSupplier ? 'pointer' : 'not-allowed'
                }}
              >
                <Plus size={14} />
                Add More Model / Part
              </button>
            </div>

            {/* Selected Bike Model Chips (always visible) */}
            {modelMappings.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.75rem' }}>
                {modelMappings.map((m) => (
                  <span
                    key={m.bike_model}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      backgroundColor: '#e0e7ff',
                      color: '#3730a3',
                      border: '1px solid #c7d2fe',
                      borderRadius: '999px',
                      padding: '0.25rem 0.7rem',
                      fontSize: '0.82rem',
                      fontWeight: 600
                    }}
                  >
                    {m.bike_model}
                    <button
                      type="button"
                      onClick={() => removeModelRow(m.bike_model)}
                      title={`Remove ${m.bike_model}`}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#3730a3',
                        cursor: 'pointer',
                        padding: 0,
                        display: 'inline-flex'
                      }}
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Searchable Multi-Select Bike Model Dropdown (inline flow so it never covers selected items below) */}
            <div ref={modelDropdownRef} style={{ position: 'relative', marginBottom: modelMappings.length > 0 ? '1rem' : 0 }}>
              <fieldset className="outlined-fieldset" style={{ backgroundColor: '#ffffff' }}>
                <legend className="outlined-legend">Bike Model (Multi-Select)</legend>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    ref={modelInputRef}
                    type="text"
                    autoComplete="off"
                    disabled={!selectedSupplier}
                    value={modelSearch}
                    onFocus={() => selectedSupplier && setShowModelDropdown(true)}
                    onChange={(e) => {
                      setModelSearch(e.target.value);
                      setShowModelDropdown(true);
                    }}
                    className="outlined-input"
                    placeholder={selectedSupplier ? 'Search and select multiple bike models...' : 'Select a supplier first...'}
                  />
                  {selectedSupplier && (
                    <button
                      type="button"
                      onClick={() => setShowModelDropdown((prev) => !prev)}
                      style={{ border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', padding: 0 }}
                    >
                      <ChevronDown size={16} color="#64748b" style={{ flexShrink: 0 }} />
                    </button>
                  )}
                </div>
              </fieldset>

              {showModelDropdown && selectedSupplier && (
                <div style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  boxShadow: '0 6px 18px rgba(0,0,0,0.08)',
                  marginTop: '6px',
                  maxHeight: '220px',
                  overflowY: 'auto'
                }}>
                  <div style={{
                    position: 'sticky',
                    top: 0,
                    backgroundColor: '#f8fafc',
                    borderBottom: '1px solid #e2e8f0',
                    padding: '0.4rem 0.85rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.78rem',
                    color: '#475569',
                    fontWeight: 600
                  }}>
                    <span>{modelMappings.length} {modelMappings.length === 1 ? 'model' : 'models'} selected</span>
                    <button
                      type="button"
                      onClick={() => setShowModelDropdown(false)}
                      style={{ border: 'none', background: 'transparent', color: '#4f46e5', fontWeight: 700, cursor: 'pointer', fontSize: '0.78rem' }}
                    >
                      Done
                    </button>
                  </div>
                  {filteredModelOptions.map((modelName) => {
                    const isSelected = modelMappings.some(
                      (m) => m.bike_model.toLowerCase() === modelName.toLowerCase()
                    );
                    return (
                      <div
                        key={modelName}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          toggleModelSelection(modelName);
                        }}
                        style={{
                          padding: '0.55rem 0.9rem',
                          borderBottom: '1px solid #f1f5f9',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          backgroundColor: isSelected ? '#eef2ff' : '#ffffff',
                          fontSize: '0.86rem'
                        }}
                      >
                        <span style={{ fontWeight: isSelected ? 600 : 500, color: '#0f172a' }}>
                          {modelName}
                        </span>
                        {isSelected && <Check size={15} color="#4f46e5" />}
                      </div>
                    );
                  })}
                  {modelSearch.trim() &&
                    !allAvailableModels.some(
                      (m) => m.toLowerCase() === modelSearch.trim().toLowerCase()
                    ) && (
                      <div
                        onMouseDown={(e) => {
                          e.preventDefault();
                          toggleModelSelection(modelSearch.trim());
                          setModelSearch('');
                        }}
                        style={{
                          padding: '0.6rem 0.9rem',
                          cursor: 'pointer',
                          backgroundColor: '#f0fdf4',
                          color: '#047857',
                          fontWeight: 600,
                          fontSize: '0.84rem'
                        }}
                      >
                        + Add Model "{modelSearch.trim()}"
                      </div>
                    )}
                </div>
              )}
            </div>

            {/* Selected Models -> Multi-Select Parts */}
            {modelMappings.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {modelMappings.map((mapping) => {
                  const pQuery = (partSearchByModel[mapping.bike_model] || '').trim().toLowerCase();
                  const filteredParts = allAvailableParts.filter(
                    (p) => !pQuery || p.toLowerCase().includes(pQuery)
                  );
                  const isDropdownOpen = openPartDropdownModel === mapping.bike_model;

                  return (
                    <div
                      key={mapping.bike_model}
                      style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid #cbd5e1',
                        borderRadius: '8px',
                        padding: '0.9rem 1rem'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <span style={{
                            fontWeight: 700,
                            fontSize: '0.9rem',
                            color: '#0f172a',
                            backgroundColor: '#e0e7ff',
                            padding: '0.2rem 0.65rem',
                            borderRadius: '999px'
                          }}>
                            {mapping.bike_model}
                          </span>
                          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            {mapping.parts.length} {mapping.parts.length === 1 ? 'part' : 'parts'} selected
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeModelRow(mapping.bike_model)}
                          title="Remove Model"
                          style={{
                            border: 'none',
                            background: '#fef2f2',
                            color: '#dc2626',
                            borderRadius: '6px',
                            padding: '0.25rem 0.55rem',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem'
                          }}
                        >
                          <X size={13} /> Remove Model
                        </button>
                      </div>

                      {/* Selected Part Chips */}
                      {mapping.parts.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.65rem' }}>
                          {mapping.parts.map((part) => (
                            <span
                              key={part}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                backgroundColor: '#ecfdf5',
                                color: '#065f46',
                                border: '1px solid #a7f3d0',
                                borderRadius: '999px',
                                padding: '0.2rem 0.6rem',
                                fontSize: '0.8rem',
                                fontWeight: 600
                              }}
                            >
                              {part}
                              <button
                                type="button"
                                onClick={() => togglePartForModel(mapping.bike_model, part)}
                                style={{
                                  border: 'none',
                                  background: 'transparent',
                                  color: '#065f46',
                                  cursor: 'pointer',
                                  padding: 0,
                                  display: 'inline-flex'
                                }}
                              >
                                <X size={13} />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Searchable Multi-Select Part Dropdown (inline flow so it never covers elements below) */}
                      <div
                        ref={(el) => {
                          partDropdownRefs.current[mapping.bike_model] = el;
                        }}
                        style={{ position: 'relative' }}
                      >
                        <fieldset className="outlined-fieldset">
                          <legend className="outlined-legend">
                            Part Name (Multi-Select for {mapping.bike_model})
                          </legend>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <input
                              type="text"
                              autoComplete="off"
                              value={partSearchByModel[mapping.bike_model] || ''}
                              onFocus={() => setOpenPartDropdownModel(mapping.bike_model)}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPartSearchByModel((prev) => ({ ...prev, [mapping.bike_model]: val }));
                                setOpenPartDropdownModel(mapping.bike_model);
                              }}
                              className="outlined-input"
                              placeholder="Search and select multiple spare parts..."
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setOpenPartDropdownModel((prev) =>
                                  prev === mapping.bike_model ? null : mapping.bike_model
                                )
                              }
                              style={{ border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', padding: 0 }}
                            >
                              <ChevronDown size={16} color="#64748b" style={{ flexShrink: 0 }} />
                            </button>
                          </div>
                        </fieldset>

                        {isDropdownOpen && (
                          <div style={{
                            backgroundColor: '#ffffff',
                            border: '1px solid #cbd5e1',
                            borderRadius: '8px',
                            boxShadow: '0 6px 18px rgba(0,0,0,0.08)',
                            marginTop: '6px',
                            maxHeight: '210px',
                            overflowY: 'auto'
                          }}>
                            <div style={{
                              position: 'sticky',
                              top: 0,
                              backgroundColor: '#f8fafc',
                              borderBottom: '1px solid #e2e8f0',
                              padding: '0.4rem 0.85rem',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              fontSize: '0.78rem',
                              color: '#475569',
                              fontWeight: 600
                            }}>
                              <span>{mapping.parts.length} {mapping.parts.length === 1 ? 'part' : 'parts'} selected</span>
                              <button
                                type="button"
                                onClick={() => setOpenPartDropdownModel(null)}
                                style={{ border: 'none', background: 'transparent', color: '#047857', fontWeight: 700, cursor: 'pointer', fontSize: '0.78rem' }}
                              >
                                Done
                              </button>
                            </div>
                            {filteredParts.map((partName) => {
                              const isChecked = mapping.parts.some(
                                (p) => p.toLowerCase() === partName.toLowerCase()
                              );
                              return (
                                <div
                                  key={partName}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    togglePartForModel(mapping.bike_model, partName);
                                  }}
                                  style={{
                                    padding: '0.5rem 0.85rem',
                                    borderBottom: '1px solid #f1f5f9',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    backgroundColor: isChecked ? '#ecfdf5' : '#ffffff',
                                    fontSize: '0.85rem'
                                  }}
                                >
                                  <span style={{ fontWeight: isChecked ? 600 : 500, color: '#0f172a' }}>
                                    {partName}
                                  </span>
                                  {isChecked && <Check size={15} color="#047857" />}
                                </div>
                              );
                            })}
                            {(partSearchByModel[mapping.bike_model] || '').trim() &&
                              !allAvailableParts.some(
                                (p) =>
                                  p.toLowerCase() ===
                                  (partSearchByModel[mapping.bike_model] || '').trim().toLowerCase()
                              ) && (
                                <div
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    const customPart = (partSearchByModel[mapping.bike_model] || '').trim();
                                    togglePartForModel(mapping.bike_model, customPart);
                                    setPartSearchByModel((prev) => ({
                                      ...prev,
                                      [mapping.bike_model]: ''
                                    }));
                                  }}
                                  style={{
                                    padding: '0.55rem 0.85rem',
                                    cursor: 'pointer',
                                    backgroundColor: '#eef2ff',
                                    color: '#4f46e5',
                                    fontWeight: 600,
                                    fontSize: '0.84rem'
                                  }}
                                >
                                  + Add Part "{(partSearchByModel[mapping.bike_model] || '').trim()}"
                                </div>
                              )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button
              type="submit"
              disabled={saving || !selectedSupplier}
              className="btn-save-pill"
              style={{ padding: '0.65rem 1.75rem', fontSize: '0.9rem' }}
            >
              {saving ? 'Saving...' : 'Save Models & Parts'}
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

      {/* Supplier Bike Models & Parts Table */}
      <div className="table-card">
        <div className="receipt-search-banner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div className="receipt-search-box" style={{ flex: 1 }}>
            <Search size={18} color="rgba(255,255,255,0.8)" />
            <input
              type="text"
              placeholder="Search by supplier name, phone, bike model, or part name..."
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
                <th>BIKE MODELS &amp; SUPPLIED PARTS</th>
                <th style={{ textAlign: 'center', width: '130px' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading && suppliers.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                    Loading suppliers...
                  </td>
                </tr>
              ) : filteredSuppliers.length > 0 ? (
                filteredSuppliers.map((supplier, idx) => (
                  <tr key={supplier.id}>
                    <td style={{ color: '#64748b', fontWeight: 600 }}>{idx + 1}</td>
                    <td style={{ fontWeight: 600, color: '#0f172a' }}>{supplier.name}</td>
                    <td>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#334155' }}>
                        <Phone size={13} color="#64748b" />
                        <span>{supplier.phone || '—'}</span>
                      </div>
                    </td>
                    <td style={{ minWidth: '280px' }}>
                      {Array.isArray(supplier.model_parts) && supplier.model_parts.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                          {supplier.model_parts.map((mp) => (
                            <div key={mp.bike_model} style={{ fontSize: '0.82rem', lineHeight: 1.45 }}>
                              <strong style={{ color: '#1e293b' }}>{mp.bike_model}:</strong>{' '}
                              <span style={{ color: '#475569' }}>{(mp.parts || []).join(', ')}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>No models assigned</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                        <button
                          type="button"
                          title="Edit Models & Parts"
                          onClick={() => {
                            selectSupplierForEdit(supplier);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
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
                          title="Clear Models & Parts"
                          disabled={!supplier.model_parts || supplier.model_parts.length === 0}
                          onClick={() => handleClearSupplierMappings(supplier)}
                          style={{
                            border: '1px solid #fecaca',
                            background: '#fef2f2',
                            color: '#dc2626',
                            borderRadius: '6px',
                            padding: '0.35rem 0.55rem',
                            cursor: supplier.model_parts && supplier.model_parts.length > 0 ? 'pointer' : 'not-allowed',
                            opacity: supplier.model_parts && supplier.model_parts.length > 0 ? 1 : 0.45,
                            display: 'inline-flex',
                            alignItems: 'center'
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                    {searchQuery
                      ? `No records matching "${searchQuery}".`
                      : 'No suppliers registered yet. Register a supplier first.'}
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

export default BikeModelsParts;
