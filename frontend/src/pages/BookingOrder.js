import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  FileText, 
  Home, 
  Calendar, 
  Search, 
  Printer, 
  X, 
  CheckCircle2,
  AlertCircle,
  User,
  Phone,
  Trash2,
  RotateCcw,
  Pencil
} from 'lucide-react';
import { bookingOrderService } from '../services/bookingOrderService';
import { getTodayDateStr, getFutureDateStr, getCurrentYear } from '../utils/dateUtils';
import { BookingOrderPrint } from '../components/VoucherPrintLayout';

const BIKE_MODELS = [
  'Royal Enfield Classic 350',
  'Royal Enfield Hunter 350',
  'Royal Enfield Meteor 350',
  'Royal Enfield Bullet 350',
  'Royal Enfield Himalayan 450',
  'Royal Enfield Guerrilla 450',
  'Royal Enfield Shotgun 650',
  'Royal Enfield Continental GT 650',
  'Royal Enfield Interceptor 650',
  'Royal Enfield Super Meteor 650'
];

export const BookingOrder = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // Tab State
  const isViewRoute = location.pathname.endsWith('/view');
  const [activeTab, setActiveTab] = useState(isViewRoute ? 'view' : 'entry');

  useEffect(() => {
    setActiveTab(location.pathname.endsWith('/view') ? 'view' : 'entry');
  }, [location.pathname]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'view') {
      navigate('/booking-order/view');
    } else {
      navigate('/booking-order/entry');
    }
  };

  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Booking Orders List
  const [bookingOrders, setBookingOrders] = useState([]);

  // Form State for Entry tab
  const [formData, setFormData] = useState({
    customer_name: '',
    contact_number: '',
    model_name: 'Royal Enfield Classic 350',
    engine_number: '',
    chassis_number: '',
    color: 'Stealth Black',
    variant: 'Dual Channel ABS',
    booking_date: getTodayDateStr(),
    expected_delivery_date: getFutureDateStr(12),
    total_amount: '225000',
    booking_amount: '25000',
    balance_amount: '200000',
    payment_mode: 'CASH',
    sales_executive: 'Product Manager',
    notes: '',
    status: 'Confirmed'
  });

  // Modal State for Printable Voucher
  const [selectedOrderForPrint, setSelectedOrderForPrint] = useState(null);

  // Edit Modal State
  const [editingOrder, setEditingOrder] = useState(null);

  const handleSaveEdit = async () => {
    try {
      await bookingOrderService.updateBookingOrder(editingOrder.id, editingOrder);
      await loadBookingOrders();
    } catch (err) {
      alert('Failed to update: ' + (err.message || 'Server error'));
    }
    setEditingOrder(null);
  };

  // Search & Pagination State for View tab
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  // Fetch Booking Orders on load
  const loadBookingOrders = async () => {
    try {
      setLoading(true);
      const res = await bookingOrderService.getBookingOrders();
      if (res && res.success && res.data) {
        setBookingOrders(res.data);
      }
    } catch (err) {
      console.log('Error loading booking orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookingOrders();
  }, []);


  const handleAmountChange = (field, value) => {
    const updated = { ...formData, [field]: value };
    const total = parseFloat(field === 'total_amount' ? value : formData.total_amount) || 0;
    const booking = parseFloat(field === 'booking_amount' ? value : formData.booking_amount) || 0;
    updated.balance_amount = Math.max(0, total - booking).toString();
    setFormData(updated);
  };

  // Handle Form Submit
  const handleSubmitEntry = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMessage('');

    if (!formData.customer_name.trim()) {
      setErrorMessage('Customer Name is required.');
      return;
    }

    try {
      setLoading(true);
      const res = await bookingOrderService.createBookingOrder(formData);
      if (res && res.success) {
        setSuccessMessage('Booking Order registered successfully!');
        handleClear();
        setTimeout(() => {
          setSuccessMessage('');
          handleTabChange('view');
        }, 1200);
        await loadBookingOrders();
      } else {
        setErrorMessage('Failed to save Booking Order: ' + (res?.message || 'Server error'));
      }
    } catch (err) {
      setErrorMessage('Failed to save Booking Order: ' + (err.message || 'Server error'));
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setFormData({
      customer_name: '',
      contact_number: '',
      model_name: 'Royal Enfield Classic 350',
      engine_number: '',
      chassis_number: '',
      color: 'Stealth Black',
      variant: 'Dual Channel ABS',
      booking_date: getTodayDateStr(),
      expected_delivery_date: getFutureDateStr(12),
      total_amount: '225000',
      booking_amount: '25000',
      balance_amount: '200000',
      payment_mode: 'CASH',
      sales_executive: 'Product Manager',
      notes: '',
      status: 'Confirmed'
    });
    setErrorMessage('');
  };

  const handleDeleteOrder = async (id) => {
    if (window.confirm('Are you sure you want to delete this Booking Order?')) {
      try {
        await bookingOrderService.deleteBookingOrder(id);
        await loadBookingOrders();
      } catch (err) {
        alert('Failed to delete entry: ' + (err.message || 'Server error'));
      }
    }
  };

  // Filtered Booking Orders
  const filteredOrders = bookingOrders.filter((item) => {
    const q = searchQuery.toLowerCase();
    return (
      (item.booking_no && item.booking_no.toLowerCase().includes(q)) ||
      (item.customer_name && item.customer_name.toLowerCase().includes(q)) ||
      (item.contact_number && item.contact_number.toLowerCase().includes(q)) ||
      (item.model_name && item.model_name.toLowerCase().includes(q)) ||
      (item.town_city && item.town_city.toLowerCase().includes(q))
    );
  });

  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage) || 1;
  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="order-booking-container">
      {/* Top Breadcrumb & Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div className="page-title-icon">
            <FileText size={22} />
          </div>
          <div>
            <div className="page-title-text" style={{ margin: 0, fontSize: '1.45rem' }}>
              Order Booking
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: '#64748b', marginTop: '0.15rem' }}>
              <Home size={13} color="#94a3b8" />
              <span>•</span>
              <span>Sales</span>
              <span>•</span>
              <span style={{ fontWeight: 600, color: '#475569' }}>Order Booking</span>
            </div>
          </div>
        </div>

        {/* Top Right Quick Save Button in Entry Tab */}
        {activeTab === 'entry' && (
          <button 
            type="button" 
            onClick={handleSubmitEntry}
            disabled={loading}
            className="btn-save-pill"
            style={{ padding: '0.6rem 2.2rem', boxShadow: '0 4px 14px rgba(99, 102, 241, 0.35)' }}
          >
            {loading ? 'Saving...' : 'Save'}
          </button>
        )}
      </div>

      {/* Navigation Tabs (Entry / View) */}
      <div className="karoda-tabs-wrap">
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

      {/* Success Alert */}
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

      {/* Error Alert */}
      {errorMessage && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          backgroundColor: '#fef2f2',
          color: '#b91c1c',
          border: '1px solid #fecaca',
          borderRadius: '8px',
          padding: '0.85rem 1.25rem',
          marginBottom: '1.5rem'
        }}>
          <AlertCircle size={18} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* TAB 1: ENTRY FORM */}
      {activeTab === 'entry' && (
        <form onSubmit={handleSubmitEntry}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
            
            {/* Vehicle & Booking Specifications */}
            <div className="table-card" style={{ padding: '1.5rem', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <div className="booking-section-header">
                <div className="booking-section-icon-badge">
                  <FileText size={18} />
                </div>
                <h3 className="booking-section-title">Booking Details</h3>
              </div>

              {/* Customer Name & Contact Number */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                <div className="booking-input-wrap">
                  <User size={16} color="#64748b" style={{ flexShrink: 0 }} />
                  <input
                    type="text"
                    required
                    placeholder="Customer Name*"
                    value={formData.customer_name}
                    onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                  />
                </div>
                <div className="booking-input-wrap">
                  <Phone size={16} color="#64748b" style={{ flexShrink: 0 }} />
                  <input
                    type="text"
                    placeholder="Contact Number"
                    value={formData.contact_number}
                    maxLength={10}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setFormData({ ...formData, contact_number: val });
                    }}
                  />
                </div>
              </div>

              <div className="form-grid-3" style={{ marginBottom: '1.25rem' }}>
                {/* Model Name */}
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Motorcycle Model*</legend>
                  <select
                    className="outlined-select"
                    value={formData.model_name}
                    onChange={(e) => setFormData({ ...formData, model_name: e.target.value })}
                  >
                    {BIKE_MODELS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </fieldset>

                {/* Color */}
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Color / Shade</legend>
                  <input
                    type="text"
                    className="outlined-input"
                    placeholder="e.g. Stealth Black / Halcyon Green"
                    value={formData.color}
                    onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  />
                </fieldset>

                {/* Variant */}
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Variant</legend>
                  <input
                    type="text"
                    className="outlined-input"
                    placeholder="e.g. Dual Channel ABS Alloy"
                    value={formData.variant}
                    onChange={(e) => setFormData({ ...formData, variant: e.target.value })}
                  />
                </fieldset>
              </div>

              {/* Engine & Chassis Number */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Engine Number</legend>
                  <input
                    type="text"
                    className="outlined-input"
                    placeholder="e.g. ME4JD254..."
                    value={formData.engine_number}
                    onChange={(e) => setFormData({ ...formData, engine_number: e.target.value })}
                  />
                </fieldset>
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Chassis Number</legend>
                  <input
                    type="text"
                    className="outlined-input"
                    placeholder="e.g. ME4KC407..."
                    value={formData.chassis_number}
                    onChange={(e) => setFormData({ ...formData, chassis_number: e.target.value })}
                  />
                </fieldset>
              </div>

              <div className="form-grid-3" style={{ marginBottom: '1.25rem' }}>
                {/* Booking Date */}
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Booking Date*</legend>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <input
                      type="text"
                      className="outlined-input"
                      value={formData.booking_date}
                      onChange={(e) => setFormData({ ...formData, booking_date: e.target.value })}
                    />
                    <Calendar size={16} color="#64748b" />
                  </div>
                </fieldset>

                {/* Expected Delivery Date */}
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Expected Delivery Date</legend>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <input
                      type="text"
                      className="outlined-input"
                      value={formData.expected_delivery_date}
                      onChange={(e) => setFormData({ ...formData, expected_delivery_date: e.target.value })}
                    />
                    <Calendar size={16} color="#64748b" />
                  </div>
                </fieldset>

                {/* Sales Executive */}
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Sales Executive / Advisor</legend>
                  <input
                    type="text"
                    className="outlined-input"
                    placeholder="Staff / Advisor Name"
                    value={formData.sales_executive}
                    onChange={(e) => setFormData({ ...formData, sales_executive: e.target.value })}
                  />
                </fieldset>
              </div>

              <div className="form-grid-3" style={{ marginBottom: '1.25rem' }}>
                {/* Total On-Road Price */}
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Total Estimate Price (₹)*</legend>
                  <input
                    type="number"
                    className="outlined-input"
                    placeholder="225000"
                    value={formData.total_amount}
                    onChange={(e) => handleAmountChange('total_amount', e.target.value)}
                  />
                </fieldset>

                {/* Advance Booking Amount */}
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Advance Booking Amount (₹)*</legend>
                  <input
                    type="number"
                    className="outlined-input"
                    placeholder="25000"
                    value={formData.booking_amount}
                    onChange={(e) => handleAmountChange('booking_amount', e.target.value)}
                  />
                </fieldset>

                {/* Balance Due */}
                <fieldset className="outlined-fieldset" style={{ backgroundColor: '#f8fafc' }}>
                  <legend className="outlined-legend" style={{ color: '#047857' }}>Balance Amount Due (₹)</legend>
                  <input
                    type="number"
                    readOnly
                    className="outlined-input"
                    style={{ fontWeight: 700, color: '#047857' }}
                    value={formData.balance_amount}
                  />
                </fieldset>
              </div>

              <div className="form-grid" style={{ marginBottom: '1.25rem' }}>
                {/* Payment Mode */}
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Payment Mode*</legend>
                  <select
                    className="outlined-select"
                    value={formData.payment_mode}
                    onChange={(e) => setFormData({ ...formData, payment_mode: e.target.value })}
                  >
                    <option value="CASH">CASH</option>
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="CARD">DEBIT / CREDIT CARD</option>
                    <option value="NET BANKING">NET BANKING / NEFT</option>
                    <option value="CHEQUE">CHEQUE</option>
                    <option value="FINANCE">VEHICLE FINANCE / EMI</option>
                  </select>
                </fieldset>

                {/* Status */}
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Order Status</legend>
                  <select
                    className="outlined-select"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="Confirmed">Confirmed</option>
                    <option value="Pending Allocation">Pending Allocation</option>
                    <option value="Ready for Delivery">Ready for Delivery</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </fieldset>
              </div>

            </div>

            {/* Bottom Form Action Buttons */}
            <div className="form-actions-row" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-start', marginTop: '0.5rem' }}>
              <button 
                type="submit" 
                disabled={loading}
                className="btn-save-pill" 
                style={{ padding: '0.65rem 2.5rem', fontSize: '0.95rem' }}
              >
                {loading ? 'Saving...' : 'Save Booking Order'}
              </button>
              <button 
                type="button" 
                onClick={handleClear} 
                className="btn-clear-link"
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <RotateCcw size={15} /> Clear Form
              </button>
            </div>

          </div>
        </form>
      )}

      {/* TAB 2: VIEW LIST */}
      {activeTab === 'view' && (
        <div className="table-card">
          {/* Header Search & Count Bar */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '1.1rem 1.4rem',
            borderBottom: '1px solid #e2e8f0',
            flexWrap: 'wrap',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                Booking Orders List
              </h3>
              <span className="badge-note-pill">
                {filteredOrders.length} records
              </span>
            </div>

            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              backgroundColor: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: '24px',
              padding: '0.4rem 0.9rem',
              minWidth: '280px'
            }}>
              <Search size={16} color="#64748b" />
              <input
                type="text"
                placeholder="Search by Booking #, Name, Phone..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '0.85rem' }}
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}>
                  <X size={14} color="#64748b" />
                </button>
              )}
            </div>
          </div>

          {/* Table */}
          <div className="table-responsive">
            <table className="karoda-table">
              <thead>
                <tr>
                  <th>Booking No</th>
                  <th>Date</th>
                  <th>Customer Name</th>
                  <th>Vehicle Model</th>
                  <th style={{ textAlign: 'right' }}>Advance Paid</th>
                  <th style={{ textAlign: 'right' }}>Balance Due</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedOrders.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '3rem 1rem', color: '#94a3b8' }}>
                      No booking orders found. Use the <strong>Entry</strong> tab to create your first booking!
                    </td>
                  </tr>
                ) : (
                  paginatedOrders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <span style={{ fontWeight: 700, color: '#6366f1', letterSpacing: '0.02em' }}>
                          {order.booking_no}
                        </span>
                      </td>
                      <td style={{ color: '#475569', fontSize: '0.85rem' }}>
                        {order.booking_date}
                      </td>
                      <td style={{ fontWeight: 600, color: '#0f172a' }}>{order.customer_name}</td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.88rem' }}>
                          {order.model_name}
                        </div>
                        {order.color && (
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                            {order.color} {order.variant ? `• ${order.variant}` : ''}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600, color: '#047857' }}>
                        ₹{parseFloat(order.booking_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600, color: '#b91c1c' }}>
                        ₹{parseFloat(order.balance_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td>
                        <span className="badge-pill" style={{
                          backgroundColor: order.status === 'Confirmed' ? '#ecfdf5' : '#fef3c7',
                          color: order.status === 'Confirmed' ? '#047857' : '#b45309',
                          border: `1px solid ${order.status === 'Confirmed' ? '#a7f3d0' : '#fde68a'}`,
                          padding: '0.2rem 0.6rem',
                          borderRadius: '12px',
                          fontSize: '0.75rem',
                          fontWeight: 600
                        }}>
                          {order.status || 'Confirmed'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <button
                            type="button"
                            className="btn-icon-circle"
                            onClick={() => setSelectedOrderForPrint(order)}
                            title="Print Booking Voucher"
                            style={{ color: '#6366f1' }}
                          >
                            <Printer size={16} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon-circle"
                            onClick={() => setEditingOrder({ ...order })}
                            title="Edit Booking"
                            style={{ color: '#0891b2' }}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon-circle"
                            onClick={() => handleDeleteOrder(order.id)}
                            title="Delete Booking"
                            style={{ color: '#ef4444' }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="table-pagination-row">
              <span>Page {currentPage} of {totalPages}</span>
              <div style={{ display: 'flex', gap: '0.25rem' }}>
                <button
                  type="button"
                  className="page-nav-btn"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="page-nav-btn"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {editingOrder && (
        <div className="modal-overlay" onClick={() => setEditingOrder(null)}>
          <div className="printable-receipt-card" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>Edit Booking — #{editingOrder.booking_no}</div>
              <button type="button" className="btn-icon-circle" onClick={() => setEditingOrder(null)}><X size={18} /></button>
            </div>
            <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {[
                ['customer_name', 'Customer Name'],
                ['contact_number', 'Contact Number'],
                ['model_name', 'Model Name'],
                ['color', 'Color'],
                ['variant', 'Variant'],
                ['engine_number', 'Engine Number'],
                ['chassis_number', 'Chassis Number'],
                ['booking_date', 'Booking Date'],
                ['expected_delivery_date', 'Expected Delivery Date'],
                ['sales_executive', 'Sales Executive'],
                ['notes', 'Notes']
              ].map(([field, label]) => (
                <fieldset key={field} className="outlined-fieldset">
                  <legend className="outlined-legend">{label}</legend>
                  <input type="text" className="outlined-input" value={editingOrder[field] || ''} onChange={(e) => setEditingOrder((prev) => ({ ...prev, [field]: e.target.value }))} />
                </fieldset>
              ))}
              {[['total_amount', 'Total Amount (₹)'], ['booking_amount', 'Booking Amount (₹)'], ['balance_amount', 'Balance Amount (₹)']].map(([field, label]) => (
                <fieldset key={field} className="outlined-fieldset">
                  <legend className="outlined-legend">{label}</legend>
                  <input type="number" className="outlined-input" value={editingOrder[field] || ''} onChange={(e) => setEditingOrder((prev) => ({ ...prev, [field]: e.target.value }))} />
                </fieldset>
              ))}
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Status</legend>
                <select className="outlined-select" value={editingOrder.status || 'Confirmed'} onChange={(e) => setEditingOrder((prev) => ({ ...prev, status: e.target.value }))}>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Pending Allocation">Pending Allocation</option>
                  <option value="Ready for Delivery">Ready for Delivery</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </fieldset>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn-clear-link" onClick={() => setEditingOrder(null)}>Cancel</button>
                <button type="button" className="btn-save-pill" onClick={handleSaveEdit}>Save Changes</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedOrderForPrint && (
        <div className="modal-overlay" onClick={() => setSelectedOrderForPrint(null)}>
          <div className="printable-receipt-card" style={{ maxWidth: '720px', background: '#f8fafc', borderRadius: '10px' }} onClick={(e) => e.stopPropagation()}>
            <div className="no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1.25rem', borderBottom: '1px solid #e2e8f0', background: '#fff', borderTopLeftRadius: '10px', borderTopRightRadius: '10px' }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>Booking Order — #{selectedOrderForPrint.booking_no}</div>
              <div style={{ display: 'flex', gap: '0.65rem' }}>
                <button type="button" className="btn-save-pill" onClick={() => window.print()} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 1.1rem', fontSize: '0.85rem' }}>
                  <Printer size={15} /> Print
                </button>
                <button type="button" className="btn-icon-circle" onClick={() => setSelectedOrderForPrint(null)}><X size={18} /></button>
              </div>
            </div>
            <div style={{ padding: '1.25rem', display: 'flex', justifyContent: 'center' }}>
              <BookingOrderPrint data={selectedOrderForPrint} />
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
