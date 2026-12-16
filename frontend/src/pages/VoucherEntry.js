import React, { useState, useEffect, useRef } from 'react';
import { 
  FileText, 
  Calendar, 
  Search, 
  Printer, 
  X, 
  ChevronLeft, 
  ChevronRight,
  Eye,
  Pencil,
  Trash2,
  ShoppingBag,
  CheckCircle2
} from 'lucide-react';
import { voucherService } from '../services/voucherService';
import { customerService } from '../services/customerService';
import { CustomerSearchSelect } from '../components/CustomerSearchSelect';
import { getTodayDateStr } from '../utils/dateUtils';
import { SimpleVoucherPrint } from '../components/VoucherPrintLayout';

// Helper to convert number to words
const numberToWords = (num) => {
  const n = parseInt(num, 10);
  if (isNaN(n) || n <= 0) return 'zero rupees only';
  
  const units = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

  const convert = (val) => {
    if (val < 20) return units[val];
    if (val < 100) return tens[Math.floor(val / 10)] + (val % 10 ? ' ' + units[val % 10] : '');
    if (val < 1000) return units[Math.floor(val / 100)] + ' hundred' + (val % 100 ? ' ' + convert(val % 100) : '');
    if (val < 100000) return convert(Math.floor(val / 1000)) + ' thousand' + (val % 1000 ? ' ' + convert(val % 1000) : '');
    if (val < 10000000) return convert(Math.floor(val / 100000)) + ' lakh' + (val % 100000 ? ' ' + convert(val % 100000) : '');
    return convert(Math.floor(val / 10000000)) + ' crore' + (val % 10000000 ? ' ' + convert(val % 10000000) : '');
  };

  return convert(n) + ' only';
};

// Date Formatter: YYYY-MM-DD -> DD-MM-YYYY
const formatToDDMMYYYY = (dateStr) => {
  if (!dateStr) return '';
  if (dateStr.includes('-') && dateStr.split('-')[0].length === 4) {
    const [y, m, d] = dateStr.split('-');
    return `${d}-${m}-${y}`;
  }
  return dateStr;
};

