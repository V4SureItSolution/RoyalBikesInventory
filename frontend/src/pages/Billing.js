import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Receipt,
  Home,
  Calendar,
  Search,
  Eye,
  Pencil,
  Printer,
  Trash2,
  Plus,
  X,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ShoppingBag,
  CreditCard,
  UserPlus
} from 'lucide-react';
import { billingService } from '../services/billingService';
import { vendorService } from '../services/vendorService';
import { BillingPrintLayout } from '../components/BillingPrintLayout';
import { getTodayDateStr, convertDateToDisplay } from '../utils/dateUtils';

export const Billing = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const resolveTabFromPath = (pathname) => {
    if (pathname.endsWith('/view')) return 'view';
    if (pathname.endsWith('/payment-tracking')) return 'payment-tracking';
    return 'entry';
  };

  const [activeTab, setActiveTab] = useState(() => resolveTabFromPath(location.pathname));

  useEffect(() => {
    setActiveTab(resolveTabFromPath(location.pathname));
  }, [location.pathname]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    navigate(`/billing/${tab}`);
  };

  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Shared Data
  const [vendors, setVendors] = useState(() => vendorService.getStoredVendors());
  const [fittingProducts, setFittingProducts] = useState([]);
  const [bills, setBills] = useState([]);

  // Entry Form State
  const [editingBillId, setEditingBillId] = useState(null);
  const [editingBillingCode, setEditingBillingCode] = useState('');
  const [originalBillItems, setOriginalBillItems] = useState([]);

  const [vendorSearch, setVendorSearch] = useState('');
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [showVendorDropdown, setShowVendorDropdown] = useState(false);

  // Add New Vendor Modal
  const [showAddVendorModal, setShowAddVendorModal] = useState(false);
  const [newVendorForm, setNewVendorForm] = useState({ name: '', phone: '', city: '' });

  // Bill Dates & Financials
  const [billDate, setBillDate] = useState(getTodayDateStr);
  const [paymentDate, setPaymentDate] = useState(getTodayDateStr);
  const [dueDate, setDueDate] = useState('');
  const [billDiscount, setBillDiscount] = useState('0');
  const [taxPercent, setTaxPercent] = useState('18');
  const [initialAmountPaid, setInitialAmountPaid] = useState('0');
  const [paymentRemarks, setPaymentRemarks] = useState('');

  // Product Selection State
  const [productSearch, setProductSearch] = useState('');
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productQty, setProductQty] = useState('1');
  const [billItems, setBillItems] = useState([]);

  const billDatePickerRef = useRef(null);
  const paymentDatePickerRef = useRef(null);
  const dueDatePickerRef = useRef(null);

  // Billing View Filters & Pagination
  const [billingIdSearch, setBillingIdSearch] = useState('');
  const [productNameSearch, setProductNameSearch] = useState('');
  const [viewStatusFilter, setViewStatusFilter] = useState('ALL');
  const [paymentTrackingSearch, setPaymentTrackingSearch] = useState('');
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Print / Payment Modals
  const [printingBill, setPrintingBill] = useState(null);
  const [paymentModalBill, setPaymentModalBill] = useState(null);
  const [paymentHistoryBill, setPaymentHistoryBill] = useState(null);
  const [selectedVendorHistory, setSelectedVendorHistory] = useState(null);
  const [inlinePaymentBill, setInlinePaymentBill] = useState(null);
  const [inlinePaymentForm, setInlinePaymentForm] = useState({
    amount: '',
    payment_date: getTodayDateStr(),
    payment_mode: 'CASH',
    remarks: ''
  });
  const [inlinePaymentError, setInlinePaymentError] = useState('');
  const [inlinePaymentSuccess, setInlinePaymentSuccess] = useState('');
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    payment_date: getTodayDateStr(),
    due_date: '',
    payment_mode: 'CASH',
    remarks: ''
  });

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

  const showSuccess = (msg) => {
    setErrorMessage('');
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 4000);
  };

  const loadAllData = async () => {
    try {
      setLoading(true);
      const [vendorList, prodRes, billRes] = await Promise.all([
        vendorService.getAllVendors(),
        billingService.getFittingProducts(),
        billingService.getBills()
      ]);
      if (Array.isArray(vendorList)) {
        setVendors(vendorList);
      }
      if (prodRes && prodRes.success && Array.isArray(prodRes.data)) {
        setFittingProducts(prodRes.data);
      }
      if (billRes && billRes.success && Array.isArray(billRes.data)) {
        setBills(billRes.data);
      }
    } catch (err) {
      console.warn('Error loading billing data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
    const syncVendors = async () => {
      const list = await vendorService.getAllVendors();
      setVendors(list);
    };
    window.addEventListener('vendorUpdated', syncVendors);
    return () => window.removeEventListener('vendorUpdated', syncVendors);
  }, []);

  // Filtered vendors for searchable dropdown
  const filteredVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    if (!q) return vendors;
    return vendors.filter(
      (v) =>
        (v.name || '').toLowerCase().includes(q) ||
        (v.city || '').toLowerCase().includes(q) ||
        (v.phone || '').toLowerCase().includes(q)
    );
  }, [vendors, vendorSearch]);

  // Helper: get live available stock for a product key, adding back original bill qty if editing
  const getEffectiveAvailableStock = (particularsKey) => {
    const prod = fittingProducts.find((p) => p.particulars_key === particularsKey);
    const dbAvail = prod ? Number(prod.available_qty || 0) : 0;
    const originalQty = editingBillId
      ? originalBillItems
        .filter((it) => it.particulars_key === particularsKey)
        .reduce((sum, it) => sum + Number(it.qty || 0), 0)
      : 0;
    const alreadyInBill = billItems
      .filter((it) => it.particulars_key === particularsKey)
      .reduce((sum, it) => sum + Number(it.qty || 0), 0);
    return {
      totalAllowed: Number((dbAvail + originalQty).toFixed(2)),
      remainingToAdd: Math.max(0, Number((dbAvail + originalQty - alreadyInBill).toFixed(2)))
    };
  };

  // Filtered Fitting products by Model Name or Part Name
  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return fittingProducts.filter((p) => {
      if (!q) return true;
      return (
        (p.product_name || '').toLowerCase().includes(q) ||
        (p.model_name || '').toLowerCase().includes(q) ||
        (p.models_label || '').toLowerCase().includes(q)
      );
    });
  }, [fittingProducts, productSearch]);

  const handleSelectProduct = (prod) => {
    setSelectedProduct(prod);
    setProductSearch(prod.model_name ? `${prod.product_name} (${prod.model_name})` : prod.product_name);
    setShowProductDropdown(false);
    const { remainingToAdd } = getEffectiveAvailableStock(prod.particulars_key);
    setProductQty(remainingToAdd > 0 ? '1' : '0');
    setErrorMessage('');
  };

  const handleAddProductToBill = () => {
    setErrorMessage('');
    if (!selectedProduct) {
      setErrorMessage('Please search and select a Fitting product.');
      return;
    }

    const qtyNum = parseFloat(productQty);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      setErrorMessage('Product quantity must be greater than 0.');
      return;
    }

    const { remainingToAdd } = getEffectiveAvailableStock(selectedProduct.particulars_key);
    if (remainingToAdd <= 0) {
      setErrorMessage(`"${selectedProduct.product_name}" is out of stock.`);
      return;
    }
    if (qtyNum > remainingToAdd) {
      setErrorMessage(
        `Cannot add ${qtyNum} of "${selectedProduct.product_name}". Only ${remainingToAdd} available in stock.`
      );
      return;
    }

    const sellPrice = Number(selectedProduct.sell_price || 0);
    setBillItems((prev) => {
      const existingIdx = prev.findIndex((it) => it.particulars_key === selectedProduct.particulars_key);
      if (existingIdx >= 0) {
        const updated = [...prev];
        const nextQty = Number((Number(updated[existingIdx].qty) + qtyNum).toFixed(2));
        updated[existingIdx] = {
          ...updated[existingIdx],
          qty: nextQty,
          amount: Number((nextQty * updated[existingIdx].unit_price).toFixed(2))
        };
        return updated;
      }
      return [
        ...prev,
        {
          fitting_id: selectedProduct.fitting_id || null,
          particulars_key: selectedProduct.particulars_key,
          product_name: selectedProduct.product_name,
          model_name: selectedProduct.model_name || '',
          qty: qtyNum,
          unit_price: sellPrice,
          discount: 0,
          amount: Number((qtyNum * sellPrice).toFixed(2))
        }
      ];
    });

    setSelectedProduct(null);
    setProductSearch('');
    setProductQty('1');
  };

  const handleRemoveBillItem = (particularsKey) => {
    setBillItems((prev) => prev.filter((it) => it.particulars_key !== particularsKey));
  };

  const handleUpdateBillItemQty = (particularsKey, newQtyStr) => {
    const val = parseFloat(newQtyStr);
    if (newQtyStr === '') {
      setBillItems((prev) =>
        prev.map((it) => (it.particulars_key === particularsKey ? { ...it, qty: '', amount: 0 } : it))
      );
      return;
    }
    if (isNaN(val) || val < 0) return;
    const prod = fittingProducts.find((p) => p.particulars_key === particularsKey);
    const dbAvail = prod ? Number(prod.available_qty || 0) : 0;
    const originalQty = editingBillId
      ? originalBillItems
        .filter((it) => it.particulars_key === particularsKey)
        .reduce((sum, it) => sum + Number(it.qty || 0), 0)
      : 0;
    const maxAllowed = Number((dbAvail + originalQty).toFixed(2));
    if (val > maxAllowed) {
      setErrorMessage(`Quantity cannot exceed available stock (${maxAllowed}).`);
      return;
    }
    setErrorMessage('');
    setBillItems((prev) =>
      prev.map((it) =>
        it.particulars_key === particularsKey
          ? { ...it, qty: val, amount: Number((val * Number(it.unit_price || 0)).toFixed(2)) }
          : it
      )
    );
  };

  // Financial Calculations
  const billSummary = useMemo(() => {
    const subtotal = billItems.reduce((sum, it) => sum + Number(it.qty || 0) * Number(it.unit_price || 0), 0);
    const discountVal = Math.max(0, parseFloat(billDiscount) || 0);
    const taxable = Math.max(0, subtotal - discountVal);
    const taxPct = Math.max(0, parseFloat(taxPercent) || 0);
    const taxAmount = (taxable * taxPct) / 100;
    const grandTotal = taxable + taxAmount;
    return {
      subtotal: Number(subtotal.toFixed(2)),
      discountAmount: Number(discountVal.toFixed(2)),
      taxPercent: taxPct,
      taxAmount: Number(taxAmount.toFixed(2)),
      grandTotal: Number(grandTotal.toFixed(2))
    };
  }, [billItems, billDiscount, taxPercent]);

  const resetEntryForm = () => {
    setEditingBillId(null);
    setEditingBillingCode('');
    setOriginalBillItems([]);
    setSelectedVendor(null);
    setVendorSearch('');
    setBillDate(getTodayDateStr());
    setPaymentDate(getTodayDateStr());
    setDueDate('');
    setBillDiscount('0');
    setTaxPercent('18');
    setInitialAmountPaid('0');
    setPaymentRemarks('');
    setSelectedProduct(null);
    setProductSearch('');
    setProductQty('1');
    setBillItems([]);
    setErrorMessage('');
  };

  const handleCreateNewVendor = async (e) => {
    e.preventDefault();
    if (!newVendorForm.name.trim()) {
      setErrorMessage('Vendor name is required.');
      return;
    }
    try {
      setLoading(true);
      const res = await vendorService.createVendor(newVendorForm);
      if (res && res.success && res.data) {
        const list = await vendorService.getAllVendors();
        setVendors(list);
        setSelectedVendor(res.data);
        setVendorSearch(res.data.name);
        setShowAddVendorModal(false);
        setNewVendorForm({ name: '', phone: '', city: '' });
        showSuccess(`Vendor "${res.data.name}" saved and selected.`);
      } else {
        setErrorMessage(res?.message || 'Failed to save vendor.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save vendor.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmAndSaveBill = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMessage('');

    const finalVendorName = (selectedVendor?.name || vendorSearch || '').trim();
    if (!finalVendorName) {
      setErrorMessage('Please select or add a vendor.');
      return;
    }
    if (billItems.length === 0) {
      setErrorMessage('Please add at least one product to the bill.');
      return;
    }
    const invalidItem = billItems.find((it) => !it.qty || Number(it.qty) <= 0);
    if (invalidItem) {
      setErrorMessage(`Please enter a valid quantity for ${invalidItem.product_name}.`);
      return;
    }

    const paidNum = Math.max(0, parseFloat(initialAmountPaid) || 0);
    if (!editingBillId && paidNum > billSummary.grandTotal) {
      setErrorMessage(`Amount paid (₹${paidNum.toFixed(2)}) cannot exceed Grand Total (₹${billSummary.grandTotal.toFixed(2)}).`);
      return;
    }

    const payload = {
      vendor_id: selectedVendor?.id || null,
      vendor_name: finalVendorName,
      vendor_phone: selectedVendor?.phone || '',
      vendor_city: selectedVendor?.city || '',
      bill_date: billDate || getTodayDateStr(),
      payment_date: paymentDate || billDate || getTodayDateStr(),
      due_date: dueDate || '',
      discount_amount: billSummary.discountAmount,
      tax_percent: billSummary.taxPercent,
      amount_paid: paidNum,
      payment_remarks: paymentRemarks.trim(),
      items: billItems.map((it) => ({
        fitting_id: it.fitting_id,
        product_name: it.product_name,
        model_name: it.model_name,
        qty: Number(it.qty),
        unit_price: Number(it.unit_price),
        discount: Number(it.discount || 0)
      }))
    };

    try {
      setLoading(true);
      const res = editingBillId
        ? await billingService.updateBill(editingBillId, payload)
        : await billingService.createBill(payload);

      if (res && res.success && res.data) {
        await loadAllData();
        window.dispatchEvent(new Event('fittingStockUpdated'));
        showSuccess(
          editingBillId
            ? `Bill ${res.data.billing_id} updated successfully!`
            : `Bill ${res.data.billing_id} confirmed! Stock deducted & added to Payment Tracking.`
        );
        resetEntryForm();
        handleTabChange('view');
      } else {
        setErrorMessage(res?.message || 'Failed to save bill.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save bill.');
    } finally {
      setLoading(false);
    }
  };

  const handleEditBill = (bill) => {
    const normalizeKey = (name) => String(name || '').trim().toUpperCase().replace(/\s+/g, ' ');
    const normalizedItems = (bill.items || []).map((it) => ({
      fitting_id: it.fitting_id || null,
      particulars_key: it.particulars_key ? normalizeKey(it.particulars_key) : normalizeKey(it.product_name),
      product_name: it.product_name,
      model_name: it.model_name || '',
      qty: Number(it.qty),
      unit_price: Number(it.unit_price),
      discount: Number(it.discount || 0),
      amount: Number((Number(it.qty) * Number(it.unit_price)).toFixed(2))
    }));
    const matchedVendor = vendors.find(
      (v) =>
        (bill.vendor_id && String(v.id) === String(bill.vendor_id)) ||
        normalizeKey(v.name) === normalizeKey(bill.vendor_name)
    );

    setEditingBillId(bill.id);
    setEditingBillingCode(bill.billing_id);
    setOriginalBillItems(normalizedItems);
    setSelectedVendor(
      matchedVendor || {
        id: bill.vendor_id || null,
        name: bill.vendor_name || '',
        phone: bill.vendor_phone || '',
        city: bill.vendor_city || ''
      }
    );
    setVendorSearch(bill.vendor_name || '');
    setShowVendorDropdown(false);
    setBillDate(bill.bill_date || getTodayDateStr());
    setPaymentDate(bill.payment_date || getTodayDateStr());
    setDueDate(bill.due_date || '');
    setBillDiscount(String(bill.discount_amount ?? 0));
    setTaxPercent(String(bill.tax_percent ?? 18));
    setInitialAmountPaid(String(bill.amount_paid ?? 0));
    setPaymentRemarks(bill.payment_remarks || '');
    setSelectedProduct(null);
    setProductSearch('');
    setProductQty('1');
    setShowProductDropdown(false);
    setBillItems(normalizedItems);
    setErrorMessage('');
    handleTabChange('entry');
  };

  const handleOpenPaymentModal = (bill) => {
    setPaymentModalBill(bill);
    setPaymentForm({
      amount: '',
      payment_date: bill.payment_date || getTodayDateStr(),
      due_date: bill.due_date || '',
      payment_mode: 'CASH',
      remarks: bill.payment_remarks || ''
    });
    setErrorMessage('');
  };

  const handleSavePaymentUpdate = async (e) => {
    e.preventDefault();
    if (!paymentModalBill) return;

    const addAmount = paymentForm.amount === '' ? 0 : parseFloat(paymentForm.amount);
    if (isNaN(addAmount) || addAmount < 0) {
      setErrorMessage('Payment amount cannot be negative.');
      return;
    }
    const pending = Number(paymentModalBill.pending_payment || 0);
    if (addAmount > pending + 0.009) {
      setErrorMessage(`Overpayment prevented. Pending balance is ₹${pending.toFixed(2)}.`);
      return;
    }

    try {
      setLoading(true);
      const res = await billingService.recordPayment(paymentModalBill.id, {
        amount: addAmount,
        payment_date: paymentForm.payment_date,
        due_date: paymentForm.due_date,
        payment_mode: paymentForm.payment_mode,
        remarks: paymentForm.remarks
      });
      if (res && res.success && res.data) {
        await loadAllData();
        const remainingAfter = Number((Number(res.data.grand_total || 0) - Number(res.data.amount_paid || 0)).toFixed(2));
        if (res.data.payment_status === 'Paid' || remainingAfter <= 0.009) {
          setPaymentModalBill(null);
        } else {
          setPaymentModalBill(res.data);
        }
        setPaymentForm((prev) => ({ ...prev, amount: '' }));
        showSuccess(res.message || 'Payment tracking updated!');
      } else {
        setErrorMessage(res?.message || 'Failed to update payment.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update payment.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenInlinePayment = (bill) => {
    if (!bill) return;
    setInlinePaymentError('');
    setInlinePaymentSuccess('');
    setInlinePaymentBill(bill);
    setInlinePaymentForm({
      amount: '',
      payment_date: getTodayDateStr(),
      payment_mode: 'CASH',
      remarks: ''
    });
  };

  const handleSaveInlinePayment = async (e) => {
    e.preventDefault();
    if (!inlinePaymentBill || loading) return;
    setInlinePaymentError('');

    const grandTotal = Number(inlinePaymentBill.grand_total || 0);
    const alreadyPaid = Number(inlinePaymentBill.amount_paid || 0);
    const currentPending = Math.max(0, Number((grandTotal - alreadyPaid).toFixed(2)));

    const payAmount = parseFloat(inlinePaymentForm.amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      setInlinePaymentError('Please enter a valid payment amount greater than 0.');
      return;
    }
    if (payAmount > currentPending + 0.009) {
      setInlinePaymentError(`Payment amount cannot exceed Pending Balance (₹${currentPending.toFixed(2)}).`);
      return;
    }

    try {
      setLoading(true);
      const res = await billingService.recordPayment(inlinePaymentBill.id, {
        amount: Number(payAmount.toFixed(2)),
        payment_date: (inlinePaymentForm.payment_date || '').trim() || getTodayDateStr(),
        due_date: inlinePaymentBill.due_date || '',
        payment_mode: inlinePaymentForm.payment_mode || 'CASH',
        remarks: (inlinePaymentForm.remarks || '').trim()
      });
      if (res && res.success && res.data) {
        await loadAllData();
        setInlinePaymentBill(null);
        setInlinePaymentForm({
          amount: '',
          payment_date: getTodayDateStr(),
          payment_mode: 'CASH',
          remarks: ''
        });
        setInlinePaymentSuccess(res.message || `Payment saved for ${res.data.billing_id}!`);
        setTimeout(() => setInlinePaymentSuccess(''), 4000);
        showSuccess(res.message || `Payment saved for ${res.data.billing_id}!`);
      } else {
        setInlinePaymentError(res?.message || 'Failed to save payment.');
      }
    } catch (err) {
      setInlinePaymentError(err.message || 'Failed to save payment.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBill = async (bill) => {
    if (!bill || loading) return;
    if (!window.confirm(`Are you sure you want to delete bill ${bill.billing_id}? Any deducted stock will be restored.`)) {
      return;
    }
    try {
      setLoading(true);
      setErrorMessage('');
      const res = await billingService.deleteBill(bill.id);
      if (res && res.success) {
        if (String(editingBillId) === String(bill.id)) {
          resetEntryForm();
        }
        if (printingBill && String(printingBill.id) === String(bill.id)) {
          setPrintingBill(null);
        }
        await loadAllData();
        showSuccess(res.message || `Bill ${bill.billing_id} deleted and stock restored.`);
      } else {
        setErrorMessage(res?.message || 'Failed to delete bill.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete bill.');
    } finally {
      setLoading(false);
    }
  };

  // Filtered Bills for Billing View
  const filteredBills = useMemo(() => {
    const idQ = billingIdSearch.trim().toLowerCase();
    const prodQ = productNameSearch.trim().toLowerCase();

    return bills.filter((b) => {
      if (viewStatusFilter !== 'ALL' && (b.payment_status || 'Pending') !== viewStatusFilter) {
        return false;
      }
      if (idQ && !(b.billing_id || '').toLowerCase().includes(idQ)) {
        return false;
      }
      if (prodQ) {
        const matchesProd = (b.items || []).some(
          (it) =>
            (it.product_name || '').toLowerCase().includes(prodQ) ||
            (it.model_name || '').toLowerCase().includes(prodQ)
        );
        if (!matchesProd) return false;
      }
      return true;
    });
  }, [bills, billingIdSearch, productNameSearch, viewStatusFilter]);

  const totalPages = Math.ceil(filteredBills.length / itemsPerPage) || 1;
  const paginatedBills = filteredBills.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Filtered Bills for Payment Tracking (Pending & Partially Paid only; hide Fully Paid)
  const filteredPaymentTrackingBills = useMemo(() => {
    const activeBills = bills.filter((b) => {
      if (b.status === 'Cancelled') return false;
      const pending = Number((Number(b.grand_total || 0) - Number(b.amount_paid || 0)).toFixed(2));
      return b.payment_status !== 'Paid' && pending > 0.009;
    });
    const q = paymentTrackingSearch.trim().toLowerCase();
    if (!q) return activeBills;
    return activeBills.filter((b) => {
      if ((b.vendor_name || '').toLowerCase().includes(q)) return true;
      if ((b.billing_id || '').toLowerCase().includes(q)) return true;
      if ((b.model_product_names || '').toLowerCase().includes(q)) return true;
      if ((b.product_names || '').toLowerCase().includes(q)) return true;
      return (b.items || []).some(
        (it) =>
          (it.product_name || '').toLowerCase().includes(q) ||
          (it.model_name || '').toLowerCase().includes(q)
      );
    });
  }, [bills, paymentTrackingSearch]);

  // Vendor-Grouped Payment Tracking Rows (1 row per vendor, consolidated totals)
  const paymentTrackingVendors = useMemo(() => {
    const parseDateVal = (dStr) => {
      if (!dStr) return 0;
      const parts = String(dStr).split(/[-/]/);
      if (parts.length === 3) {
        if (parts[0].length === 4) return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getTime() || 0;
        return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0])).getTime() || 0;
      }
      return new Date(dStr).getTime() || 0;
    };

    const vendorMap = new Map();
    const seenBillIds = new Set();

    bills.forEach((b) => {
      if (!b || b.status === 'Cancelled') return;
      const billUniqueKey = b.id != null ? `id-${b.id}` : `code-${b.billing_id}`;
      if (seenBillIds.has(billUniqueKey)) return;
      seenBillIds.add(billUniqueKey);

      const matchedVendor = vendors.find(
        (v) => b.vendor_id != null && String(v.id) === String(b.vendor_id)
      );
      const resolvedName = (b.vendor_name || matchedVendor?.name || '').trim() || '—';
      const groupKey =
        b.vendor_id != null
          ? `vid-${b.vendor_id}`
          : `vname-${resolvedName.toLowerCase()}`;

      if (!vendorMap.has(groupKey)) {
        vendorMap.set(groupKey, {
          key: groupKey,
          vendor_id: b.vendor_id || matchedVendor?.id || null,
          vendor_name: resolvedName,
          vendor_phone: b.vendor_phone || matchedVendor?.phone || '',
          vendor_city: b.vendor_city || matchedVendor?.city || '',
          latestBillDate: b.bill_date || '—',
          latestBillDateTs: parseDateVal(b.bill_date),
          totalAmount: 0,
          amountPaid: 0,
          balanceAmount: 0,
          billCount: 0,
          pendingBillCount: 0,
          latestRemarks: '',
          billingIds: []
        });
      }

      const entry = vendorMap.get(groupKey);
      const grandTotal = Number(Number(b.grand_total || 0).toFixed(2));
      const paid = Number(Math.min(grandTotal, Math.max(0, Number(b.amount_paid || 0))).toFixed(2));
      const pending = Math.max(0, Number((grandTotal - paid).toFixed(2)));

      entry.totalAmount = Number((entry.totalAmount + grandTotal).toFixed(2));
      entry.amountPaid = Number((entry.amountPaid + paid).toFixed(2));
      entry.balanceAmount = Math.max(0, Number((entry.totalAmount - entry.amountPaid).toFixed(2)));
      entry.billCount += 1;
      if (pending > 0.009 && b.payment_status !== 'Paid') {
        entry.pendingBillCount += 1;
      }
      if (b.billing_id) entry.billingIds.push(b.billing_id);

      const bTs = parseDateVal(b.bill_date);
      if (bTs >= entry.latestBillDateTs && b.bill_date) {
        entry.latestBillDateTs = bTs;
        entry.latestBillDate = b.bill_date;
      }
      if ((b.payment_remarks || '').trim() && !entry.latestRemarks) {
        entry.latestRemarks = b.payment_remarks.trim();
      }
    });

    const activeVendors = Array.from(vendorMap.values())
      .filter((v) => v.balanceAmount > 0.009)
      .map((v) => ({
        ...v,
        paymentStatus:
          v.totalAmount > 0 && v.balanceAmount <= 0.009
            ? 'Paid'
            : v.amountPaid > 0 && v.balanceAmount > 0.009
              ? 'Partially Paid'
              : 'Pending'
      }))
      .sort((a, b) => b.latestBillDateTs - a.latestBillDateTs || a.vendor_name.localeCompare(b.vendor_name));

    const q = paymentTrackingSearch.trim().toLowerCase();
    if (!q) return activeVendors;
    return activeVendors.filter(
      (v) =>
        v.vendor_name.toLowerCase().includes(q) ||
        v.latestRemarks.toLowerCase().includes(q) ||
        v.billingIds.some((id) => id.toLowerCase().includes(q))
    );
  }, [bills, vendors, paymentTrackingSearch]);

  // Fully Paid Bills (retained in database & accessible via Eye -> Payment History)
  const completedPaymentBills = useMemo(() => {
    return bills.filter((b) => {
      if (b.status === 'Cancelled') return false;
      const pending = Number((Number(b.grand_total || 0) - Number(b.amount_paid || 0)).toFixed(2));
      return b.payment_status === 'Paid' || pending <= 0.009;
    });
  }, [bills]);

  // Vendor-Wise Purchase History & Payment Summary (Billing -> Payment Tracking)
  const vendorHistoryData = useMemo(() => {
    if (!selectedVendorHistory || (!selectedVendorHistory.vendor_name && !selectedVendorHistory.vendor_id)) {
      return null;
    }

    const targetId = selectedVendorHistory.vendor_id != null ? String(selectedVendorHistory.vendor_id) : null;
    const targetName = (selectedVendorHistory.vendor_name || '').trim().toLowerCase();

    // Match by vendor_id (preferred) or vendor_name, excluding Cancelled bills, and deduplicate by bill id / billing_id
    const uniqueBillsMap = new Map();
    bills.forEach((b) => {
      if (!b || b.status === 'Cancelled') return;
      const bIdMatch = targetId && b.vendor_id != null && String(b.vendor_id) === targetId;
      const bNameMatch = targetName && (b.vendor_name || '').trim().toLowerCase() === targetName;
      if (!bIdMatch && !bNameMatch) return;

      const uniqueKey = b.id != null ? `id-${b.id}` : `code-${b.billing_id}`;
      if (!uniqueBillsMap.has(uniqueKey)) {
        uniqueBillsMap.set(uniqueKey, b);
      }
    });

    const parseDateVal = (dStr) => {
      if (!dStr) return 0;
      const parts = String(dStr).split(/[-/]/);
      if (parts.length === 3) {
        if (parts[0].length === 4) return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getTime() || 0;
        return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0])).getTime() || 0;
      }
      return new Date(dStr).getTime() || 0;
    };

    const sortedBills = Array.from(uniqueBillsMap.values()).sort(
      (a, b) => parseDateVal(a.bill_date) - parseDateVal(b.bill_date) || Number(a.id || 0) - Number(b.id || 0)
    );

    const billRows = [];
    const paymentRows = [];
    const seenPaymentIds = new Set();
    let totalPurchaseAmount = 0;
    let totalAmountPaid = 0;

    sortedBills.forEach((bill) => {
      const grandTotal = Number(Number(bill.grand_total || 0).toFixed(2));
      const billPaid = Number(Math.min(grandTotal, Math.max(0, Number(bill.amount_paid || 0))).toFixed(2));
      const billPending = Math.max(0, Number((grandTotal - billPaid).toFixed(2)));
      const billStatus =
        grandTotal > 0 && billPending <= 0.009
          ? 'Paid'
          : billPaid > 0 && billPending > 0.009
            ? 'Partially Paid'
            : 'Pending';

      totalPurchaseAmount = Number((totalPurchaseAmount + grandTotal).toFixed(2));
      totalAmountPaid = Number((totalAmountPaid + billPaid).toFixed(2));

      billRows.push({
        key: `bill-${bill.id || bill.billing_id}`,
        bill,
        billDate: bill.bill_date || '—',
        billingId: bill.billing_id || '—',
        totalBillAmount: grandTotal,
        amountPaid: billPaid,
        pendingBalance: billPending,
        paymentStatus: billStatus,
        paymentRemarks: (bill.payment_remarks || '').trim() || '—'
      });

      const rawPayments = Array.isArray(bill.payments) ? bill.payments : [];
      const orderedPayments = [...rawPayments].sort(
        (a, b) => parseDateVal(a.payment_date) - parseDateVal(b.payment_date) || Number(a.id || 0) - Number(b.id || 0)
      );

      let runningPaid = 0;
      let addedPaymentsForBill = 0;
      orderedPayments.forEach((p, idx) => {
        const payKey = p.id != null ? `pay-id-${p.id}` : `pay-${bill.id}-${idx}-${p.payment_date}-${p.amount}`;
        if (seenPaymentIds.has(payKey)) return;
        seenPaymentIds.add(payKey);

        const amt = Number(Number(p.amount || 0).toFixed(2));
        if (amt <= 0) return;

        runningPaid = Number((runningPaid + amt).toFixed(2));
        const remainingAfter = Math.max(0, Number((grandTotal - runningPaid).toFixed(2)));
        paymentRows.push({
          key: payKey,
          paymentDate: p.payment_date || bill.payment_date || '—',
          billingId: bill.billing_id || '—',
          amountPaid: amt,
          remainingBalance: remainingAfter,
          paymentMode: p.payment_mode || 'CASH',
          remarks: (p.remarks || '').trim() || '—'
        });
        addedPaymentsForBill += 1;
      });

      // Fallback only if bill has amount_paid > 0 with no BillPayment transaction rows
      if (addedPaymentsForBill === 0 && billPaid > 0) {
        paymentRows.push({
          key: `pay-fallback-${bill.id || bill.billing_id}`,
          paymentDate: bill.payment_date || bill.bill_date || '—',
          billingId: bill.billing_id || '—',
          amountPaid: billPaid,
          remainingBalance: billPending,
          paymentMode: 'CASH',
          remarks: (bill.payment_remarks || '').trim() || '—'
        });
      }
    });

    const totalPendingBalance = Math.max(0, Number((totalPurchaseAmount - totalAmountPaid).toFixed(2)));
    const overallStatus =
      totalPurchaseAmount > 0 && totalPendingBalance <= 0.009
        ? 'Paid'
        : totalAmountPaid > 0 && totalPendingBalance > 0.009
          ? 'Partially Paid'
          : 'Pending';

    const matchedVendor = vendors.find(
      (v) =>
        (targetId && String(v.id) === targetId) ||
        (targetName && (v.name || '').trim().toLowerCase() === targetName)
    );

    return {
      vendorId: targetId || (sortedBills[0]?.vendor_id != null ? String(sortedBills[0].vendor_id) : null),
      vendorName: sortedBills[0]?.vendor_name || matchedVendor?.name || selectedVendorHistory.vendor_name,
      vendorPhone: sortedBills[0]?.vendor_phone || matchedVendor?.phone || selectedVendorHistory.vendor_phone || '',
      vendorCity: sortedBills[0]?.vendor_city || matchedVendor?.city || selectedVendorHistory.vendor_city || '',
      billCount: sortedBills.length,
      totalPurchaseAmount,
      totalAmountPaid,
      totalPendingBalance,
      overallStatus,
      billRows,
      paymentRows
    };
  }, [bills, vendors, selectedVendorHistory]);

  // Selected product live stock info
  const selectedProductStock = useMemo(() => {
    if (!selectedProduct) return { totalAllowed: 0, remainingToAdd: 0 };
    return getEffectiveAvailableStock(selectedProduct.particulars_key);
  }, [selectedProduct, fittingProducts, billItems, editingBillId]);

  return (
    <div>
      {/* Header Title Section */}
      <div className="page-title-header">
        <div className="page-title-icon">
          <Receipt size={22} />
        </div>
        <div>
          <div className="page-title-text" style={{ margin: 0, fontSize: '1.45rem' }}>
            BILLING
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: '#64748b', marginTop: '0.15rem' }}>
            <Home size={13} color="#94a3b8" />
            <span>•</span>
            <span>Sales</span>
            <span>•</span>
            <span style={{ fontWeight: 600, color: '#475569' }}>Billing</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs: Entry | Billing View | Payment Tracking */}
      <div className="karoda-tabs-wrap">
        <button
          type="button"
          className={`karoda-tab ${activeTab === 'entry' ? 'active' : ''}`}
          onClick={() => handleTabChange('entry')}
        >
          Entry
        </button>
        <button
          type="button"
          className={`karoda-tab ${activeTab === 'view' ? 'active' : ''}`}
          onClick={() => handleTabChange('view')}
        >
          Billing View
        </button>
        <button
          type="button"
          className={`karoda-tab ${activeTab === 'payment-tracking' ? 'active' : ''}`}
          onClick={() => handleTabChange('payment-tracking')}
        >
          Payment Tracking
        </button>
      </div>

      {/* Success & Error Alerts */}
      {successMessage && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0',
          borderRadius: '8px', padding: '0.85rem 1.25rem', marginBottom: '1.5rem'
        }}>
          <CheckCircle2 size={18} />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          backgroundColor: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca',
          borderRadius: '8px', padding: '0.85rem 1.25rem', marginBottom: '1.5rem'
        }}>
          <AlertCircle size={18} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: ENTRY PAGE (Simple Form-Based Layout)                          */}
      {/* ===================================================================== */}
      {activeTab === 'entry' && (
        <form onSubmit={handleConfirmAndSaveBill} style={{ maxWidth: '820px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
            {editingBillId && (
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                backgroundColor: '#eef2ff', color: '#4338ca', border: '1px solid #c7d2fe',
                borderRadius: '8px', padding: '0.75rem 1rem', fontSize: '0.9rem', fontWeight: 600
              }}>
                <span>Editing Bill: {editingBillingCode}</span>
                <button
                  type="button"
                  onClick={() => { resetEntryForm(); handleTabChange('view'); }}
                  className="btn-clear-link"
                  style={{ fontSize: '0.85rem' }}
                >
                  Cancel Edit
                </button>
              </div>
            )}

            {/* A. Vendor Selection */}
            <div className="table-card" style={{ padding: '1.25rem', overflow: 'visible' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#0f172a' }}>
                  A. Vendor Selection
                </h3>
                <button
                  type="button"
                  className="btn-clear-link"
                  onClick={() => setShowAddVendorModal(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.84rem', fontWeight: 600, color: '#4f46e5' }}
                >
                  <UserPlus size={15} /> Add New Vendor
                </button>
              </div>

              <div style={{ position: 'relative' }}>
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Search & Select Vendor *</legend>
                  <input
                    type="text"
                    className="outlined-input"
                    placeholder="Type vendor name to search..."
                    value={vendorSearch}
                    autoComplete="off"
                    onFocus={() => setShowVendorDropdown(true)}
                    onBlur={() => setTimeout(() => setShowVendorDropdown(false), 180)}
                    onChange={(e) => {
                      setVendorSearch(e.target.value);
                      setSelectedVendor(null);
                      setShowVendorDropdown(true);
                    }}
                  />
                </fieldset>

                {showVendorDropdown && (
                  <div style={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 40,
                    backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.12)', marginTop: '4px', maxHeight: '220px', overflowY: 'auto'
                  }}>
                    {filteredVendors.map((v) => (
                      <div
                        key={v.id || v.name}
                        onMouseDown={() => {
                          setSelectedVendor(v);
                          setVendorSearch(v.name);
                          setShowVendorDropdown(false);
                        }}
                        style={{ padding: '0.6rem 1rem', borderBottom: '1px solid #f1f5f9', cursor: 'pointer' }}
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f8fafc'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ffffff'; }}
                      >
                        <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a' }}>{v.name}</div>
                        {(v.phone || v.city) && (
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                            {v.phone ? `Phone: ${v.phone}` : ''} {v.city ? `• ${v.city}` : ''}
                          </div>
                        )}
                      </div>
                    ))}
                    <div
                      onMouseDown={() => {
                        setNewVendorForm((prev) => ({ ...prev, name: vendorSearch.trim().toUpperCase() }));
                        setShowAddVendorModal(true);
                        setShowVendorDropdown(false);
                      }}
                      style={{
                        padding: '0.65rem 1rem', cursor: 'pointer', backgroundColor: '#eef2ff',
                        color: '#4338ca', fontWeight: 600, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem'
                      }}
                    >
                      <Plus size={15} /> Add New Vendor {vendorSearch.trim() ? `"${vendorSearch.trim().toUpperCase()}"` : ''}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* B. Bill Details */}
            <div className="table-card" style={{ padding: '1.25rem' }}>
              <h3 style={{ margin: '0 0 0.9rem 0', fontSize: '0.98rem', fontWeight: 700, color: '#0f172a' }}>
                B. Bill Details
              </h3>
              <div className="form-grid-3">
                <fieldset
                  className="outlined-fieldset"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                  onClick={() => openDatePicker(billDatePickerRef)}
                >
                  <legend className="outlined-legend">Bill Date *</legend>
                  <input
                    type="text"
                    className="outlined-input"
                    value={billDate}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setBillDate(e.target.value)}
                    placeholder="DD-MM-YYYY"
                  />
                  <input
                    ref={billDatePickerRef}
                    type="date"
                    style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
                    onChange={(e) => { if (e.target.value) setBillDate(convertDateToDisplay(e.target.value)); }}
                  />
                  <Calendar size={18} color="#64748b" />
                </fieldset>

                <fieldset
                  className="outlined-fieldset"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                  onClick={() => openDatePicker(paymentDatePickerRef)}
                >
                  <legend className="outlined-legend">Payment Date</legend>
                  <input
                    type="text"
                    className="outlined-input"
                    value={paymentDate}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    placeholder="DD-MM-YYYY"
                  />
                  <input
                    ref={paymentDatePickerRef}
                    type="date"
                    style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
                    onChange={(e) => { if (e.target.value) setPaymentDate(convertDateToDisplay(e.target.value)); }}
                  />
                  <Calendar size={18} color="#64748b" />
                </fieldset>

                <fieldset
                  className="outlined-fieldset"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                  onClick={() => openDatePicker(dueDatePickerRef)}
                >
                  <legend className="outlined-legend">Due Date (Optional)</legend>
                  <input
                    type="text"
                    className="outlined-input"
                    value={dueDate}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setDueDate(e.target.value)}
                    placeholder="DD-MM-YYYY"
                  />
                  <input
                    ref={dueDatePickerRef}
                    type="date"
                    style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
                    onChange={(e) => { if (e.target.value) setDueDate(convertDateToDisplay(e.target.value)); }}
                  />
                  <Calendar size={18} color="#64748b" />
                </fieldset>
              </div>
            </div>

            {/* C. Separate Product Selection Section */}
            <div className="table-card" style={{ padding: '1.25rem', overflow: 'visible' }}>
              <h3 style={{ margin: '0 0 0.9rem 0', fontSize: '0.98rem', fontWeight: 700, color: '#0f172a' }}>
                C. Product Selection (Fitting Products)
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '0.85rem', alignItems: 'end' }}>
                {/* Product Search */}
                <div style={{ position: 'relative' }}>
                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Product Search (Model or Part Name)</legend>
                    <input
                      type="text"
                      className="outlined-input"
                      placeholder="Search by Model Name or Part Name..."
                      value={productSearch}
                      autoComplete="off"
                      onFocus={() => setShowProductDropdown(true)}
                      onBlur={() => setTimeout(() => setShowProductDropdown(false), 180)}
                      onChange={(e) => {
                        setProductSearch(e.target.value);
                        setSelectedProduct(null);
                        setShowProductDropdown(true);
                      }}
                    />
                  </fieldset>

                  {showProductDropdown && (
                    <div style={{
                      position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 40,
                      backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px',
                      boxShadow: '0 10px 25px rgba(0,0,0,0.12)', marginTop: '4px', maxHeight: '230px', overflowY: 'auto'
                    }}>
                      {filteredProducts.length > 0 ? (
                        filteredProducts.map((prod) => {
                          const { remainingToAdd } = getEffectiveAvailableStock(prod.particulars_key);
                          return (
                            <div
                              key={prod.particulars_key}
                              onMouseDown={() => handleSelectProduct(prod)}
                              style={{ padding: '0.6rem 1rem', borderBottom: '1px solid #f1f5f9', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f8fafc'; }}
                              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ffffff'; }}
                            >
                              <div>
                                <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a' }}>{prod.product_name}</div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                  {prod.models_label ? `Model: ${prod.models_label} • ` : ''}
                                  Sell Price: ₹{Number(prod.sell_price || 0).toFixed(2)}
                                </div>
                              </div>
                              <span
                                className="badge-note-pill"
                                style={{
                                  backgroundColor: remainingToAdd > 0 ? '#ecfdf5' : '#fef2f2',
                                  color: remainingToAdd > 0 ? '#047857' : '#b91c1c',
                                  fontSize: '0.74rem'
                                }}
                              >
                                Stock: {remainingToAdd}
                              </span>
                            </div>
                          );
                        })
                      ) : (
                        <div style={{ padding: '0.75rem 1rem', color: '#64748b', fontSize: '0.85rem' }}>
                          No matching Fitting products found. Add products in the Fitting Entry page first.
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Product Quantity */}
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Product Quantity (Qty)</legend>
                  <input
                    type="number"
                    min="1"
                    max={selectedProduct ? selectedProductStock.remainingToAdd : undefined}
                    step="any"
                    className="outlined-input"
                    value={productQty}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (selectedProduct && parseFloat(val) > selectedProductStock.remainingToAdd) {
                        setErrorMessage(`Quantity cannot exceed available stock (${selectedProductStock.remainingToAdd}).`);
                      } else {
                        setErrorMessage('');
                      }
                      setProductQty(val);
                    }}
                    placeholder="Qty"
                  />
                </fieldset>

                {/* Add to Bill Button */}
                <button
                  type="button"
                  onClick={handleAddProductToBill}
                  className="btn-save-pill"
                  style={{ height: '46px', padding: '0 1.25rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Plus size={16} /> Add to Bill
                </button>
              </div>

              {/* Selected Product Live Info */}
              {selectedProduct && (
                <div style={{
                  marginTop: '0.75rem', padding: '0.65rem 0.9rem', borderRadius: '8px',
                  backgroundColor: selectedProductStock.remainingToAdd > 0 ? '#f8fafc' : '#fef2f2',
                  border: '1px solid #e2e8f0', display: 'flex', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.85rem'
                }}>
                  <div>
                    <span style={{ color: '#64748b' }}>Selected:</span>{' '}
                    <strong>{selectedProduct.product_name}</strong>
                    {selectedProduct.model_name ? ` (${selectedProduct.model_name})` : ''}
                  </div>
                  <div>
                    <span style={{ color: '#64748b' }}>Available Stock:</span>{' '}
                    <strong style={{ color: selectedProductStock.remainingToAdd > 0 ? '#047857' : '#b91c1c' }}>
                      {selectedProductStock.remainingToAdd}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: '#64748b' }}>Selling Price:</span>{' '}
                    <strong style={{ color: '#4f46e5' }}>₹{Number(selectedProduct.sell_price || 0).toFixed(2)}</strong>
                  </div>
                </div>
              )}

              {/* Selected Products List */}
              {billItems.length > 0 && (
                <div style={{ marginTop: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                    Selected Products ({billItems.length})
                  </div>
                  {billItems.map((item) => (
                    <div
                      key={item.particulars_key}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem',
                        padding: '0.7rem 0.95rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px'
                      }}
                    >
                      <div style={{ flex: 1, minWidth: '180px' }}>
                        <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.9rem' }}>{item.product_name}</div>
                        <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                          {item.model_name ? `${item.model_name} • ` : ''}Unit Price: ₹{Number(item.unit_price).toFixed(2)}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Qty:</span>
                          <input
                            type="number"
                            min="1"
                            step="any"
                            value={item.qty}
                            onChange={(e) => handleUpdateBillItemQty(item.particulars_key, e.target.value)}
                            style={{ width: '68px', padding: '0.25rem 0.45rem', border: '1px solid #cbd5e1', borderRadius: '6px', textAlign: 'right', fontSize: '0.86rem' }}
                          />
                        </div>
                        <div style={{ minWidth: '95px', textAlign: 'right', fontWeight: 700, color: '#047857', fontSize: '0.92rem' }}>
                          ₹{(Number(item.qty || 0) * Number(item.unit_price || 0)).toFixed(2)}
                        </div>
                        <button
                          type="button"
                          className="btn-icon-circle"
                          title="Remove Product"
                          onClick={() => handleRemoveBillItem(item.particulars_key)}
                          style={{ color: '#ef4444' }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Totals, Discount, Tax & Initial Payment */}
            <div className="table-card" style={{ padding: '1.25rem' }}>
              <div className="form-grid-3" style={{ marginBottom: '1rem' }}>
                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Discount (₹)</legend>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className="outlined-input"
                    value={billDiscount}
                    onChange={(e) => setBillDiscount(e.target.value)}
                  />
                </fieldset>

                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Applicable Tax (GST %)</legend>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className="outlined-input"
                    value={taxPercent}
                    onChange={(e) => setTaxPercent(e.target.value)}
                  />
                </fieldset>

                {!editingBillId && (
                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Initial Amount Paid (₹)</legend>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      className="outlined-input"
                      value={initialAmountPaid}
                      onChange={(e) => setInitialAmountPaid(e.target.value)}
                    />
                  </fieldset>
                )}
              </div>

              <div style={{
                display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem',
                padding: '0.9rem 1.1rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0'
              }}>
                <div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Subtotal</div>
                  <div style={{ fontWeight: 700, fontSize: '1rem' }}>₹{billSummary.subtotal.toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Discount</div>
                  <div style={{ fontWeight: 700, fontSize: '1rem', color: '#b45309' }}>- ₹{billSummary.discountAmount.toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Tax ({billSummary.taxPercent}%)</div>
                  <div style={{ fontWeight: 700, fontSize: '1rem', color: '#475569' }}>₹{billSummary.taxAmount.toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: '#047857' }}>Grand Total</div>
                  <div style={{ fontWeight: 800, fontSize: '1.15rem', color: '#047857' }}>₹{billSummary.grandTotal.toFixed(2)}</div>
                </div>
              </div>
            </div>

            <div className="form-actions-row" style={{ justifyContent: 'center', marginTop: '0.25rem' }}>
              <button type="submit" className="btn-save-pill" style={{ minWidth: '180px' }} disabled={loading}>
                {loading ? 'Saving...' : editingBillId ? 'Update Bill' : 'Confirm & Save Bill'}
              </button>
              <button type="button" onClick={resetEntryForm} className="btn-clear-link">
                Reset
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: BILLING VIEW PAGE                                              */}
      {/* ===================================================================== */}
      {activeTab === 'view' && (
        <div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '190px' }}>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Search by Billing ID</legend>
                <input
                  type="text"
                  className="outlined-input"
                  placeholder="e.g. BILL-2026-001"
                  value={billingIdSearch}
                  onChange={(e) => { setBillingIdSearch(e.target.value); setCurrentPage(1); }}
                />
              </fieldset>
            </div>

            <div style={{ flex: 1, minWidth: '190px' }}>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Search by Product Name</legend>
                <input
                  type="text"
                  className="outlined-input"
                  placeholder="e.g. Crash Guard"
                  value={productNameSearch}
                  onChange={(e) => { setProductNameSearch(e.target.value); setCurrentPage(1); }}
                />
              </fieldset>
            </div>

            <div style={{ flex: 0.8, minWidth: '150px' }}>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Payment Status</legend>
                <select
                  className="outlined-select"
                  value={viewStatusFilter}
                  onChange={(e) => { setViewStatusFilter(e.target.value); setCurrentPage(1); }}
                >
                  <option value="ALL">All</option>
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                </select>
              </fieldset>
            </div>

            <div style={{ paddingTop: '0.25rem', display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
              <button
                type="button"
                className="btn-clear-link"
                onClick={() => {
                  setBillingIdSearch('');
                  setProductNameSearch('');
                  setViewStatusFilter('ALL');
                  setCurrentPage(1);
                }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <RotateCcw size={14} /> Reset
              </button>
              <button
                type="button"
                className="btn-save-pill"
                style={{ padding: '0.55rem 1.35rem', fontSize: '0.86rem' }}
                onClick={() => { resetEntryForm(); handleTabChange('entry'); }}
              >
                + New Bill
              </button>
            </div>
          </div>

          <div className="table-card">
            <div className="receipt-search-banner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ color: '#ffffff', fontWeight: 700, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Search size={17} /> Generated Bills
              </div>
              <span style={{ color: '#ffffff', fontSize: '0.84rem', fontWeight: 600 }}>
                {filteredBills.length} {filteredBills.length === 1 ? 'bill' : 'bills'}
              </span>
            </div>

            <div className="table-responsive">
              <table className="karoda-table">
                <thead>
                  <tr>
                    <th>BILLING ID</th>
                    <th>PRODUCT NAME</th>
                    <th style={{ textAlign: 'right' }}>QTY</th>
                    <th style={{ textAlign: 'right' }}>PRICE</th>
                    <th style={{ textAlign: 'right' }}>TAX</th>
                    <th style={{ textAlign: 'right' }}>DISCOUNT</th>
                    <th style={{ textAlign: 'center' }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedBills.length > 0 ? (
                    paginatedBills.map((bill) => (
                      <tr key={bill.id}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#4f46e5' }}>{bill.billing_id}</div>
                          <div style={{ fontSize: '0.73rem', color: '#64748b' }}>
                            {bill.vendor_name} • {bill.bill_date}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{bill.product_names || '—'}</div>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{bill.total_qty}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#047857' }}>
                          ₹{Number(bill.grand_total || 0).toFixed(2)}
                        </td>
                        <td style={{ textAlign: 'right', color: '#475569' }}>
                          ₹{Number(bill.tax_amount || 0).toFixed(2)}
                        </td>
                        <td style={{ textAlign: 'right', color: '#b45309' }}>
                          ₹{Number(bill.discount_amount || 0).toFixed(2)}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <button
                              type="button"
                              className="btn-icon-circle"
                              title="Edit Bill"
                              onClick={() => handleEditBill(bill)}
                              style={{ color: '#0891b2' }}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn-icon-circle"
                              title="Print Bill"
                              onClick={() => setPrintingBill(bill)}
                              style={{ color: '#6366f1' }}
                            >
                              <Printer size={16} />
                            </button>
                            <button
                              type="button"
                              className="btn-icon-circle"
                              title="Delete Bill"
                              disabled={loading}
                              onClick={() => handleDeleteBill(bill)}
                              style={{ color: '#ef4444' }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                        No bills found. Use the <strong>Entry</strong> tab to create a bill.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="table-pagination-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>Items per page:</span>
                <select
                  className="pagination-select"
                  value={itemsPerPage}
                  onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>
              <div>
                {filteredBills.length > 0
                  ? `${(currentPage - 1) * itemsPerPage + 1} - ${Math.min(currentPage * itemsPerPage, filteredBills.length)} of ${filteredBills.length}`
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

      {/* ===================================================================== */}
      {/* TAB 3: PAYMENT TRACKING PAGE                                          */}
      {/* ===================================================================== */}
      {activeTab === 'payment-tracking' && (
        <div className="table-card">
          <div className="receipt-search-banner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ color: '#ffffff', fontWeight: 700, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CreditCard size={17} /> Payment Tracking
            </div>
            <div className="receipt-search-box" style={{ flex: 1, minWidth: '240px', maxWidth: '420px' }}>
              <Search size={17} color="rgba(255,255,255,0.8)" />
              <input
                type="text"
                placeholder="Search by Vendor Name, Billing ID, Remarks..."
                value={paymentTrackingSearch}
                onChange={(e) => setPaymentTrackingSearch(e.target.value)}
              />
              {paymentTrackingSearch && (
                <button
                  type="button"
                  onClick={() => setPaymentTrackingSearch('')}
                  style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex' }}
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <span style={{ color: '#ffffff', fontSize: '0.84rem', fontWeight: 600 }}>
              {paymentTrackingVendors.length} {paymentTrackingVendors.length === 1 ? 'vendor' : 'vendors'} tracked
            </span>
          </div>

          <div className="table-responsive">
            <table className="karoda-table" style={{ tableLayout: 'fixed', minWidth: '960px' }}>
              <colgroup>
                <col style={{ width: '10%' }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: '11%' }} />
                <col style={{ width: '11%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '11%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '13%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th>BILL DATE</th>
                  <th>VENDOR NAME</th>
                  <th style={{ textAlign: 'right' }}>TOTAL AMOUNT</th>
                  <th style={{ textAlign: 'right' }}>AMOUNT PAID</th>
                  <th style={{ textAlign: 'right' }}>BALANCE AMOUNT</th>
                  <th>PAYMENT STATUS</th>
                  <th>PAYMENT REMARKS</th>
                  <th style={{ textAlign: 'center' }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {paymentTrackingVendors.length > 0 ? (
                  paymentTrackingVendors.map((vendorRow) => {
                      const isPaid = vendorRow.paymentStatus === 'Paid';
                      const isPartial = vendorRow.paymentStatus === 'Partially Paid';
                      const openVendorDetails = () => {
                        setInlinePaymentBill(null);
                        setInlinePaymentError('');
                        setInlinePaymentSuccess('');
                        setSelectedVendorHistory({
                          vendor_id: vendorRow.vendor_id,
                          vendor_name: vendorRow.vendor_name,
                          vendor_phone: vendorRow.vendor_phone,
                          vendor_city: vendorRow.vendor_city
                        });
                      };
                      return (
                        <tr key={vendorRow.key}>
                          <td style={{ whiteSpace: 'nowrap' }}>{vendorRow.latestBillDate || '—'}</td>
                          <td>
                            <button
                              type="button"
                              onClick={openVendorDetails}
                              title="View vendor overall purchase & payment details"
                              style={{
                                background: 'transparent',
                                border: 'none',
                                padding: 0,
                                fontWeight: 600,
                                color: '#4f46e5',
                                cursor: 'pointer',
                                textDecoration: 'underline',
                                textAlign: 'left',
                                fontSize: 'inherit'
                              }}
                            >
                              {vendorRow.vendor_name}
                            </button>
                            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                              {vendorRow.billCount} {vendorRow.billCount === 1 ? 'Bill' : 'Bills'}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>₹{vendorRow.totalAmount.toFixed(2)}</td>
                          <td style={{ textAlign: 'right', fontWeight: 600, color: '#047857', whiteSpace: 'nowrap' }}>
                            ₹{vendorRow.amountPaid.toFixed(2)}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: vendorRow.balanceAmount > 0 ? '#b91c1c' : '#047857', whiteSpace: 'nowrap' }}>
                            ₹{vendorRow.balanceAmount.toFixed(2)}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <span
                              className="badge-note-pill"
                              style={{
                                backgroundColor: isPaid ? '#ecfdf5' : isPartial ? '#eff6ff' : '#fef3c7',
                                color: isPaid ? '#047857' : isPartial ? '#1d4ed8' : '#b45309',
                                border: `1px solid ${isPaid ? '#a7f3d0' : isPartial ? '#bfdbfe' : '#fde68a'}`
                              }}
                            >
                              {vendorRow.paymentStatus}
                            </span>
                          </td>
                          <td style={{ fontSize: '0.84rem', color: '#475569', overflowWrap: 'break-word' }}>
                            {vendorRow.latestRemarks || '—'}
                          </td>
                          <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                              <button
                                type="button"
                                className="btn-icon-circle"
                                title="View Vendor Details"
                                onClick={openVendorDetails}
                                style={{ color: '#475569' }}
                              >
                                <Eye size={16} />
                              </button>
                              <button
                                type="button"
                                className="btn-save-pill"
                                style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem' }}
                                onClick={openVendorDetails}
                              >
                                Update
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                ) : (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                      {paymentTrackingSearch.trim()
                        ? 'No matching payment tracking records found.'
                        : 'No confirmed bills in Payment Tracking yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Footer Banner */}
      <div className="page-footer-banner">
        <div className="badge-gst-software">
          <ShoppingBag size={16} />
          <span>GST Billing Software</span>
        </div>
        <div className="footer-copyright-text">
          Copyright ©2026 All rights reserved
        </div>
      </div>

      {/* Add New Vendor Modal */}
      {showAddVendorModal && (
        <div className="modal-overlay" onClick={() => setShowAddVendorModal(false)}>
          <div
            className="printable-receipt-card"
            style={{ maxWidth: '460px', width: '100%', background: '#ffffff', borderRadius: '10px', padding: '1.25rem' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Add New Vendor</h3>
              <button type="button" className="btn-icon-circle" onClick={() => setShowAddVendorModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateNewVendor} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Vendor Name *</legend>
                <input
                  type="text"
                  required
                  className="outlined-input"
                  value={newVendorForm.name}
                  onChange={(e) => setNewVendorForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Enter vendor name"
                />
              </fieldset>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Phone Number</legend>
                <input
                  type="tel"
                  className="outlined-input"
                  value={newVendorForm.phone}
                  onChange={(e) => setNewVendorForm((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="10-digit phone"
                />
              </fieldset>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">City</legend>
                <input
                  type="text"
                  className="outlined-input"
                  value={newVendorForm.city}
                  onChange={(e) => setNewVendorForm((prev) => ({ ...prev, city: e.target.value }))}
                  placeholder="City"
                />
              </fieldset>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                <button type="button" className="btn-clear-link" onClick={() => setShowAddVendorModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-save-pill" disabled={loading}>
                  Save Vendor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Update & History Modal */}
      {paymentModalBill && (
        <div className="modal-overlay" onClick={() => setPaymentModalBill(null)}>
          <div
            className="printable-receipt-card"
            style={{ maxWidth: '620px', width: '100%', background: '#ffffff', borderRadius: '10px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#0f172a' }}>
                  Payment Tracking — {paymentModalBill.billing_id}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  Vendor: {paymentModalBill.vendor_name}
                </div>
              </div>
              <button type="button" className="btn-icon-circle" onClick={() => setPaymentModalBill(null)}>
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '1.25rem', maxHeight: '75vh', overflowY: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', marginBottom: '1rem', padding: '0.75rem', background: '#f8fafc', borderRadius: '8px' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Total Amount</div>
                  <div style={{ fontWeight: 700 }}>₹{Number(paymentModalBill.grand_total || 0).toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Amount Paid</div>
                  <div style={{ fontWeight: 700, color: '#047857' }}>₹{Number(paymentModalBill.amount_paid || 0).toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Pending Payment</div>
                  <div style={{ fontWeight: 700, color: '#b91c1c' }}>₹{Number(paymentModalBill.pending_payment || 0).toFixed(2)}</div>
                </div>
              </div>

              <form onSubmit={handleSavePaymentUpdate} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <div className="form-grid-2">
                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Receive Payment Amount (₹)</legend>
                    <input
                      type="number"
                      min="0"
                      max={Number(paymentModalBill.pending_payment || 0)}
                      step="any"
                      className="outlined-input"
                      value={paymentForm.amount}
                      onChange={(e) => setPaymentForm((prev) => ({ ...prev, amount: e.target.value }))}
                      placeholder={`Max ₹${Number(paymentModalBill.pending_payment || 0).toFixed(2)}`}
                    />
                  </fieldset>
                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Payment Mode</legend>
                    <select
                      className="outlined-select"
                      value={paymentForm.payment_mode}
                      onChange={(e) => setPaymentForm((prev) => ({ ...prev, payment_mode: e.target.value }))}
                    >
                      <option value="CASH">CASH</option>
                      <option value="UPI">UPI</option>
                      <option value="BANK TRANSFER">BANK TRANSFER</option>
                      <option value="CARD">CARD</option>
                    </select>
                  </fieldset>
                </div>

                <div className="form-grid-2">
                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Payment Date</legend>
                    <input
                      type="text"
                      className="outlined-input"
                      value={paymentForm.payment_date}
                      onChange={(e) => setPaymentForm((prev) => ({ ...prev, payment_date: e.target.value }))}
                      placeholder="DD-MM-YYYY"
                    />
                  </fieldset>
                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Due Date</legend>
                    <input
                      type="text"
                      className="outlined-input"
                      value={paymentForm.due_date}
                      onChange={(e) => setPaymentForm((prev) => ({ ...prev, due_date: e.target.value }))}
                      placeholder="DD-MM-YYYY"
                    />
                  </fieldset>
                </div>

                <fieldset className="outlined-fieldset">
                  <legend className="outlined-legend">Payment Remarks</legend>
                  <input
                    type="text"
                    className="outlined-input"
                    value={paymentForm.remarks}
                    onChange={(e) => setPaymentForm((prev) => ({ ...prev, remarks: e.target.value }))}
                    placeholder="Enter payment remarks..."
                  />
                </fieldset>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                  <button type="button" className="btn-clear-link" onClick={() => setPaymentModalBill(null)}>
                    Close
                  </button>
                  <button type="submit" className="btn-save-pill" disabled={loading}>
                    Save Payment Update
                  </button>
                </div>
              </form>

              {/* Payment History */}
              {(paymentModalBill.payments || []).length > 0 && (
                <div style={{ marginTop: '1.25rem', borderTop: '1px solid #e2e8f0', paddingTop: '0.9rem' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.5rem' }}>
                    PAYMENT HISTORY
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {paymentModalBill.payments.map((p) => (
                      <div
                        key={p.id}
                        style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', padding: '0.5rem 0.75rem', background: '#f8fafc', borderRadius: '6px' }}
                      >
                        <div>
                          <strong>₹{Number(p.amount).toFixed(2)}</strong> ({p.payment_mode}) — {p.payment_date}
                          {p.remarks ? ` • ${p.remarks}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Payment History Modal (View Action) */}
      {paymentHistoryBill && (
        <div className="modal-overlay" onClick={() => setPaymentHistoryBill(null)}>
          <div
            className="printable-receipt-card"
            style={{ maxWidth: '860px', width: '100%', background: '#ffffff', borderRadius: '10px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#0f172a' }}>
                  Payment History — {paymentHistoryBill.billing_id}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  Vendor: {paymentHistoryBill.vendor_name} • Bill Date: {paymentHistoryBill.bill_date}
                </div>
              </div>
              <button type="button" className="btn-icon-circle" onClick={() => setPaymentHistoryBill(null)}>
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '1.25rem', maxHeight: '75vh', overflowY: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginBottom: '1.1rem', padding: '0.85rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Billing ID</div>
                  <div style={{ fontWeight: 700, color: '#4f46e5' }}>{paymentHistoryBill.billing_id}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Vendor Name</div>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>{paymentHistoryBill.vendor_name}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Total Bill Amount</div>
                  <div style={{ fontWeight: 700 }}>₹{Number(paymentHistoryBill.grand_total || 0).toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Total Amount Paid</div>
                  <div style={{ fontWeight: 700, color: '#047857' }}>₹{Number(paymentHistoryBill.amount_paid || 0).toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Remaining Pending Balance</div>
                  <div style={{ fontWeight: 700, color: Number(paymentHistoryBill.pending_payment || 0) > 0 ? '#b91c1c' : '#047857' }}>
                    ₹{Number(paymentHistoryBill.pending_payment || 0).toFixed(2)}
                  </div>
                </div>
              </div>

              {(() => {
                const orderedPayments = [...(paymentHistoryBill.payments || [])].sort((a, b) => Number(a.id || 0) - Number(b.id || 0));
                const grandTotal = Number(paymentHistoryBill.grand_total || 0);
                let runningPaid = 0;

                if (orderedPayments.length === 0) {
                  return (
                    <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b', background: '#f8fafc', borderRadius: '8px' }}>
                      No payment transactions recorded yet. Remaining pending balance: ₹{grandTotal.toFixed(2)}
                    </div>
                  );
                }

                return (
                  <div className="table-responsive">
                    <table className="karoda-table">
                      <thead>
                        <tr>
                          <th>PAYMENT DATE</th>
                          <th>#</th>
                          <th>BILLING ID</th>
                          <th>VENDOR NAME</th>
                          <th style={{ textAlign: 'right' }}>TOTAL BILL</th>
                          <th style={{ textAlign: 'right' }}>PAYMENT AMOUNT</th>
                          <th>METHOD</th>
                          <th>REMARKS</th>
                          <th style={{ textAlign: 'right' }}>PENDING BALANCE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orderedPayments.map((p, idx) => {
                          const amt = Number(p.amount || 0);
                          runningPaid = Number((runningPaid + amt).toFixed(2));
                          const remainingAfter = Math.max(0, Number((grandTotal - runningPaid).toFixed(2)));
                          return (
                            <tr key={p.id || idx}>
                              <td style={{ whiteSpace: 'nowrap' }}>{p.payment_date || '—'}</td>
                              <td>{idx + 1}</td>
                              <td style={{ fontWeight: 600, color: '#4f46e5', whiteSpace: 'nowrap' }}>{paymentHistoryBill.billing_id}</td>
                              <td style={{ fontWeight: 600 }}>{paymentHistoryBill.vendor_name}</td>
                              <td style={{ textAlign: 'right' }}>₹{grandTotal.toFixed(2)}</td>
                              <td style={{ textAlign: 'right', fontWeight: 700, color: '#047857' }}>₹{amt.toFixed(2)}</td>
                              <td>{p.payment_mode || 'CASH'}</td>
                              <td style={{ color: '#475569' }}>{p.remarks || '—'}</td>
                              <td style={{ textAlign: 'right', fontWeight: 700, color: remainingAfter > 0 ? '#b91c1c' : '#047857' }}>
                                ₹{remainingAfter.toFixed(2)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              {/* Completed / Fully Paid Bills History */}
              {(() => {
                const completedTransactions = [];
                completedPaymentBills.forEach((b) => {
                  const txList = [...(b.payments || [])].sort((a, c) => Number(a.id || 0) - Number(c.id || 0));
                  if (txList.length === 0) {
                    completedTransactions.push({
                      key: `paid-bill-${b.id}`,
                      payment_date: b.payment_date || b.bill_date || '—',
                      billing_id: b.billing_id,
                      vendor_name: b.vendor_name,
                      grand_total: Number(b.grand_total || 0),
                      amount: Number(b.amount_paid || 0),
                      payment_mode: 'CASH',
                      remarks: b.payment_remarks || '—'
                    });
                  } else {
                    txList.forEach((p, idx) => {
                      completedTransactions.push({
                        key: `paid-tx-${b.id}-${p.id || idx}`,
                        payment_date: p.payment_date || b.payment_date || '—',
                        billing_id: b.billing_id,
                        vendor_name: b.vendor_name,
                        grand_total: Number(b.grand_total || 0),
                        amount: Number(p.amount || 0),
                        payment_mode: p.payment_mode || 'CASH',
                        remarks: p.remarks || b.payment_remarks || '—'
                      });
                    });
                  }
                });

                if (completedTransactions.length === 0) return null;

                return (
                  <div style={{ marginTop: '1.35rem' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a', marginBottom: '0.6rem' }}>
                      Completed / Fully Paid Payments ({completedPaymentBills.length} bill(s))
                    </div>
                    <div className="table-responsive">
                      <table className="karoda-table">
                        <thead>
                          <tr>
                            <th>PAYMENT DATE</th>
                            <th>BILLING ID</th>
                            <th>VENDOR NAME</th>
                            <th style={{ textAlign: 'right' }}>TOTAL BILL</th>
                            <th style={{ textAlign: 'right' }}>AMOUNT PAID</th>
                            <th>METHOD</th>
                            <th>REMARKS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {completedTransactions.map((tx) => (
                            <tr key={tx.key}>
                              <td style={{ whiteSpace: 'nowrap' }}>{tx.payment_date}</td>
                              <td style={{ fontWeight: 600, color: '#4f46e5', whiteSpace: 'nowrap' }}>{tx.billing_id}</td>
                              <td style={{ fontWeight: 600 }}>{tx.vendor_name}</td>
                              <td style={{ textAlign: 'right' }}>₹{tx.grand_total.toFixed(2)}</td>
                              <td style={{ textAlign: 'right', fontWeight: 700, color: '#047857' }}>₹{tx.amount.toFixed(2)}</td>
                              <td>{tx.payment_mode}</td>
                              <td style={{ color: '#475569' }}>{tx.remarks}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button type="button" className="btn-clear-link" onClick={() => setPaymentHistoryBill(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Vendor-Wise Purchase History & Payment Details Modal */}
      {vendorHistoryData && (
        <div
          className={`modal-overlay ${printingBill ? 'no-print' : ''}`}
          onClick={() => {
            setInlinePaymentBill(null);
            setInlinePaymentError('');
            setInlinePaymentSuccess('');
            setSelectedVendorHistory(null);
          }}
        >
          <div
            className="printable-receipt-card"
            style={{ maxWidth: '1080px', width: '96%', background: '#ffffff', borderRadius: '10px' }}
            onClick={(e) => e.stopPropagation()}
          >
            {!printingBill && (
              <style>{`
                .vendor-print-header {
                  display: none;
                }
                @media print {
                  @page {
                    size: A4 portrait;
                    margin: 10mm;
                  }
                  body * {
                    visibility: hidden;
                  }
                  .vendor-report-a4-sheet, .vendor-report-a4-sheet * {
                    visibility: visible;
                  }
                  .vendor-report-a4-sheet .no-print, .vendor-report-a4-sheet .no-print * {
                    display: none !important;
                    visibility: hidden !important;
                  }
                  .vendor-report-a4-sheet {
                    position: absolute;
                    left: 0;
                    top: 0;
                    width: 100% !important;
                    max-width: 100% !important;
                    max-height: none !important;
                    overflow: visible !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    background: #ffffff !important;
                    color: #0f172a !important;
                    font-family: Arial, Helvetica, sans-serif !important;
                    font-size: 12px !important;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                  }
                  .vendor-print-header {
                    display: flex !important;
                    justify-content: space-between;
                    align-items: flex-start;
                    border-bottom: 2px solid #0f172a;
                    padding-bottom: 8px;
                    margin-bottom: 12px;
                  }
                  .vendor-report-a4-sheet .table-responsive {
                    overflow: visible !important;
                  }
                  .vendor-report-a4-sheet table {
                    width: 100% !important;
                    border-collapse: collapse !important;
                    font-size: 11.5px !important;
                  }
                  .vendor-report-a4-sheet th,
                  .vendor-report-a4-sheet td {
                    border: 1px solid #94a3b8 !important;
                    padding: 5px 6px !important;
                  }
                  .vendor-report-a4-sheet thead {
                    display: table-header-group;
                  }
                  .vendor-report-a4-sheet tr {
                    break-inside: avoid;
                    page-break-inside: avoid;
                  }
                  .vendor-report-a4-sheet .vendor-summary-grid {
                    grid-template-columns: repeat(5, 1fr) !important;
                    break-inside: avoid;
                    page-break-inside: avoid;
                  }
                }
              `}</style>
            )}

            <div
              className="no-print"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.95rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.08rem', color: '#0f172a' }}>
                  Vendor-Wise Overall Purchase &amp; Payment Details — {vendorHistoryData.vendorName}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.15rem' }}>
                  {vendorHistoryData.vendorPhone ? `Ph: ${vendorHistoryData.vendorPhone}` : 'No phone recorded'}
                  {vendorHistoryData.vendorCity ? ` • ${vendorHistoryData.vendorCity}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <button
                  type="button"
                  className="btn-save-pill"
                  onClick={() => {
                    setPrintingBill(null);
                    window.print();
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.42rem 1.05rem', fontSize: '0.84rem' }}
                >
                  <Printer size={15} /> Print Report
                </button>
                <button
                  type="button"
                  className="btn-icon-circle"
                  onClick={() => {
                    setInlinePaymentBill(null);
                    setInlinePaymentError('');
                    setInlinePaymentSuccess('');
                    setSelectedVendorHistory(null);
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="vendor-report-a4-sheet" style={{ padding: '1.25rem', maxHeight: '78vh', overflowY: 'auto' }}>
              {/* Print-Only A4 Report Header */}
              <div className="vendor-print-header">
                <div>
                  <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '18px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    ROYAL ENTERPRISES
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#334155', marginTop: '2px' }}>
                    Vendor-Wise Overall Purchase &amp; Payment Report
                  </div>
                </div>
                <div style={{ textAlign: 'right', fontSize: '11.5px', lineHeight: 1.45 }}>
                  <div style={{ fontWeight: 700, fontSize: '13px' }}>{vendorHistoryData.vendorName}</div>
                  {vendorHistoryData.vendorPhone && <div>Ph: {vendorHistoryData.vendorPhone}</div>}
                  {vendorHistoryData.vendorCity && <div>City: {vendorHistoryData.vendorCity}</div>}
                  <div>Report Date: {getTodayDateStr()}</div>
                </div>
              </div>

              {/* Vendor-Wise Overall Summary */}
              <div
                className="vendor-summary-grid"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
                  gap: '0.75rem',
                  marginBottom: '1.15rem',
                  padding: '0.9rem 1rem',
                  background: '#f8fafc',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Total Purchase Amount</div>
                  <div style={{ fontWeight: 700, fontSize: '1.02rem', color: '#0f172a' }}>
                    ₹{vendorHistoryData.totalPurchaseAmount.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Total Amount Paid</div>
                  <div style={{ fontWeight: 700, fontSize: '1.02rem', color: '#047857' }}>
                    ₹{vendorHistoryData.totalAmountPaid.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Total Pending Balance</div>
                  <div style={{ fontWeight: 700, fontSize: '1.02rem', color: vendorHistoryData.totalPendingBalance > 0 ? '#b91c1c' : '#047857' }}>
                    ₹{vendorHistoryData.totalPendingBalance.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Total Number of Bills</div>
                  <div style={{ fontWeight: 700, fontSize: '1.02rem', color: '#0f172a' }}>
                    {vendorHistoryData.billCount}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b', marginBottom: '0.2rem' }}>Overall Payment Status</div>
                  <span
                    className="badge-note-pill"
                    style={{
                      backgroundColor:
                        vendorHistoryData.overallStatus === 'Paid'
                          ? '#ecfdf5'
                          : vendorHistoryData.overallStatus === 'Partially Paid'
                            ? '#eff6ff'
                            : '#fef3c7',
                      color:
                        vendorHistoryData.overallStatus === 'Paid'
                          ? '#047857'
                          : vendorHistoryData.overallStatus === 'Partially Paid'
                            ? '#1d4ed8'
                            : '#b45309',
                      border: `1px solid ${vendorHistoryData.overallStatus === 'Paid'
                        ? '#a7f3d0'
                        : vendorHistoryData.overallStatus === 'Partially Paid'
                          ? '#bfdbfe'
                          : '#fde68a'
                        }`
                    }}
                  >
                    {vendorHistoryData.overallStatus}
                  </span>
                </div>
              </div>

              {/* Inline Payment Success Alert */}
              {inlinePaymentSuccess && (
                <div
                  className="no-print"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.65rem 0.9rem',
                    marginBottom: '1rem',
                    background: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    borderRadius: '8px',
                    color: '#047857',
                    fontSize: '0.86rem',
                    fontWeight: 600
                  }}
                >
                  <CheckCircle2 size={16} />
                  <span>{inlinePaymentSuccess}</span>
                </div>
              )}

              {/* Inline Payment Update Form (Inside Same Vendor Details Popup) */}
              {inlinePaymentBill && (() => {
                const billTotal = Number(inlinePaymentBill.grand_total || 0);
                const prevPaid = Number(inlinePaymentBill.amount_paid || 0);
                const currentPending = Math.max(0, Number((billTotal - prevPaid).toFixed(2)));
                const enteredPay = Math.max(0, parseFloat(inlinePaymentForm.amount) || 0);
                const projectedRemaining = Math.max(0, Number((currentPending - enteredPay).toFixed(2)));

                return (
                  <div
                    className="no-print"
                    style={{
                      marginBottom: '1.25rem',
                      padding: '1rem 1.15rem',
                      background: '#f8fafc',
                      border: '1.5px solid #6366f1',
                      borderRadius: '8px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.94rem', color: '#0f172a' }}>
                          Update Payment — {inlinePaymentBill.billing_id}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          Bill Date: {inlinePaymentBill.bill_date || '—'}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-icon-circle"
                        onClick={() => {
                          setInlinePaymentBill(null);
                          setInlinePaymentError('');
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                        gap: '0.65rem',
                        padding: '0.65rem 0.85rem',
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        marginBottom: '0.85rem',
                        fontSize: '0.84rem'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Total Bill Amount</div>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>₹{billTotal.toFixed(2)}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Previously Paid</div>
                        <div style={{ fontWeight: 700, color: '#047857' }}>₹{prevPaid.toFixed(2)}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Current Pending</div>
                        <div style={{ fontWeight: 700, color: '#b91c1c' }}>₹{currentPending.toFixed(2)}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Remaining After Payment</div>
                        <div style={{ fontWeight: 700, color: projectedRemaining > 0 ? '#b45309' : '#047857' }}>
                          ₹{projectedRemaining.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    {inlinePaymentError && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          padding: '0.55rem 0.75rem',
                          marginBottom: '0.75rem',
                          background: '#fef2f2',
                          border: '1px solid #fecaca',
                          borderRadius: '6px',
                          color: '#b91c1c',
                          fontSize: '0.82rem'
                        }}
                      >
                        <AlertCircle size={15} />
                        <span>{inlinePaymentError}</span>
                      </div>
                    )}

                    <form onSubmit={handleSaveInlinePayment}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.75rem', marginBottom: '0.8rem' }}>
                        <fieldset className="outlined-fieldset">
                          <legend className="outlined-legend">New Payment Amount (₹) *</legend>
                          <input
                            type="number"
                            min="0.01"
                            max={currentPending}
                            step="any"
                            required
                            className="outlined-input"
                            value={inlinePaymentForm.amount}
                            onChange={(e) => setInlinePaymentForm((prev) => ({ ...prev, amount: e.target.value }))}
                            placeholder={`Max ₹${currentPending.toFixed(2)}`}
                          />
                        </fieldset>

                        <fieldset className="outlined-fieldset">
                          <legend className="outlined-legend">Payment Date</legend>
                          <input
                            type="text"
                            className="outlined-input"
                            value={inlinePaymentForm.payment_date}
                            onChange={(e) => setInlinePaymentForm((prev) => ({ ...prev, payment_date: e.target.value }))}
                            placeholder="DD-MM-YYYY"
                          />
                        </fieldset>

                        <fieldset className="outlined-fieldset">
                          <legend className="outlined-legend">Payment Mode</legend>
                          <select
                            className="outlined-select"
                            value={inlinePaymentForm.payment_mode}
                            onChange={(e) => setInlinePaymentForm((prev) => ({ ...prev, payment_mode: e.target.value }))}
                          >
                            <option value="CASH">CASH</option>
                            <option value="UPI">UPI</option>
                            <option value="BANK TRANSFER">BANK TRANSFER</option>
                            <option value="CARD">CARD</option>
                          </select>
                        </fieldset>

                        <fieldset className="outlined-fieldset">
                          <legend className="outlined-legend">Payment Remarks</legend>
                          <input
                            type="text"
                            className="outlined-input"
                            value={inlinePaymentForm.remarks}
                            onChange={(e) => setInlinePaymentForm((prev) => ({ ...prev, remarks: e.target.value }))}
                            placeholder="Optional remarks..."
                          />
                        </fieldset>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                        <button
                          type="button"
                          className="btn-clear-link"
                          onClick={() => {
                            setInlinePaymentBill(null);
                            setInlinePaymentError('');
                          }}
                        >
                          Cancel
                        </button>
                        <button type="submit" className="btn-save-pill" disabled={loading} style={{ padding: '0.45rem 1.25rem', fontSize: '0.84rem' }}>
                          {loading ? 'Saving...' : 'Save Payment'}
                        </button>
                      </div>
                    </form>
                  </div>
                );
              })()}

              {/* Complete Purchase History (Bill-Level, Clickable Billing ID, Inline Update) */}
              <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a', marginBottom: '0.6rem' }}>
                Complete Purchase History ({vendorHistoryData.billCount} {vendorHistoryData.billCount === 1 ? 'Bill' : 'Bills'})
              </div>
              <div className="table-responsive" style={{ marginBottom: '1.35rem' }}>
                <table className="karoda-table" style={{ tableLayout: 'fixed', minWidth: '820px' }}>
                  <colgroup>
                    <col style={{ width: '12%' }} />
                    <col style={{ width: '16%' }} />
                    <col style={{ width: '14%' }} />
                    <col style={{ width: '13%' }} />
                    <col style={{ width: '14%' }} />
                    <col style={{ width: '14%' }} />
                    <col style={{ width: '17%' }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>Bill Date</th>
                      <th>Billing ID</th>
                      <th style={{ textAlign: 'right' }}>Total Bill Amount</th>
                      <th style={{ textAlign: 'right' }}>Amount Paid</th>
                      <th style={{ textAlign: 'right' }}>Pending Balance</th>
                      <th>Payment Status</th>
                      <th className="no-print" style={{ textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vendorHistoryData.billRows.length > 0 ? (
                      vendorHistoryData.billRows.map((row) => {
                        const isFullyPaid = row.paymentStatus === 'Paid' || row.pendingBalance <= 0.009;
                        const isSelectedForEdit = inlinePaymentBill && String(inlinePaymentBill.id) === String(row.bill?.id);
                        return (
                          <tr key={row.key} style={isSelectedForEdit ? { backgroundColor: '#eef2ff' } : undefined}>
                            <td style={{ whiteSpace: 'nowrap' }}>{row.billDate}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              <button
                                type="button"
                                onClick={() => setPrintingBill(row.bill)}
                                title="Open original bill print page"
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  padding: 0,
                                  fontWeight: 700,
                                  color: '#4f46e5',
                                  cursor: 'pointer',
                                  textDecoration: 'underline',
                                  fontSize: 'inherit'
                                }}
                              >
                                {row.billingId}
                              </button>
                            </td>
                            <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>₹{row.totalBillAmount.toFixed(2)}</td>
                            <td style={{ textAlign: 'right', fontWeight: 600, color: '#047857', whiteSpace: 'nowrap' }}>₹{row.amountPaid.toFixed(2)}</td>
                            <td style={{ textAlign: 'right', fontWeight: 700, color: row.pendingBalance > 0 ? '#b91c1c' : '#047857', whiteSpace: 'nowrap' }}>
                              ₹{row.pendingBalance.toFixed(2)}
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              <span
                                className="badge-note-pill"
                                style={{
                                  backgroundColor:
                                    row.paymentStatus === 'Paid'
                                      ? '#ecfdf5'
                                      : row.paymentStatus === 'Partially Paid'
                                        ? '#eff6ff'
                                        : '#fef3c7',
                                  color:
                                    row.paymentStatus === 'Paid'
                                      ? '#047857'
                                      : row.paymentStatus === 'Partially Paid'
                                        ? '#1d4ed8'
                                        : '#b45309',
                                  border: `1px solid ${row.paymentStatus === 'Paid'
                                    ? '#a7f3d0'
                                    : row.paymentStatus === 'Partially Paid'
                                      ? '#bfdbfe'
                                      : '#fde68a'
                                    }`
                                }}
                              >
                                {row.paymentStatus}
                              </span>
                            </td>
                            <td className="no-print" style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                <button
                                  type="button"
                                  className="btn-icon-circle"
                                  title="Print Original Bill"
                                  onClick={() => setPrintingBill(row.bill)}
                                  style={{ color: '#6366f1' }}
                                >
                                  <Printer size={15} />
                                </button>
                                {!isFullyPaid ? (
                                  <button
                                    type="button"
                                    className="btn-save-pill"
                                    style={{ padding: '0.3rem 0.65rem', fontSize: '0.76rem' }}
                                    onClick={() => handleOpenInlinePayment(row.bill)}
                                  >
                                    Update
                                  </button>
                                ) : (
                                  <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#047857' }}>Paid</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>
                          No purchase bills found for this vendor.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Payment Details (All Transactions Across Bills, Partial Payments Separately) */}
              <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a', marginBottom: '0.6rem' }}>
                Payment History ({vendorHistoryData.paymentRows.length} {vendorHistoryData.paymentRows.length === 1 ? 'Transaction' : 'Transactions'})
              </div>
              {vendorHistoryData.paymentRows.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b', background: '#f8fafc', borderRadius: '8px' }}>
                  No payment transactions recorded yet. Pending balance: ₹{vendorHistoryData.totalPendingBalance.toFixed(2)}
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="karoda-table" style={{ tableLayout: 'fixed', minWidth: '720px' }}>
                    <colgroup>
                      <col style={{ width: '13%' }} />
                      <col style={{ width: '17%' }} />
                      <col style={{ width: '15%' }} />
                      <col style={{ width: '11%' }} />
                      <col style={{ width: '16%' }} />
                      <col style={{ width: '28%' }} />
                    </colgroup>
                    <thead>
                      <tr>
                        <th>Payment Date</th>
                        <th>Billing ID</th>
                        <th style={{ textAlign: 'right' }}>Payment Amount</th>
                        <th>Method</th>
                        <th style={{ textAlign: 'right' }}>Remaining Balance</th>
                        <th>Payment Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vendorHistoryData.paymentRows.map((p) => (
                        <tr key={p.key}>
                          <td style={{ whiteSpace: 'nowrap' }}>{p.paymentDate}</td>
                          <td style={{ fontWeight: 600, color: '#4f46e5', whiteSpace: 'nowrap' }}>{p.billingId}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: '#047857', whiteSpace: 'nowrap' }}>₹{p.amountPaid.toFixed(2)}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>{p.paymentMode}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: p.remainingBalance > 0 ? '#b91c1c' : '#047857', whiteSpace: 'nowrap' }}>
                            ₹{p.remainingBalance.toFixed(2)}
                          </td>
                          <td style={{ fontSize: '0.84rem', color: '#475569', overflowWrap: 'break-word' }}>{p.remarks}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.1rem' }}>
                <button
                  type="button"
                  className="btn-clear-link"
                  onClick={() => {
                    setInlinePaymentBill(null);
                    setInlinePaymentError('');
                    setInlinePaymentSuccess('');
                    setSelectedVendorHistory(null);
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A4 Billing Print Modal (rendered above all other modals) */}
      {printingBill && (
        <div className="modal-overlay" style={{ zIndex: 10050 }} onClick={() => setPrintingBill(null)}>
          <div
            className="printable-receipt-card"
            style={{ maxWidth: '860px', width: '100%', background: '#f8fafc', borderRadius: '10px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="no-print"
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0.75rem 1.25rem', borderBottom: '1px solid #e2e8f0', background: '#fff',
                borderTopLeftRadius: '10px', borderTopRightRadius: '10px'
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>
                Billing Invoice Preview (A4) — {printingBill.billing_id}
              </div>
              <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn-save-pill"
                  onClick={() => window.print()}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 1.1rem', fontSize: '0.85rem' }}
                >
                  <Printer size={15} /> Print
                </button>
                <button type="button" className="btn-icon-circle" onClick={() => setPrintingBill(null)}>
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="modal-print-body fitting-print-preview-scroll">
              <BillingPrintLayout bill={printingBill} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Billing;
