import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  Truck, 
  Home, 
  Calendar, 
  Search, 
  Printer, 
  X, 
  ChevronLeft, 
  ChevronRight,
  ShoppingBag,
  CheckCircle2,
  User,
  Trash2,
  Pencil
} from 'lucide-react';
import { deliveryChallanService } from '../services/deliveryChallanService';
import { bookingOrderService } from '../services/bookingOrderService';
import { directStockService } from '../services/directStockService';
import { customerService } from '../services/customerService';
import { getTodayDateStr, getFutureDateStr, getCurrentYear } from '../utils/dateUtils';
import { DeliveryChallanPrint } from '../components/VoucherPrintLayout';

export const DeliveryChallan = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // Determine active tab based on current path (Defaults to view on first page)
  const isEntryRoute = location.pathname.endsWith('/entry');
  const [activeTab, setActiveTab] = useState(isEntryRoute ? 'entry' : 'view');

  useEffect(() => {
    setActiveTab(location.pathname.endsWith('/entry') ? 'entry' : 'view');
  }, [location.pathname]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'view') {
      navigate('/delivery-challan/view');
    } else {
      navigate('/delivery-challan/entry');
    }
  };

  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Customer suggestions
  const [customerList, setCustomerList] = useState(() => customerService.getStoredCustomers());
  const [showSuggest, setShowSuggest] = useState(false);
  const nameRef = useRef(null);

  // Booking Orders and Direct Stock for auto-filling vehicle details
  const [bookingOrdersList, setBookingOrdersList] = useState([]);
  const [directStocksList, setDirectStocksList] = useState([]);
  const [showEngineSuggest, setShowEngineSuggest] = useState(false);

  // Delivery Challans Data
  const [challans, setChallans] = useState([]);

  // Form State for Entry Tab
  const [formData, setFormData] = useState({
    order_date: getTodayDateStr(),
    expected_shipment_date: getFutureDateStr(3),
    sales_type: 'GST',
    reference_no: '',
    customer_name: '',
    customer_phone: '',
    customer_address: '',
    key_no: '',
    file_no: '',
    product_name: 'Royal Enfield Classic 350',
    quantity: 1,
    engine_number: '',
    chassis_number: '',
    color: '',
    delivery_terms: '',
    notes: ''
  });

  // Filter & Search State for View Tab
  const [filters, setFilters] = useState({
    fromDate: getTodayDateStr(),
    toDate: getTodayDateStr()
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Printable Delivery Challan Modal
  const [selectedDcForPrint, setSelectedDcForPrint] = useState(null);
  const [editingDc, setEditingDc] = useState(null);

  const handleSaveEditDc = async () => {
    try {
      if (editingDc && editingDc.id) {
        await deliveryChallanService.updateDeliveryChallan(editingDc.id, editingDc);
      }
      setChallans(prev => prev.map(c => c.id === editingDc.id ? editingDc : c));
      setEditingDc(null);
    } catch (err) {
      alert('Failed to update Delivery Challan: ' + (err.message || 'Server error'));
    }
  };

  // Fetch Delivery Challans from backend
  const loadDeliveryChallans = async () => {
    setLoading(true);
    try {
      const res = await deliveryChallanService.getDeliveryChallans();
      if (res.success && Array.isArray(res.data)) {
        setChallans(res.data);
      }
    } catch (err) {
      console.warn('Backend API offline or unreachable, using local state:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadReferenceData = async () => {
    try {
      const boRes = await bookingOrderService.getBookingOrders();
      if (boRes && boRes.success && Array.isArray(boRes.data)) {
        setBookingOrdersList(boRes.data);
      }
    } catch (e) {
      console.warn('Could not load booking orders:', e);
    }
    try {
      const dsRes = await directStockService.getDirectStocks();
      if (dsRes && dsRes.success && Array.isArray(dsRes.data)) {
        setDirectStocksList(dsRes.data);
      }
    } catch (e) {
      console.warn('Could not load direct stock:', e);
    }
  };

  useEffect(() => {
    loadDeliveryChallans();
    loadReferenceData();
    const handleCustSync = () => {
      setCustomerList(customerService.getStoredCustomers());
      loadReferenceData();
    };
    window.addEventListener('customerUpdated', handleCustSync);
    window.addEventListener('bookingOrderUpdated', loadReferenceData);
    window.addEventListener('directStockUpdated', loadReferenceData);
    window.addEventListener('storage', handleCustSync);
    return () => {
      window.removeEventListener('customerUpdated', handleCustSync);
      window.removeEventListener('bookingOrderUpdated', loadReferenceData);
      window.removeEventListener('directStockUpdated', loadReferenceData);
      window.removeEventListener('storage', handleCustSync);
    };
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const filteredSuggestions = formData.customer_name
    ? customerList.filter((c) => c.name.toLowerCase().includes(formData.customer_name.toLowerCase()))
    : customerList;

  const getStoredStocks = () => {
    try { return JSON.parse(localStorage.getItem('royalbikes_direct_stocks') || '[]'); } catch { return []; }
  };

  const [showProductSuggest, setShowProductSuggest] = useState(false);

  const productSuggestions = [...new Set([
    ...directStocksList.map(s => s.product),
    ...bookingOrdersList.map(b => b.model_name),
    ...getStoredStocks().map(s => s.product)
  ].filter(Boolean))];

  // Combined available engines from Booking Orders and Direct Stock
  const availableEngineList = [
    ...bookingOrdersList
      .filter(bo => (bo.engine_number || bo.engineNumber))
      .map(bo => ({
        engine_number: (bo.engine_number || bo.engineNumber || '').trim(),
        chassis_number: (bo.chassis_number || bo.chassisNumber || '').trim(),
        color: (bo.color || '').trim(),
        product_name: (bo.model_name || '').trim(),
        customer_name: (bo.customer_name || '').trim(),
        customer_phone: (bo.contact_number || '').trim(),
        customer_address: [bo.flat_house_no, bo.street_area, bo.town_city, bo.state, bo.pincode].filter(Boolean).join(', '),
        reference_no: (bo.booking_no || '').trim(),
        source: 'Booking Order'
      })),
    ...directStocksList
      .filter(ds => (ds.engineNumber || ds.engine_number))
      .map(ds => ({
        engine_number: (ds.engineNumber || ds.engine_number || '').trim(),
        chassis_number: (ds.chassisNumber || ds.chassis_number || '').trim(),
        color: (ds.color || '').trim(),
        product_name: (ds.product || '').trim(),
        source: 'Direct Stock'
      }))
  ];

  const filteredEngineSuggestions = availableEngineList.filter((item) => {
    if (!formData.engine_number) return true;
    return (item.engine_number || '').toUpperCase().includes(formData.engine_number.trim().toUpperCase());
  });

  const applyEngineMatch = (match) => {
    setFormData((prev) => ({
      ...prev,
      engine_number: match.engine_number || prev.engine_number,
      chassis_number: match.chassis_number || prev.chassis_number,
      color: match.color || prev.color,
      product_name: match.product_name || prev.product_name,
      customer_name: prev.customer_name || match.customer_name || '',
      customer_phone: prev.customer_phone || match.customer_phone || '',
      customer_address: prev.customer_address || match.customer_address || '',
      reference_no: prev.reference_no || match.reference_no || ''
    }));
  };

  const handleEngineNumberChange = (e) => {
    const val = e.target.value;
    if (!val.trim()) {
      setFormData((prev) => ({ ...prev, engine_number: val, chassis_number: '', color: '' }));
      return;
    }

    const cleanVal = val.trim().toUpperCase();

    // 1. Fetch directly from Booking Orders (matching engine number)
    const boMatch = bookingOrdersList.find((bo) => {
      const boEng = (bo.engine_number || bo.engineNumber || '').toUpperCase();
      return boEng && (boEng === cleanVal || boEng.startsWith(cleanVal) || cleanVal.startsWith(boEng));
    });

    if (boMatch) {
      applyEngineMatch({
        engine_number: val,
        chassis_number: boMatch.chassis_number || boMatch.chassisNumber || '',
        color: boMatch.color || '',
        product_name: boMatch.model_name || '',
        customer_name: boMatch.customer_name || '',
        customer_phone: boMatch.contact_number || '',
        customer_address: [boMatch.flat_house_no, boMatch.street_area, boMatch.town_city, boMatch.state, boMatch.pincode].filter(Boolean).join(', '),
        reference_no: boMatch.booking_no || '',
        source: 'Booking Order'
      });
      return;
    }

    // 2. Fallback: If customer is already selected, check if they have a Booking Order with details
    if (formData.customer_name) {
      const custBo = bookingOrdersList.find(bo => 
        (bo.customer_name || '').trim().toUpperCase() === formData.customer_name.trim().toUpperCase()
      );
      if (custBo) {
        setFormData(prev => ({
          ...prev,
          engine_number: val,
          chassis_number: custBo.chassis_number || prev.chassis_number,
          color: custBo.color || prev.color,
          product_name: custBo.model_name || prev.product_name,
          reference_no: prev.reference_no || custBo.booking_no || ''
        }));
        return;
      }
    }

    // 3. Search in Direct Stock
    const localStocks = getStoredStocks();
    const allStocks = directStocksList.length > 0 ? directStocksList : localStocks;
    const dsMatch = allStocks.find((s) => {
      const eng = (s.engineNumber || s.engine_number || '').toUpperCase();
      return eng && (eng === cleanVal || eng.startsWith(cleanVal) || cleanVal.startsWith(eng));
    });

    if (dsMatch) {
      applyEngineMatch({
        engine_number: val,
        chassis_number: dsMatch.chassisNumber || dsMatch.chassis_number || '',
        color: dsMatch.color || '',
        product_name: dsMatch.product || '',
        source: 'Direct Stock'
      });
      return;
    }

    setFormData((prev) => ({ ...prev, engine_number: val }));
  };

  const handleClear = () => {
    setFormData({
      order_date: getTodayDateStr(),
      expected_shipment_date: getFutureDateStr(3),
      sales_type: 'GST',
      reference_no: '',
      customer_name: '',
      customer_phone: '',
      customer_address: '',
      key_no: '',
      file_no: '',
      product_name: 'Royal Enfield Classic 350',
      quantity: 1,
      engine_number: '',
      chassis_number: '',
      color: '',
      delivery_terms: '',
      notes: ''
    });
  };

  const handleSubmitEntry = async (e) => {
    if (e) e.preventDefault();
    if (!formData.customer_name.trim()) {
      alert('Please select or add a Customer Name');
      return;
    }
    if (!formData.engine_number.trim() || !formData.chassis_number.trim() || !formData.color.trim()) {
      alert('Please fill out required fields marked with * (Engine Number, Chassis Number, Color)');
      return;
    }

    const currentYr = getCurrentYear();
    const nextNo = `DC-${currentYr}-${String(challans.length + 1).padStart(3, '0')}`;
    const newEntry = {
      ...formData,
      order_date: formData.order_date || getTodayDateStr(),
      expected_shipment_date: formData.expected_shipment_date || getFutureDateStr(3),
      dc_number: nextNo,
      status: 'Delivered'
    };

    try {
      const res = await deliveryChallanService.createDeliveryChallan(newEntry);
      if (res.success && res.data) {
        setSuccessMessage(`Delivery Challan #${newEntry.dc_number} saved successfully!`);
        setTimeout(() => setSuccessMessage(''), 4000);
        handleClear();
        handleTabChange('view');
        await loadDeliveryChallans();
      } else {
        alert('Failed to save Delivery Challan: ' + (res?.message || 'Server error'));
      }
    } catch (err) {
      alert('Failed to save Delivery Challan: ' + (err.message || 'Server error'));
    }
  };

  const handleDeleteChallan = async (id) => {
    if (window.confirm('Are you sure you want to delete this Delivery Challan entry?')) {
      try {
        await deliveryChallanService.deleteDeliveryChallan(id);
        await loadDeliveryChallans();
      } catch (err) {
        alert('Failed to delete entry: ' + (err.message || 'Server error'));
      }
    }
  };

  // Filtered & Searched data
  const filteredChallans = challans.filter((item) => {
    const matchesSearch = 
      item.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.dc_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.product_name && item.product_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.engine_number && item.engine_number.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.chassis_number && item.chassis_number.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

  const totalPages = Math.ceil(filteredChallans.length / itemsPerPage) || 1;
  const paginatedChallans = filteredChallans.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div>
      {/* Navigation Tabs */}
      <div className="karoda-tabs-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            className={`karoda-tab ${activeTab === 'entry' ? 'active' : ''}`}
            onClick={() => handleTabChange('entry')}
          >
            Entry
          </button>
          <button
            className={`karoda-tab ${activeTab === 'view' ? 'active' : ''}`}
            onClick={() => handleTabChange('view')}
          >
            View
          </button>
        </div>
        {activeTab === 'entry' && (
          <button 
            type="button" 
            onClick={handleSubmitEntry}
            className="btn-save-pill"
            disabled={loading}
            style={{ padding: '0.55rem 2rem', boxShadow: '0 4px 14px rgba(99, 102, 241, 0.35)' }}
          >
            {loading ? 'Saving...' : 'Save'}
          </button>
        )}
      </div>

      {/* Success Notification Alert */}
      {successMessage && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          backgroundColor: '#ecfdf5',
          color: '#047857',
          border: '1px solid #a7f3d0',
          borderRadius: '8px',
          padding: '0.85rem 1.25rem',
          marginBottom: '1.5rem'
        }}>
          <CheckCircle2 size={18} />
          <span>{successMessage}</span>
        </div>
      )}

      {/* TAB 1: ENTRY FORM */}
      {activeTab === 'entry' && (
        <form onSubmit={handleSubmitEntry} style={{ maxWidth: '900px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Row 1: Dates & Customer Details Lookup */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: '1.25rem' }}>
              <div>
                <fieldset className="outlined-fieldset" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <legend className="outlined-legend">Order Date</legend>
                  <input
                    type="text"
                    name="order_date"
                    value={formData.order_date}
                    onChange={handleInputChange}
                    className="outlined-input"
                  />
                  <Calendar size={18} color="#64748b" />
                </fieldset>
              </div>

              <div>
                <fieldset className="outlined-fieldset" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <legend className="outlined-legend">Expected Shipment Date</legend>
                  <input
                    type="text"
                    name="expected_shipment_date"
                    value={formData.expected_shipment_date}
                    onChange={handleInputChange}
                    className="outlined-input"
                  />
                  <Calendar size={18} color="#64748b" />
                </fieldset>
              </div>

              {/* Customer Name with suggestions */}
              <div style={{ position: 'relative' }}>
                <fieldset className="outlined-fieldset" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <legend className="outlined-legend">Customer Name*</legend>
                  <User size={16} color="#64748b" />
                  <input
                    ref={nameRef}
                    type="text"
                    name="customer_name"
                    value={formData.customer_name}
                    onChange={handleInputChange}
                    onFocus={() => setShowSuggest(true)}
                    onBlur={() => setTimeout(() => setShowSuggest(false), 150)}
                    placeholder="Type customer name..."
                    className="outlined-input"
                    autoComplete="off"
                  />
                </fieldset>
                {showSuggest && filteredSuggestions.length > 0 && (
                  <div style={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
                    background: '#fff', border: '1px solid #cbd5e1', borderRadius: '8px',
                    boxShadow: '0 8px 20px rgba(0,0,0,0.1)', maxHeight: '200px', overflowY: 'auto', marginTop: '2px'
                  }}>
                    {filteredSuggestions.map((c) => (
                      <div
                        key={c.id}
                        onMouseDown={() => {
                          const matchedBo = bookingOrdersList.find(bo => 
                            (bo.customer_name || '').trim().toUpperCase() === (c.name || '').trim().toUpperCase()
                          );
                          setFormData((prev) => ({
                            ...prev,
                            customer_name: c.name,
                            customer_phone: c.mob || c.phone || (matchedBo ? matchedBo.contact_number : prev.customer_phone),
                            customer_address: c.address || c.city || (matchedBo ? [matchedBo.flat_house_no, matchedBo.street_area, matchedBo.town_city, matchedBo.state, matchedBo.pincode].filter(Boolean).join(', ') : prev.customer_address),
                            product_name: matchedBo ? (matchedBo.model_name || prev.product_name) : prev.product_name,
                            color: matchedBo ? (matchedBo.color || prev.color) : prev.color,
                            engine_number: matchedBo ? (matchedBo.engine_number || prev.engine_number) : prev.engine_number,
                            chassis_number: matchedBo ? (matchedBo.chassis_number || prev.chassis_number) : prev.chassis_number,
                            reference_no: matchedBo ? (matchedBo.booking_no || prev.reference_no) : prev.reference_no
                          }));
                          setShowSuggest(false);
                        }}
                        style={{ padding: '0.55rem 1rem', cursor: 'pointer', fontSize: '0.88rem', borderBottom: '1px solid #f1f5f9' }}
                        onMouseEnter={(e) => e.currentTarget.style.background = '#f8fafc'}
                        onMouseLeave={(e) => e.currentTarget.style.background = '#fff'}
                      >
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{c.name}</div>
                        {c.mob && <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{c.mob}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Row 2: Address, Phone, Key No, File No */}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: '1.25rem' }}>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Customer Address</legend>
                <input type="text" name="customer_address" value={formData.customer_address} onChange={handleInputChange} className="outlined-input" placeholder="205, Sanjay Nagar, Vyasarpadi, Chennai-600039" />
              </fieldset>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Phone No</legend>
                <input type="tel" name="customer_phone" maxLength={10} value={formData.customer_phone} onChange={(e) => setFormData((prev) => ({ ...prev, customer_phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} className="outlined-input" placeholder="9876543210" />
              </fieldset>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Key No</legend>
                <input type="text" name="key_no" value={formData.key_no} onChange={handleInputChange} className="outlined-input" />
              </fieldset>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">File No</legend>
                <input type="text" name="file_no" value={formData.file_no} onChange={handleInputChange} className="outlined-input" placeholder="2995" />
              </fieldset>
            </div>

            {/* Row 3: Sales Type & Reference# */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Sales Type*</legend>
                <select
                  name="sales_type"
                  value={formData.sales_type}
                  onChange={handleInputChange}
                  className="outlined-select"
                >
                  <option value="GST">GST</option>
                  <option value="NON-GST">NON-GST</option>
                  <option value="EXPORT">EXPORT</option>
                </select>
              </fieldset>

              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Reference#</legend>
                <input
                  type="text"
                  name="reference_no"
                  value={formData.reference_no}
                  onChange={handleInputChange}
                  className="outlined-input"
                />
              </fieldset>
            </div>

            {/* Row 3: Product with suggestions from Direct Stock */}
            <fieldset className="outlined-fieldset" style={{ position: 'relative' }}>
              <legend className="outlined-legend">Product</legend>
              <input
                type="text"
                name="product_name"
                value={formData.product_name}
                onChange={(e) => {
                  handleInputChange(e);
                }}
                onFocus={() => setShowProductSuggest(true)}
                onBlur={() => setTimeout(() => setShowProductSuggest(false), 150)}
                className="outlined-input"
                placeholder="Type or select product..."
                autoComplete="off"
              />
              {showProductSuggest && productSuggestions.length > 0 && (
                <div style={{
                  position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
                  background: '#fff', border: '1px solid #cbd5e1', borderRadius: '8px',
                  boxShadow: '0 8px 20px rgba(0,0,0,0.1)', maxHeight: '220px', overflowY: 'auto', marginTop: '2px'
                }}>
                  {productSuggestions
                    .filter(p => p.toLowerCase().includes((formData.product_name || '').toLowerCase()))
                    .map((p, idx) => (
                      <div key={idx}
                        onMouseDown={() => setFormData(prev => ({ ...prev, product_name: p }))}
                        style={{ padding: '0.55rem 1rem', cursor: 'pointer', fontSize: '0.88rem', borderBottom: '1px solid #f1f5f9', fontWeight: 500 }}
                        onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                        onMouseLeave={e => e.currentTarget.style.background = '#fff'}
                      >{p}</div>
                    ))}
                </div>
              )}
            </fieldset>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr 1.5fr 1fr', gap: '1.25rem' }}>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Quantity</legend>
                <input
                  type="number"
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleInputChange}
                  className="outlined-input"
                />
              </fieldset>

              <fieldset className="outlined-fieldset" style={{ position: 'relative' }}>
                <legend className="outlined-legend">Engine Number *</legend>
                <input
                  type="text"
                  name="engine_number"
                  value={formData.engine_number}
                  onChange={handleEngineNumberChange}
                  onFocus={() => setShowEngineSuggest(true)}
                  onBlur={() => setTimeout(() => setShowEngineSuggest(false), 200)}
                  placeholder="Type or select engine no..."
                  className="outlined-input"
                  autoComplete="off"
                />
                {showEngineSuggest && filteredEngineSuggestions.length > 0 && (
                  <div style={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 60,
                    background: '#fff', border: '1px solid #cbd5e1', borderRadius: '8px',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.12)', maxHeight: '220px', overflowY: 'auto', marginTop: '3px'
                  }}>
                    {filteredEngineSuggestions.map((item, idx) => (
                      <div
                        key={idx}
                        onMouseDown={() => {
                          applyEngineMatch(item);
                          setShowEngineSuggest(false);
                        }}
                        style={{ padding: '0.6rem 0.85rem', cursor: 'pointer', fontSize: '0.85rem', borderBottom: '1px solid #f1f5f9' }}
                        onMouseEnter={(e) => e.currentTarget.style.background = '#f8fafc'}
                        onMouseLeave={(e) => e.currentTarget.style.background = '#fff'}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 700, color: '#4f46e5' }}>{item.engine_number}</span>
                          <span style={{ fontSize: '0.72rem', padding: '0.15rem 0.45rem', borderRadius: '4px', background: item.source === 'Booking Order' ? '#ecfdf5' : '#f1f5f9', color: item.source === 'Booking Order' ? '#047857' : '#475569', fontWeight: 600 }}>
                            {item.source}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem', display: 'flex', gap: '0.6rem' }}>
                          <span><strong>Chassis:</strong> {item.chassis_number || '—'}</span>
                          <span>•</span>
                          <span><strong>Color:</strong> {item.color || '—'}</span>
                          {item.product_name && (
                            <>
                              <span>•</span>
                              <span>{item.product_name}</span>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </fieldset>

              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Chassis Number *</legend>
                <input
                  type="text"
                  name="chassis_number"
                  value={formData.chassis_number}
                  onChange={handleInputChange}
                  className="outlined-input"
                  style={formData.chassis_number ? { background: '#f0fdf4', color: '#15803d', fontWeight: 600 } : {}}
                  placeholder="Auto-filled from Engine No"
                />
              </fieldset>

              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Color *</legend>
                <input
                  type="text"
                  name="color"
                  value={formData.color}
                  onChange={handleInputChange}
                  className="outlined-input"
                  style={formData.color ? { background: '#f0fdf4', color: '#15803d', fontWeight: 600 } : {}}
                  placeholder="Auto-filled from Engine No"
                />
              </fieldset>
            </div>

            {/* Row 4: Delivery Terms & Notes */}
            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Delivery Terms</legend>
              <input
                type="text"
                name="delivery_terms"
                value={formData.delivery_terms}
                onChange={handleInputChange}
                className="outlined-input"
              />
            </fieldset>

            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Notes</legend>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleInputChange}
                className="outlined-textarea"
                rows={3}
              />
            </fieldset>

            {/* Form Action Buttons */}
            <div className="form-actions-row" style={{ justifyContent: 'center', marginTop: '1rem' }}>
              <button type="submit" className="btn-save-pill" style={{ minWidth: '120px' }}>
                Save
              </button>
              <button type="button" onClick={handleClear} className="btn-clear-link">
                Clear
              </button>
            </div>

          </div>
        </form>
      )}

      {/* TAB 2: VIEW DELIVERY CHALLANS */}
      {activeTab === 'view' && (
        <div>
          {/* Top Filter Controls */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '220px' }}>
              <fieldset className="outlined-fieldset" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <legend className="outlined-legend">FromDate</legend>
                <input
                  type="text"
                  value={filters.fromDate}
                  onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
                  className="outlined-input"
                />
                <Calendar size={18} color="#64748b" />
              </fieldset>
            </div>

            <div style={{ flex: 1, minWidth: '220px' }}>
              <fieldset className="outlined-fieldset" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <legend className="outlined-legend">ToDate</legend>
                <input
                  type="text"
                  value={filters.toDate}
                  onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
                  className="outlined-input"
                />
                <Calendar size={18} color="#64748b" />
              </fieldset>
            </div>

            <div style={{ paddingTop: '0.2rem', display: 'flex', gap: '0.65rem' }}>
              <button type="button" className="btn-save-pill" style={{ padding: '0.65rem 2rem' }}>
                Submit
              </button>
              <button
                type="button"
                className="btn-save-pill"
                onClick={() => setSelectedDcForPrint(challans[0] || {
                  dc_number: '252464',
                  order_date: '16/09/2026',
                  customer_name: 'GANGADHARAN R',
                  customer_address: '205, SANJAY NAGAR ,\nVYASARPADI\nCHENNAI -600039',
                  customer_phone: '8682838519',
                  product_name: 'HONDA UNICORN',
                  color: 'GREY',
                  engine_number: 'KC40EA4256029',
                  chassis_number: 'ME4KC407HTA255399',
                  key_no: '',
                  file_no: '2995',
                  status: 'Delivered',
                })}
                style={{ background: '#0f172a', padding: '0.65rem 1.4rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}
              >
                <Printer size={16} /> Print Challan
              </button>
            </div>
          </div>

          {/* Table Card Container */}
          <div className="table-card">
            {/* Search Header Banner */}
            <div className="receipt-search-banner">
              <div className="receipt-search-box">
                <Search size={18} color="rgba(255,255,255,0.8)" />
                <input
                  type="text"
                  placeholder="Type here to search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {/* Delivery Challan Table */}
            <div className="table-responsive">
              <table className="karoda-table">
                <thead>
                  <tr>
                    <th>Print</th>
                    <th>DC NUMBER</th>
                    <th>CUSTOMER NAME</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedChallans.length > 0 ? (
                    paginatedChallans.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <button
                              type="button"
                              className="btn-icon-circle"
                              title="Print Delivery Challan"
                              onClick={() => { setSelectedDcForPrint(row); setTimeout(() => window.print(), 100); }}
                            >
                              <Printer size={18} color="#475569" />
                            </button>
                            <button
                              type="button"
                              className="btn-icon-circle"
                              title="Edit Delivery Challan"
                              onClick={() => setEditingDc({ ...row })}
                            >
                              <Pencil size={15} color="#0891b2" />
                            </button>
                            <button
                              type="button"
                              className="btn-icon-circle"
                              title="Delete Delivery Challan"
                              onClick={() => handleDeleteChallan(row.id)}
                            >
                              <Trash2 size={16} color="#ef4444" />
                            </button>
                          </div>
                        </td>
                        <td style={{ fontWeight: 700, color: '#6366f1' }}>{row.dc_number}</td>
                        <td style={{ fontWeight: 600 }}>{row.customer_name}</td>
                        <td>
                          <span className="badge-note-pill" style={{ backgroundColor: '#ecfdf5', color: '#047857' }}>
                            {row.status || 'Delivered'}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                        No delivery challan records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls Footer */}
            <div className="table-pagination-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>Items per page:</span>
                <select
                  className="pagination-select"
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div>
                {filteredChallans.length > 0
                  ? `${(currentPage - 1) * itemsPerPage + 1} - ${Math.min(currentPage * itemsPerPage, filteredChallans.length)} of ${filteredChallans.length}`
                  : '0 of 0'}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <button
                  type="button"
                  className="page-nav-btn"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  className="page-nav-btn"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Page Bottom Footer Banner */}
      <div className="page-footer-banner">
        <div className="badge-gst-software">
          <ShoppingBag size={16} />
          <span>GST Billing Software</span>
        </div>
        <div className="footer-copyright-text">
          Copyright Â©2026 All rights reserved
        </div>
      </div>

      {/* Edit Delivery Challan Modal */}
      {editingDc && (
        <div className="modal-overlay" onClick={() => setEditingDc(null)}>
          <div className="printable-receipt-card" style={{ maxWidth: '560px', background: '#fff', borderRadius: '10px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>Edit Delivery Challan â€” #{editingDc.dc_number}</div>
              <button type="button" className="btn-icon-circle" onClick={() => setEditingDc(null)}><X size={18} /></button>
            </div>
            <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.9rem', maxHeight: '75vh', overflowY: 'auto' }}>
              {[
                ['customer_name', 'Customer Name', 'text'],
                ['customer_phone', 'Phone Number', 'text'],
                ['customer_address', 'Address', 'text'],
                ['product_name', 'Product Name', 'text'],
                ['color', 'Color', 'text'],
                ['engine_number', 'Engine Number', 'text'],
                ['chassis_number', 'Chassis Number', 'text'],
                ['key_no', 'Key No', 'text'],
                ['file_no', 'File No', 'text'],
                ['status', 'Status', 'text']
              ].map(([field, label, type]) => (
                <fieldset key={field} className="outlined-fieldset">
                  <legend className="outlined-legend">{label}</legend>
                  <input
                    type={type}
                    className="outlined-input"
                    value={editingDc[field] || ''}
                    onChange={e => setEditingDc(prev => ({ ...prev, [field]: e.target.value }))}
                  />
                </fieldset>
              ))}
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                <button type="button" className="btn-clear-link" onClick={() => setEditingDc(null)}>Cancel</button>
                <button type="button" className="btn-save-pill" onClick={handleSaveEditDc}>Save Changes</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedDcForPrint && (
        <div className="print-only">
          <DeliveryChallanPrint data={selectedDcForPrint} />
        </div>
      )}
    </div>
  );
};