export const VoucherEntry = () => {
  const [activeTab, setActiveTab] = useState('entry'); // 'entry' | 'view'
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Date picker refs
  const receiptDateRef = useRef(null);
  const fromDateRef = useRef(null);
  const toDateRef = useRef(null);

  // Vouchers Data List
  const [vouchers, setVouchers] = useState([]);

  const [customerList, setCustomerList] = useState(() => customerService.getStoredCustomers());

  const loadCustomers = async () => {
    const list = await customerService.getAllCustomers();
    setCustomerList(list);
  };

  // Form State for Entry Tab
  const [formData, setFormData] = useState({
    account_code: '',
    customer_name: '',
    voucher_date: getTodayDateStr(),
    amount: '0',
    payment_type: '',
    note: ''
  });

  // Filter & Search State for View Tab
  const [filters, setFilters] = useState({
    fromDate: getTodayDateStr(),
    toDate: getTodayDateStr()
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Modal State for Printable Voucher
  const [selectedVoucherForPrint, setSelectedVoucherForPrint] = useState(null);
  const [selectedVoucherForDetail, setSelectedVoucherForDetail] = useState(null);
  const [editingVoucher, setEditingVoucher] = useState(null);

  const handleSaveEditVoucher = async () => {
    try {
      if (editingVoucher && editingVoucher.id) {
        await voucherService.updateVoucher(editingVoucher.id, editingVoucher);
      }
      setVouchers(prev => prev.map(v => v.id === editingVoucher.id ? editingVoucher : v));
      setEditingVoucher(null);
    } catch (err) {
      alert('Failed to update voucher: ' + (err.message || 'Server error'));
    }
  };

  // Fetch vouchers from backend
  const loadVouchers = async () => {
    setLoading(true);
    try {
      const res = await voucherService.getVouchers();
      if (res.success && Array.isArray(res.data)) {
        setVouchers(res.data);
      }
    } catch (err) {
      console.warn('Backend API offline or unreachable, using local state:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVouchers();
    loadCustomers();

    const handleCustSync = () => loadCustomers();
    window.addEventListener('customerUpdated', handleCustSync);
    window.addEventListener('storage', handleCustSync);

    return () => {
      window.removeEventListener('customerUpdated', handleCustSync);
      window.removeEventListener('storage', handleCustSync);
    };
  }, []);

  const handleAccountCodeChange = (e) => {
    const code = e.target.value;
    setFormData(prev => ({ ...prev, account_code: code, customer_name: prev.customer_name }));
    if (code.trim()) {
      const allCustomers = [...customerService.getStoredCustomers(), ...customerList].filter(
        (c, i, arr) => arr.findIndex(x => x.account_code === c.account_code) === i
      );
      const matched = allCustomers.find(
        (c) => c.account_code && c.account_code.trim() === code.trim()
      );
      if (matched) {
        setFormData(prev => ({
          ...prev,
          account_code: code,
          customer_name: matched.name
        }));
      } else {
        setFormData(prev => ({ ...prev, account_code: code, customer_name: '' }));
      }
    } else {
      setFormData(prev => ({ ...prev, account_code: code, customer_name: '' }));
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleDatePick = (field, e) => {
    const formatted = formatToDDMMYYYY(e.target.value);
    if (field === 'voucher_date') {
      setFormData((prev) => ({ ...prev, voucher_date: formatted }));
    } else if (field === 'fromDate') {
      setFilters((prev) => ({ ...prev, fromDate: formatted }));
    } else if (field === 'toDate') {
      setFilters((prev) => ({ ...prev, toDate: formatted }));
    }
  };

  const openDatePicker = (ref) => {
    if (ref.current) {
      if (typeof ref.current.showPicker === 'function') {
        ref.current.showPicker();
      } else {
        ref.current.focus();
        ref.current.click();
      }
    }
  };

  const handleClear = () => {
    setFormData({
      account_code: '',
      customer_name: '',
      voucher_date: getTodayDateStr(),
      amount: '0',
      payment_type: '',
      note: ''
    });
  };

  const handleSubmitEntry = async (e) => {
    e.preventDefault();
    if (!formData.customer_name.trim()) {
      alert('Please enter Customer Name');
      return;
    }
    if (!formData.payment_type) {
      alert('Please select Payment Type');
      return;
    }

    const nextNo = String(vouchers.length + 4889).padStart(5, '0');
    const newEntry = {
      account_code: formData.account_code || '2852',
      customer_name: formData.customer_name.toUpperCase(),
      voucher_date: formData.voucher_date || getTodayDateStr(),
      amount: parseFloat(formData.amount) || 0,
      payment_type: formData.payment_type,
      note: formData.note.trim() || '-',
      voucher_no: nextNo,
      status: 'active'
    };

    try {
      setLoading(true);
      const res = await voucherService.createVoucher(newEntry);
      if (res.success && res.data) {
        setSuccessMessage(`Voucher #${newEntry.voucher_no} created successfully!`);
        setTimeout(() => setSuccessMessage(''), 4000);
        handleClear();
        setActiveTab('view');
        await loadVouchers();
      } else {
        alert('Failed to save voucher: ' + (res?.message || 'Server error'));
      }
    } catch (err) {
      alert('Failed to save voucher: ' + (err.message || 'Server error'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteVoucher = async (id) => {
    if (window.confirm('Are you sure you want to delete this voucher entry?')) {
      try {
        await voucherService.deleteVoucher(id);
        await loadVouchers();
      } catch (err) {
        alert('Failed to delete voucher: ' + (err.message || 'Server error'));
      }
    }
  };

  // Filtered & Searched data
  const filteredVouchers = vouchers.filter((item) => {
    const matchesSearch = 
      item.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.voucher_no.includes(searchQuery) ||
      (item.account_code && item.account_code.includes(searchQuery)) ||
      item.payment_type.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  const totalPages = Math.ceil(filteredVouchers.length / itemsPerPage) || 1;
  const paginatedVouchers = filteredVouchers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div>
      {/* Header Title Section */}
      <div className="page-title-header">
        <div className="page-title-icon">
          <FileText size={20} />
        </div>
        <div className="page-title-text">Voucher-Entry</div>
      </div>

      {/* Navigation Tabs */}
      <div className="karoda-tabs-wrap">
        <button
          className={`karoda-tab ${activeTab === 'entry' ? 'active' : ''}`}
          onClick={() => setActiveTab('entry')}
        >
          Entry
        </button>
        <button
          className={`karoda-tab ${activeTab === 'view' ? 'active' : ''}`}
          onClick={() => setActiveTab('view')}
        >
          View
        </button>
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
        <form onSubmit={handleSubmitEntry} style={{ maxWidth: '680px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            
            {/* Account Code */}
            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Account Code</legend>
              <input
                type="text"
                name="account_code"
                value={formData.account_code}
                onChange={handleAccountCodeChange}
                className="outlined-input"
                placeholder="e.g. 2852"
              />
            </fieldset>
            {formData.account_code && (() => {
              const matched = customerList.find(c => c.account_code && c.account_code.trim() === formData.account_code.trim());
              return matched ? (
                <div style={{ marginTop: '-0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.85rem', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '7px', fontSize: '0.85rem', color: '#047857' }}>
                  <CheckCircle2 size={15} />
                  <span>Customer found: <strong>{matched.name}</strong></span>
                </div>
              ) : null;
            })()}

            {/* Customer Name Lookup */}
            <CustomerSearchSelect
              selectedCustomerName={formData.customer_name}
              onSelectCustomer={(cust) => setFormData((prev) => ({ ...prev, customer_name: cust.name, account_code: cust.account_code || prev.account_code }))}
              customerList={customerList}
              setCustomerList={setCustomerList}
            />

            {/* Receipt Date */}
            <div>
              <fieldset 
                className="outlined-fieldset" 
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                onClick={() => openDatePicker(receiptDateRef)}
              >
                <legend className="outlined-legend">Receipt Date</legend>
                <input
                  type="text"
                  name="voucher_date"
                  value={formData.voucher_date}
                  onChange={handleInputChange}
                  className="outlined-input"
                  style={{ cursor: 'pointer' }}
                />
                <Calendar size={18} color="#475569" style={{ cursor: 'pointer' }} />
                <input 
                  type="date" 
                  ref={receiptDateRef} 
                  onChange={(e) => handleDatePick('voucher_date', e)} 
                  style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }} 
                />
              </fieldset>
            </div>

            {/* Amount */}
            <div>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Amount</legend>
                <input
                  type="number"
                  name="amount"
                  value={formData.amount}
                  onChange={handleInputChange}
                  className="outlined-input"
                />
              </fieldset>
            </div>

            {/* Payment Type * Dropdown */}
            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Payment Type *</legend>
              <select
                name="payment_type"
                value={formData.payment_type}
                onChange={handleInputChange}
                className="outlined-select"
                style={{ cursor: 'pointer' }}
                required
              >
                <option value="" disabled hidden>Select Payment Type</option>
                <option value="CASH">CASH</option>
                <option value="CARD">CARD</option>
                <option value="UPI">UPI</option>
                <option value="CHEQUE">CHEQUE</option>
                <option value="ONLINE">ONLINE</option>
              </select>
            </fieldset>

            {/* Note */}
            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Note</legend>
              <input
                type="text"
                name="note"
                value={formData.note}
                onChange={handleInputChange}
                className="outlined-input"
              />
            </fieldset>

            {/* Action Buttons */}
            <div className="form-actions-row" style={{ justifyContent: 'center', marginTop: '1rem' }}>
              <button type="submit" className="btn-save-pill" style={{ minWidth: '120px' }} disabled={loading}>
                {loading ? 'Submitting...' : 'Submit'}
              </button>
              <button type="button" onClick={handleClear} className="btn-clear-link">
                Cancel
              </button>
            </div>

          </div>
        </form>
      )}

      {/* TAB 2: VIEW VOUCHERS & FILTER TABLE */}
      {activeTab === 'view' && (
        <div>
          {/* Top Filter Controls */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '220px' }}>
              <fieldset 
                className="outlined-fieldset" 
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                onClick={() => openDatePicker(fromDateRef)}
              >
                <legend className="outlined-legend">FromDate</legend>
                <input
                  type="text"
                  value={filters.fromDate}
                  onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
                  className="outlined-input"
                  style={{ cursor: 'pointer' }}
                />
                <Calendar size={18} color="#475569" />
                <input 
                  type="date" 
                  ref={fromDateRef} 
                  onChange={(e) => handleDatePick('fromDate', e)} 
                  style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }} 
                />
              </fieldset>
            </div>

            <div style={{ flex: 1, minWidth: '220px' }}>
              <fieldset 
                className="outlined-fieldset" 
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                onClick={() => openDatePicker(toDateRef)}
              >
                <legend className="outlined-legend">ToDate</legend>
                <input
                  type="text"
                  value={filters.toDate}
                  onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
                  className="outlined-input"
                  style={{ cursor: 'pointer' }}
                />
                <Calendar size={18} color="#475569" />
                <input 
                  type="date" 
                  ref={toDateRef} 
                  onChange={(e) => handleDatePick('toDate', e)} 
                  style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }} 
                />
              </fieldset>
            </div>

            <div style={{ paddingTop: '0.2rem' }}>
              <button type="button" className="btn-save-pill" style={{ padding: '0.65rem 2rem' }}>
                Submit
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
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {/* Vouchers Table */}
            <div className="table-responsive">
              <table className="karoda-table">
                <thead>
                  <tr>
                    <th>Print</th>
                    <th>DATE</th>
                    <th>VOUCHERNO</th>
                    <th>ACCT.NO</th>
                    <th>CUSTOMER NAME</th>
                    <th>AMOUNT</th>
                    <th>NOTE</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedVouchers.length > 0 ? (
                    paginatedVouchers.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <button
                            type="button"
                            className="btn-icon-circle"
                            title="Print Voucher"
                            onClick={() => setSelectedVoucherForPrint(row)}
                          >
                            <Printer size={18} color="#475569" />
                          </button>
                        </td>
                        <td>{row.voucher_date}</td>
                        <td>{row.voucher_no}</td>
                        <td>{row.account_code || '-'}</td>
                        <td style={{ fontWeight: 600 }}>{row.customer_name}</td>
                        <td>{row.amount}</td>
                        <td>
                          <span className="badge-note-pill">{row.note || '-'}</span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                            <button
                              type="button"
                              className="btn-icon-circle"
                              title="Edit Voucher"
                              onClick={() => setEditingVoucher({ ...row })}
                            >
                              <Pencil size={15} color="#0891b2" />
                            </button>
                            <button
                              type="button"
                              className="btn-icon-circle"
                              title="Delete / Cancel Voucher"
                              onClick={() => handleDeleteVoucher(row.id)}
                              style={{ border: '1px solid #e2e8f0' }}
                            >
                              <X size={16} color="#64748b" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                        No voucher records found.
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
                {filteredVouchers.length > 0
                  ? `${(currentPage - 1) * itemsPerPage + 1} - ${Math.min(currentPage * itemsPerPage, filteredVouchers.length)} of ${filteredVouchers.length}`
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
          Copyright ©2026 All rights reserved
        </div>
      </div>

      {/* Edit Voucher Modal */}
      {editingVoucher && (
        <div className="modal-overlay" onClick={() => setEditingVoucher(null)}>
          <div className="printable-receipt-card" style={{ maxWidth: '440px', background: '#fff', borderRadius: '10px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>Edit Voucher — #{editingVoucher.voucher_no}</div>
              <button type="button" className="btn-icon-circle" onClick={() => setEditingVoucher(null)}><X size={18} /></button>
            </div>
            <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {[
                ['customer_name', 'Customer Name', 'text'],
                ['voucher_date', 'Date', 'text'],
                ['amount', 'Amount', 'number'],
                ['account_code', 'Account Code', 'text'],
                ['note', 'Note', 'text']
              ].map(([field, label, type]) => (
                <fieldset key={field} className="outlined-fieldset">
                  <legend className="outlined-legend">{label}</legend>
                  <input
                    type={type}
                    className="outlined-input"
                    value={editingVoucher[field] || ''}
                    onChange={e => setEditingVoucher(prev => ({ ...prev, [field]: e.target.value }))}
                  />
                </fieldset>
              ))}
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Payment Type</legend>
                <select
                  className="outlined-select"
                  value={editingVoucher.payment_type || ''}
                  onChange={e => setEditingVoucher(prev => ({ ...prev, payment_type: e.target.value }))}
                >
                  <option value="CASH">CASH</option>
                  <option value="CARD">CARD</option>
                  <option value="UPI">UPI</option>
                  <option value="CHEQUE">CHEQUE</option>
                  <option value="NEFT">NEFT</option>
                </select>
              </fieldset>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                <button type="button" className="btn-clear-link" onClick={() => setEditingVoucher(null)}>Cancel</button>
                <button type="button" className="btn-save-pill" onClick={handleSaveEditVoucher}>Save Changes</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Print Preview Modal */}
      {selectedVoucherForPrint && (
        <div className="modal-overlay" onClick={() => setSelectedVoucherForPrint(null)}>
          <div className="printable-receipt-card" style={{ maxWidth: '720px', background: '#f8fafc', borderRadius: '10px' }} onClick={(e) => e.stopPropagation()}>
            {/* Modal Action Bar */}
            <div className="no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1.25rem', borderBottom: '1px solid #e2e8f0', background: '#fff', borderTopLeftRadius: '10px', borderTopRightRadius: '10px' }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>Voucher Preview — #{selectedVoucherForPrint.voucher_no}</div>
              <div style={{ display: 'flex', gap: '0.65rem' }}>
                <button type="button" className="btn-save-pill" onClick={() => window.print()} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 1.1rem', fontSize: '0.85rem' }}>
                  <Printer size={15} /> Print
                </button>
                <button type="button" className="btn-icon-circle" onClick={() => setSelectedVoucherForPrint(null)}><X size={18} /></button>
              </div>
            </div>

            {/* Printable Voucher Body */}
            <div style={{ padding: '1.25rem', display: 'flex', justifyContent: 'center' }}>
              <SimpleVoucherPrint
                voucherNo={selectedVoucherForPrint.voucher_no}
                date={selectedVoucherForPrint.voucher_date}
                customerName={selectedVoucherForPrint.customer_name}
                amount={selectedVoucherForPrint.amount}
                accountCode={selectedVoucherForPrint.account_code || '2852'}
                paymentType={selectedVoucherForPrint.payment_type}
                title="VOUCHER ENTRY"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
