import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Wrench,
  Home,
  Calendar,
  Search,
  Pencil,
  Trash2,
  Printer,
  Receipt,
  X,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ShoppingBag
} from 'lucide-react';
import { fittingService } from '../services/fittingService';
import { customerService } from '../services/customerService';
import { productService } from '../services/productService';
import { supplierService } from '../services/supplierService';
import { FITTING_SUGGESTIONS, BIKE_MODEL_SUGGESTIONS } from '../constants/fittingConstants';
import { CustomerSearchSelect } from '../components/CustomerSearchSelect';
import { FittingBillPrint } from '../components/VoucherPrintLayout';
import { FittingStockPrintLayout } from '../components/FittingStockPrintLayout';
import { getTodayDateStr, convertDateToDisplay } from '../utils/dateUtils';

const getStoredVendors = () => {
  try {
    const v = localStorage.getItem('royalbikes_vendors');
    if (v) return JSON.parse(v).map((item) => item.name || item).filter(Boolean);
  } catch (e) {}
  return [
    'ROYAL ENFIELD DISTRIBUTORS',
    'HARDEEP HONDA',
    'HERO MOTOCORP DEALERS',
    'SRI MOTORS',
    'MADRAS MOTORS',
    'RNS MOTORS'
  ];
};

const computeSellingAmount = (qty, sellPrice, discount) => {
  const q = parseFloat(qty) || 0;
  const s = parseFloat(sellPrice) || 0;
  const d = parseFloat(discount) || 0;
  return Math.max(0, q * s - d).toFixed(2);
};

const computeFittingPriceTotals = (row) => {
  if (!row) return { totalBuyPrice: 0, totalSellPrice: 0 };
  if (Array.isArray(row.items) && row.items.length > 1) {
    const totalBuy = row.items.reduce(
      (sum, it) => sum + (Number(it.qty || 0) * Number(it.buy_price || 0)),
      0
    );
    const totalSell = row.items.reduce(
      (sum, it) => sum + (Number(it.qty || 0) * Number(it.sell_price || 0)),
      0
    );
    return {
      totalBuyPrice: Number(totalBuy.toFixed(2)),
      totalSellPrice: Number(totalSell.toFixed(2))
    };
  }
  const qty = Number(row.purchased_qty ?? row.quantity ?? row.total_qty ?? row.items?.[0]?.qty ?? 0);
  const unitBuy = Number(row.buy_price ?? row.items?.[0]?.buy_price ?? 0);
  const unitSell = Number(row.sell_price ?? row.items?.[0]?.sell_price ?? 0);
  const totalBuy =
    row.total_buy_price !== undefined && row.total_buy_price !== null && Number(row.total_buy_price) > 0
      ? Number(row.total_buy_price)
      : row.purchase_amount !== undefined && row.purchase_amount !== null && Number(row.purchase_amount) > 0
      ? Number(row.purchase_amount)
      : qty * unitBuy;
  const totalSell =
    row.total_sell_price !== undefined && row.total_sell_price !== null && Number(row.total_sell_price) > 0
      ? Number(row.total_sell_price)
      : qty * unitSell;
  return {
    totalBuyPrice: Number(totalBuy.toFixed(2)),
    totalSellPrice: Number(totalSell.toFixed(2))
  };
};

const parseDateValue = (dateStr) => {
  if (!dateStr) return null;
  const parts = String(dateStr).trim().split(/[-/]/);
  if (parts.length !== 3) return null;
  let day, month, year;
  if (parts[0].length === 4) {
    [year, month, day] = parts.map(Number);
  } else {
    [day, month, year] = parts.map(Number);
  }
  if (!day || !month || !year) return null;
  return new Date(year, month - 1, day);
};

const createInitialEntryForm = () => ({
  fitting_date: getTodayDateStr(),
  supplier_id: null,
  supplier_name: '',
  phone_number: '',
  model: '',
  particulars: '',
  quantity: '1',
  discount: '0',
  amount: '0.00',
  buy_price: '',
  sell_price: '',
  notes: ''
});

export const Fitting = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const resolveTabFromPath = (pathname) => {
    if (pathname.endsWith('/view')) return 'view';
    return 'entry';
  };

  const [activeTab, setActiveTab] = useState(() => resolveTabFromPath(location.pathname));

  useEffect(() => {
    setActiveTab(resolveTabFromPath(location.pathname));
  }, [location.pathname]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    navigate(`/fitting/${tab}`);
  };

  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [fittings, setFittings] = useState([]);
  const [fittingStocks, setFittingStocks] = useState([]);
  const [stockSearchQuery, setStockSearchQuery] = useState('');
  const [printingStock, setPrintingStock] = useState(false);
  const [minStockDrafts, setMinStockDrafts] = useState({});
  const [productList, setProductList] = useState([]);
  const [customerList, setCustomerList] = useState(() => customerService.getStoredCustomers());
  const [supplierList, setSupplierList] = useState([]);

  // Entry form state (simple RTN-Payment style)
  const [editingFittingId, setEditingFittingId] = useState(null);
  const [editingFittingNo, setEditingFittingNo] = useState('');
  const [formData, setFormData] = useState(createInitialEntryForm);
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const [showProductDropdown, setShowProductDropdown] = useState(false);

  const fittingDatePickerRef = useRef(null);
  const fromDatePickerRef = useRef(null);
  const toDatePickerRef = useRef(null);
  const billDatePickerRef = useRef(null);

  // View tab filters & pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [fromDateFilter, setFromDateFilter] = useState('');
  const [toDateFilter, setToDateFilter] = useState('');
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // View detail modal
  const [viewingFitting, setViewingFitting] = useState(null);

  // Billing tab state
  const [selectedBillingId, setSelectedBillingId] = useState('');
  const [billingForm, setBillingForm] = useState({
    bill_no: '',
    bill_date: getTodayDateStr(),
    company_gstin: localStorage.getItem('royalbikes_company_gstin') || '',
    copy_type: 'Original Copy',
    place_of_supply: 'Tamilnadu (33)',
    reverse_charge: 'N',
    gr_rr_no: '',
    transport: '',
    vehicle_no: '',
    station: '',
    customer_name: '',
    customer_phone: '',
    billed_to_address: '',
    billed_to_gstin: '',
    shipped_to_same: true,
    shipped_to_name: '',
    shipped_to_address: '',
    shipped_to_gstin: '',
    vehicle_model: '',
    hsn_code: '8714',
    unit: 'Pcs.',
    billing_qty: '1',
    sell_price: '0',
    discount: '0',
    tax_type: 'IGST',
    payment_mode: 'CASH',
    gst_percent: '18',
    extra_discount: '0',
    paid_amount: ''
  });
  const [showPrintPreviewModal, setShowPrintPreviewModal] = useState(false);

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

  const loadFittings = async () => {
    try {
      setLoading(true);
      const [res, stockRes] = await Promise.all([
        fittingService.getFittings(),
        fittingService.getFittingStocks()
      ]);
      if (res && res.success && Array.isArray(res.data)) {
        setFittings(res.data);
      }
      if (stockRes && stockRes.success && Array.isArray(stockRes.data)) {
        setFittingStocks(stockRes.data);
        const drafts = {};
        stockRes.data.forEach((s) => {
          drafts[s.id] = String(s.min_stock_level ?? 5);
        });
        setMinStockDrafts(drafts);
      }
    } catch (err) {
      console.warn('Error loading fittings:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStockInfoForProduct = (productName) => {
    const key = String(productName || '').trim().toUpperCase().replace(/\s+/g, ' ');
    if (!key) return { available_qty: 0, min_stock_level: 5, stock_alert: 'OUT_OF_STOCK' };
    const match = fittingStocks.find((s) => s.particulars_key === key);
    if (!match) return { available_qty: 0, min_stock_level: 5, stock_alert: 'OUT_OF_STOCK' };
    return {
      available_qty: Number(match.available_qty || 0),
      min_stock_level: Number(match.min_stock_level ?? 5),
      stock_alert: match.stock_alert || 'IN_STOCK'
    };
  };

  const getAvailableStockForProduct = (productName) => {
    return getStockInfoForProduct(productName).available_qty;
  };

  const handleUpdateMinStock = async (stockRow) => {
    const rawVal = minStockDrafts[stockRow.id];
    const parsed = parseFloat(rawVal);
    if (isNaN(parsed) || parsed < 0) {
      setErrorMessage('Minimum stock level must be 0 or greater.');
      return;
    }
    try {
      setLoading(true);
      const res = await fittingService.updateFittingStockThreshold(stockRow.id, parsed);
      if (res && res.success) {
        await loadFittings();
        showSuccess(res.message || `Minimum stock level updated for ${stockRow.particulars}.`);
      } else {
        setErrorMessage(res?.message || 'Failed to update minimum stock level.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update minimum stock level.');
    } finally {
      setLoading(false);
    }
  };

  const stockAlertsSummary = useMemo(() => {
    const outOfStock = fittingStocks.filter((s) => s.stock_alert === 'OUT_OF_STOCK' || Number(s.available_qty) <= 0);
    const lowStock = fittingStocks.filter(
      (s) => s.stock_alert === 'LOW_STOCK' || (Number(s.available_qty) > 0 && Number(s.available_qty) < Number(s.min_stock_level ?? 5))
    );
    return { outOfStock, lowStock };
  }, [fittingStocks]);

  const groupedAllFittingStocks = useMemo(() => {
    const groupsMap = new Map();
    fittingStocks.forEach((st) => {
      const modelName = String(st.model || (Array.isArray(st.models) && st.models[0]) || 'General').trim() || 'General';
      const key = modelName.toLowerCase();
      if (!groupsMap.has(key)) {
        groupsMap.set(key, { modelName, items: [] });
      }
      groupsMap.get(key).items.push(st);
    });
    return Array.from(groupsMap.values())
      .map((g) => ({
        ...g,
        items: [...g.items].sort((a, b) => String(a.particulars || '').localeCompare(String(b.particulars || '')))
      }))
      .sort((a, b) => {
        if (a.modelName === 'General') return 1;
        if (b.modelName === 'General') return -1;
        return a.modelName.localeCompare(b.modelName);
      });
  }, [fittingStocks]);

  const totalAvailableStockAll = useMemo(() => {
    return Number(
      fittingStocks.reduce((sum, st) => sum + Number(st.available_qty || 0), 0).toFixed(2)
    );
  }, [fittingStocks]);

  const groupedFilteredFittingStocks = useMemo(() => {
    const q = stockSearchQuery.trim().toLowerCase();
    if (!q) return groupedAllFittingStocks;
    return groupedAllFittingStocks
      .map((group) => {
        const modelMatches = group.modelName.toLowerCase().includes(q);
        if (modelMatches) return group;
        const matchingItems = group.items.filter(
          (st) =>
            String(st.particulars || '').toLowerCase().includes(q) ||
            (Array.isArray(st.models) && st.models.some((m) => String(m).toLowerCase().includes(q)))
        );
        return matchingItems.length > 0 ? { ...group, items: matchingItems } : null;
      })
      .filter(Boolean);
  }, [groupedAllFittingStocks, stockSearchQuery]);

  const totalAvailableStockFiltered = useMemo(() => {
    return Number(
      groupedFilteredFittingStocks
        .reduce((sum, g) => sum + g.items.reduce((s, st) => s + Number(st.available_qty || 0), 0), 0)
        .toFixed(2)
    );
  }, [groupedFilteredFittingStocks]);

  const handlePrintStock = () => {
    setPrintingStock(true);
    setTimeout(() => {
      window.print();
      setTimeout(() => setPrintingStock(false), 300);
    }, 80);
  };

  useEffect(() => {
    if (activeTab !== 'view') {
      loadFittings();
    }
    const loadProducts = async () => {
      try {
        const res = await productService.getProducts();
        if (res && res.success && Array.isArray(res.data)) {
          setProductList(res.data);
        }
      } catch (err) {
        console.warn('Error loading products:', err);
      }
    };
    loadProducts();
    const loadCustomers = async () => {
      const list = await customerService.getAllCustomers();
      setCustomerList(list);
    };
    loadCustomers();
    const loadSuppliers = async () => {
      try {
        const res = await supplierService.getSuppliers();
        if (res && res.success && Array.isArray(res.data)) {
          setSupplierList(res.data);
        }
      } catch (err) {
        console.warn('Error loading suppliers:', err);
      }
    };
    loadSuppliers();
    const handleStockSync = () => {
      loadFittings();
      loadSuppliers();
    };
    window.addEventListener('customerUpdated', loadCustomers);
    window.addEventListener('supplierUpdated', loadSuppliers);
    window.addEventListener('fittingStockUpdated', handleStockSync);
    window.addEventListener('focus', handleStockSync);
    return () => {
      window.removeEventListener('customerUpdated', loadCustomers);
      window.removeEventListener('supplierUpdated', loadSuppliers);
      window.removeEventListener('fittingStockUpdated', handleStockSync);
      window.removeEventListener('focus', handleStockSync);
    };
  }, []);

  useEffect(() => {
    if (activeTab === 'view') {
      loadFittings();
    }
  }, [activeTab]);

  const availableProducts = useMemo(() => {
    const seen = new Map();
    const addName = (name) => {
      const trimmed = String(name || '').trim();
      if (!trimmed) return;
      const key = trimmed.toUpperCase().replace(/\s+/g, ' ');
      if (!seen.has(key)) {
        seen.set(key, trimmed);
      }
    };
    productList.forEach((p) => {
      if (p && p.is_available !== false) {
        addName(p.name);
      }
    });
    FITTING_SUGGESTIONS.forEach(addName);
    fittingStocks.forEach((s) => addName(s.particulars));
    if (formData.particulars) {
      addName(formData.particulars);
    }
    return Array.from(seen.values());
  }, [productList, fittingStocks, formData.particulars]);

  const selectedSupplierObj = useMemo(() => {
    if (formData.supplier_id) {
      const byId = supplierList.find((s) => s.id === formData.supplier_id);
      if (byId) return byId;
    }
    const nameKey = formData.supplier_name.trim().toLowerCase();
    if (!nameKey) return null;
    return supplierList.find((s) => s.name.trim().toLowerCase() === nameKey) || null;
  }, [supplierList, formData.supplier_id, formData.supplier_name]);

  const supplierModelMappings = useMemo(() => {
    if (!selectedSupplierObj || !Array.isArray(selectedSupplierObj.model_parts)) {
      return [];
    }
    return selectedSupplierObj.model_parts;
  }, [selectedSupplierObj]);

  const availableModelsForEntry = useMemo(() => {
    if (supplierModelMappings.length > 0) {
      return supplierModelMappings.map((mp) => mp.bike_model);
    }
    return BIKE_MODEL_SUGGESTIONS;
  }, [supplierModelMappings]);

  const filteredEntryModels = useMemo(() => {
    const q = formData.model.trim().toLowerCase();
    if (!q) return availableModelsForEntry;
    return availableModelsForEntry.filter((m) => m.toLowerCase().includes(q));
  }, [availableModelsForEntry, formData.model]);

  const availablePartsForEntry = useMemo(() => {
    if (supplierModelMappings.length > 0) {
      const modelKey = formData.model.trim().toLowerCase();
      if (modelKey) {
        const matched = supplierModelMappings.find(
          (mp) => mp.bike_model.trim().toLowerCase() === modelKey
        );
        return matched ? matched.parts || [] : [];
      }
      const allSupplierParts = new Map();
      supplierModelMappings.forEach((mp) => {
        (mp.parts || []).forEach((p) => {
          const clean = String(p || '').trim();
          if (clean && !allSupplierParts.has(clean.toLowerCase())) {
            allSupplierParts.set(clean.toLowerCase(), clean);
          }
        });
      });
      return Array.from(allSupplierParts.values());
    }
    return availableProducts;
  }, [supplierModelMappings, formData.model, availableProducts]);

  const filteredEntryProducts = useMemo(() => {
    const q = formData.particulars.trim().toLowerCase();
    if (!q) return availablePartsForEntry;
    return availablePartsForEntry.filter((name) => name.toLowerCase().includes(q));
  }, [availablePartsForEntry, formData.particulars]);

  const selectEntryForBilling = (entry) => {
    if (!entry) return;
    setSelectedBillingId(String(entry.id));

    const purchasedQty = Number(entry.purchased_qty ?? entry.quantity ?? entry.total_qty ?? 1);
    const liveAvail =
      entry.available_stock !== undefined
        ? Number(entry.available_stock)
        : getAvailableStockForProduct(entry.particulars);
    const defaultBillQty =
      entry.status === 'Billed' && Number(entry.billed_qty) > 0
        ? Number(entry.billed_qty)
        : (liveAvail > 0 ? Math.min(purchasedQty, liveAvail) : purchasedQty);
    const sellPrice = Number(entry.sell_price ?? 0);
    const disc = Number(entry.discount ?? entry.total_discount ?? 0);
    const sellingAmt = Math.max(0, defaultBillQty * sellPrice - disc);
    const extraDisc = Number(entry.extra_discount ?? 0);
    const gstPct = entry.status === 'Billed' ? Number(entry.gst_percent ?? 0) : Number(entry.gst_percent || 18);
    const taxable = Math.max(0, sellingAmt - extraDisc);
    const taxAmt = (taxable * gstPct) / 100;
    const defaultGrand = (taxable + taxAmt).toFixed(2);
    const savedGstin = entry.company_gstin || localStorage.getItem('royalbikes_company_gstin') || '';
    const sameShipped =
      !entry.shipped_to_name ||
      (entry.shipped_to_name === entry.customer_name &&
        (entry.shipped_to_address || '') === (entry.billed_to_address || ''));

    setBillingForm({
      bill_no: entry.bill_no || '',
      bill_date: entry.bill_date || getTodayDateStr(),
      company_gstin: savedGstin,
      copy_type: entry.copy_type || 'Original Copy',
      place_of_supply: entry.place_of_supply || 'Tamilnadu (33)',
      reverse_charge: entry.reverse_charge || 'N',
      gr_rr_no: entry.gr_rr_no || '',
      transport: entry.transport || '',
      vehicle_no: entry.vehicle_no || entry.vehicle_model || entry.model || '',
      station: entry.station || '',
      customer_name: entry.customer_name && entry.customer_name !== 'Walk-in Customer' ? entry.customer_name : '',
      customer_phone: entry.customer_phone || entry.phone_number || '',
      billed_to_address: entry.billed_to_address || '',
      billed_to_gstin: entry.billed_to_gstin || '',
      shipped_to_same: sameShipped,
      shipped_to_name: entry.shipped_to_name || '',
      shipped_to_address: entry.shipped_to_address || '',
      shipped_to_gstin: entry.shipped_to_gstin || '',
      vehicle_model: entry.vehicle_model || entry.model || '',
      hsn_code: entry.hsn_code || '8714',
      unit: entry.unit || 'Pcs.',
      billing_qty: String(defaultBillQty),
      sell_price: String(sellPrice),
      discount: String(disc),
      tax_type: entry.tax_type || 'IGST',
      payment_mode: entry.payment_mode || 'CASH',
      gst_percent: String(gstPct),
      extra_discount: String(extraDisc),
      paid_amount: entry.status === 'Billed' ? String(entry.paid_amount ?? defaultGrand) : defaultGrand
    });
  };

  useEffect(() => {
    if (fittings.length > 0 && !selectedBillingId) {
      const preferred = fittings.find((f) => f.status === 'Pending') || fittings[0];
      if (preferred) selectEntryForBilling(preferred);
    }
  }, [fittings]);

  // Entry form handlers
  const handleEntryFieldChange = (field, value) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'quantity' || field === 'sell_price' || field === 'discount') {
        next.amount = computeSellingAmount(next.quantity, next.sell_price, next.discount);
      }
      return next;
    });
  };

  const resetEntryForm = () => {
    setEditingFittingId(null);
    setEditingFittingNo('');
    setFormData(createInitialEntryForm());
    setErrorMessage('');
  };

  const handleCancelEntry = () => {
    const wasEditing = Boolean(editingFittingId);
    resetEntryForm();
    if (wasEditing) {
      handleTabChange('view');
    }
  };

  const purchaseTotalPreview = useMemo(() => {
    const q = parseFloat(formData.quantity) || 0;
    const b = parseFloat(formData.buy_price) || 0;
    return (q * b).toFixed(2);
  }, [formData.quantity, formData.buy_price]);

  const handleSubmitEntry = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMessage('');

    if (!formData.particulars.trim()) {
      setErrorMessage('Part Name is required.');
      return;
    }

    const qtyNum = parseFloat(formData.quantity);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      setErrorMessage('Quantity must be greater than 0.');
      return;
    }

    const payload = {
      fitting_date: formData.fitting_date || getTodayDateStr(),
      supplier_id: formData.supplier_id || null,
      supplier_name: formData.supplier_name.trim(),
      phone_number: formData.phone_number.trim(),
      model: formData.model.trim(),
      particulars: formData.particulars.trim(),
      quantity: qtyNum,
      discount: parseFloat(formData.discount) || 0,
      buy_price: parseFloat(formData.buy_price) || 0,
      sell_price: parseFloat(formData.sell_price) || 0,
      amount: parseFloat(formData.amount) || 0,
      notes: formData.notes.trim()
    };

    try {
      setLoading(true);
      const res = editingFittingId
        ? await fittingService.updateFitting(editingFittingId, payload)
        : await fittingService.createFitting(payload);

      if (res && res.success && res.data) {
        await loadFittings();
        try {
          const prodRes = await productService.getProducts();
          if (prodRes && prodRes.success && Array.isArray(prodRes.data)) {
            setProductList(prodRes.data);
          }
        } catch (err) {
          console.warn('Error refreshing products:', err);
        }
        setShowProductDropdown(false);
        selectEntryForBilling(res.data);
        showSuccess(
          editingFittingId
            ? `Fitting ${res.data.fitting_no} updated successfully!`
            : `Fitting ${res.data.fitting_no} saved successfully!`
        );
        resetEntryForm();
        handleTabChange('view');
      } else {
        setErrorMessage(res?.message || 'Failed to save Fitting entry.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save Fitting entry.');
    } finally {
      setLoading(false);
    }
  };

  const handleEditFitting = (fitting) => {
    setEditingFittingId(fitting.id);
    setEditingFittingNo(fitting.fitting_no);
    const qty = fitting.purchased_qty ?? fitting.quantity ?? fitting.total_qty ?? 1;
    const sell = fitting.sell_price ?? 0;
    const disc = fitting.discount ?? fitting.total_discount ?? 0;
    setFormData({
      fitting_date: fitting.fitting_date || getTodayDateStr(),
      supplier_id: fitting.supplier_id || null,
      supplier_name: fitting.supplier_name || '',
      phone_number: fitting.phone_number || fitting.customer_phone || '',
      model: fitting.model || fitting.vehicle_model || '',
      particulars: fitting.particulars || '',
      quantity: String(qty),
      discount: String(disc),
      amount: Number(fitting.amount ?? computeSellingAmount(qty, sell, disc)).toFixed(2),
      buy_price: String(fitting.buy_price ?? 0),
      sell_price: String(sell),
      notes: fitting.notes || ''
    });
    setErrorMessage('');
    handleTabChange('entry');
  };

  const handleDeleteFitting = async (fitting) => {
    if (!window.confirm(`Are you sure you want to delete Fitting ${fitting.fitting_no}?`)) return;
    try {
      setLoading(true);
      await fittingService.deleteFitting(fitting.id);
      if (String(selectedBillingId) === String(fitting.id)) {
        setSelectedBillingId('');
      }
      if (editingFittingId === fitting.id) {
        resetEntryForm();
      }
      await loadFittings();
      showSuccess(`Fitting ${fitting.fitting_no} deleted successfully.`);
    } catch (err) {
      setErrorMessage('Failed to delete fitting: ' + (err.message || 'Server error'));
    } finally {
      setLoading(false);
    }
  };

  const handleOpenInBilling = () => {
    setViewingFitting(null);
    navigate('/billing/entry');
  };

  // View tab filter & pagination
  const filteredFittings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fromD = parseDateValue(fromDateFilter);
    const toD = parseDateValue(toDateFilter);

    return fittings.filter((item) => {
      if (statusFilter !== 'ALL' && (item.status || 'Pending') !== statusFilter) {
        return false;
      }

      if (fromD || toD) {
        const itemD = parseDateValue(item.fitting_date);
        if (itemD) {
          if (fromD && itemD < fromD) return false;
          if (toD && itemD > toD) return false;
        }
      }

      if (!q) return true;
      return (
        (item.fitting_no || '').toLowerCase().includes(q) ||
        (item.bill_no || '').toLowerCase().includes(q) ||
        (item.supplier_name || '').toLowerCase().includes(q) ||
        (item.phone_number || '').toLowerCase().includes(q) ||
        (item.model || '').toLowerCase().includes(q) ||
        (item.particulars || '').toLowerCase().includes(q) ||
        (item.customer_name || '').toLowerCase().includes(q) ||
        (item.status || '').toLowerCase().includes(q)
      );
    });
  }, [fittings, searchQuery, statusFilter, fromDateFilter, toDateFilter]);

  const totalPages = Math.ceil(filteredFittings.length / itemsPerPage) || 1;
  const paginatedFittings = filteredFittings.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const filteredPriceTotals = useMemo(() => {
    return filteredFittings.reduce(
      (acc, row) => {
        const { totalBuyPrice, totalSellPrice } = computeFittingPriceTotals(row);
        acc.totalBuyPrice += totalBuyPrice;
        acc.totalSellPrice += totalSellPrice;
        return acc;
      },
      { totalBuyPrice: 0, totalSellPrice: 0 }
    );
  }, [filteredFittings]);

  // Billing calculations & quantity validation
  const selectedFitting = useMemo(
    () => fittings.find((f) => String(f.id) === String(selectedBillingId)) || null,
    [fittings, selectedBillingId]
  );

  const purchasedQtyForSelected = useMemo(() => {
    if (!selectedFitting) return 0;
    return Number(selectedFitting.purchased_qty ?? selectedFitting.quantity ?? selectedFitting.total_qty ?? 0);
  }, [selectedFitting]);

  const currentStockForSelected = useMemo(() => {
    if (!selectedFitting) return 0;
    const fromStockList = getAvailableStockForProduct(selectedFitting.particulars);
    if (fittingStocks.length > 0) return fromStockList;
    return Number(selectedFitting.available_stock ?? purchasedQtyForSelected);
  }, [selectedFitting, fittingStocks, purchasedQtyForSelected]);

  const maxBillableQtyForSelected = useMemo(() => {
    if (!selectedFitting) return 0;
    const previouslyBilled = selectedFitting.status === 'Billed' ? Number(selectedFitting.billed_qty || 0) : 0;
    return Number((currentStockForSelected + previouslyBilled).toFixed(2));
  }, [selectedFitting, currentStockForSelected]);

  const billingQtyNumber = parseFloat(billingForm.billing_qty) || 0;
  const qtyValidationError = useMemo(() => {
    if (!selectedFitting) return '';
    if (maxBillableQtyForSelected <= 0) {
      return 'Out of Stock \u2013 This product is not available for billing.';
    }
    if (billingForm.billing_qty === '' || billingQtyNumber <= 0) {
      return 'Billing quantity must be greater than 0.';
    }
    if (billingQtyNumber > maxBillableQtyForSelected) {
      return `Insufficient Stock \u2013 Only ${maxBillableQtyForSelected} items are available.`;
    }
    return '';
  }, [selectedFitting, billingForm.billing_qty, billingQtyNumber, maxBillableQtyForSelected]);

  const selectedStockInfo = useMemo(() => {
    if (!selectedFitting) return { available_qty: 0, min_stock_level: 5, stock_alert: 'IN_STOCK' };
    return getStockInfoForProduct(selectedFitting.particulars);
  }, [selectedFitting, fittingStocks]);

  const billingTotals = useMemo(() => {
    if (!selectedFitting) {
      return {
        purchasedQty: 0,
        billingQty: 0,
        buyPrice: 0,
        sellPrice: 0,
        itemDisc: 0,
        grossSell: 0,
        sellingAmount: 0,
        extraDisc: 0,
        taxable: 0,
        gstPct: 0,
        taxAmount: 0,
        grandTotal: 0,
        paidAmount: 0,
        balanceAmount: 0,
        purchaseCost: 0,
        billedCost: 0,
        profitMargin: 0
      };
    }

    const purchasedQty = purchasedQtyForSelected;
    const billingQty = Math.max(0, billingQtyNumber);
    const buyPrice = Number(selectedFitting.buy_price || 0);
    const sellPrice = Math.max(0, parseFloat(billingForm.sell_price) || 0);
    const itemDisc = Math.max(0, parseFloat(billingForm.discount) || 0);
    const grossSell = Number((billingQty * sellPrice).toFixed(2));
    const sellingAmount = Number(Math.max(0, grossSell - itemDisc).toFixed(2));
    const extraDisc = Math.max(0, parseFloat(billingForm.extra_discount) || 0);
    const taxable = Math.max(0, Number((sellingAmount - extraDisc).toFixed(2)));
    const gstPct = Math.max(0, parseFloat(billingForm.gst_percent) || 0);
    const taxAmount = Number(((taxable * gstPct) / 100).toFixed(2));
    const grandTotal = Number((taxable + taxAmount).toFixed(2));
    const paidAmount =
      billingForm.paid_amount === '' ? grandTotal : Math.max(0, parseFloat(billingForm.paid_amount) || 0);
    const balanceAmount = Math.max(0, Number((grandTotal - paidAmount).toFixed(2)));
    const purchaseCost = Number((purchasedQty * buyPrice).toFixed(2));
    const billedCost = Number((billingQty * buyPrice).toFixed(2));
    const profitMargin = Number((taxable - billedCost).toFixed(2));

    return {
      purchasedQty,
      billingQty,
      buyPrice,
      sellPrice,
      itemDisc,
      grossSell,
      sellingAmount,
      extraDisc,
      taxable,
      gstPct,
      taxAmount,
      grandTotal,
      paidAmount,
      balanceAmount,
      purchaseCost,
      billedCost,
      profitMargin
    };
  }, [selectedFitting, purchasedQtyForSelected, billingQtyNumber, billingForm]);

  const handleBillingFieldChange = (field, value) => {
    setBillingForm((prev) => {
      const next = { ...prev, [field]: value };
      if (
        (field === 'billing_qty' ||
          field === 'sell_price' ||
          field === 'discount' ||
          field === 'gst_percent' ||
          field === 'extra_discount') &&
        selectedFitting
      ) {
        const bQty = Math.max(0, parseFloat(field === 'billing_qty' ? value : next.billing_qty) || 0);
        const sPrice = Math.max(0, parseFloat(field === 'sell_price' ? value : next.sell_price) || 0);
        const disc = Math.max(0, parseFloat(field === 'discount' ? value : next.discount) || 0);
        const sellingAmt = Math.max(0, bQty * sPrice - disc);
        const extraDisc = Math.max(0, parseFloat(field === 'extra_discount' ? value : next.extra_discount) || 0);
        const gstPct = Math.max(0, parseFloat(field === 'gst_percent' ? value : next.gst_percent) || 0);
        const taxable = Math.max(0, sellingAmt - extraDisc);
        const taxAmt = (taxable * gstPct) / 100;
        next.paid_amount = (taxable + taxAmt).toFixed(2);
      }
      return next;
    });
  };

  const handleGenerateBill = async () => {
    if (!selectedFitting) return;
    setErrorMessage('');

    if (qtyValidationError) {
      setErrorMessage(qtyValidationError);
      return;
    }

    try {
      setLoading(true);
      if (billingForm.company_gstin.trim()) {
        localStorage.setItem('royalbikes_company_gstin', billingForm.company_gstin.trim());
      }
      const effectiveCustomerName = billingForm.customer_name.trim() || 'Walk-in Customer';
      const res = await fittingService.billFitting(selectedFitting.id, {
        bill_no: billingForm.bill_no.trim() || undefined,
        bill_date: billingForm.bill_date || getTodayDateStr(),
        company_gstin: billingForm.company_gstin.trim(),
        copy_type: billingForm.copy_type,
        place_of_supply: billingForm.place_of_supply.trim(),
        reverse_charge: billingForm.reverse_charge,
        gr_rr_no: billingForm.gr_rr_no.trim(),
        transport: billingForm.transport.trim(),
        vehicle_no: billingForm.vehicle_no.trim(),
        station: billingForm.station.trim(),
        customer_name: effectiveCustomerName,
        customer_phone: billingForm.customer_phone.trim(),
        billed_to_address: billingForm.billed_to_address.trim(),
        billed_to_gstin: billingForm.billed_to_gstin.trim(),
        shipped_to_name: billingForm.shipped_to_same ? effectiveCustomerName : (billingForm.shipped_to_name.trim() || effectiveCustomerName),
        shipped_to_address: billingForm.shipped_to_same ? billingForm.billed_to_address.trim() : billingForm.shipped_to_address.trim(),
        shipped_to_gstin: billingForm.shipped_to_same ? billingForm.billed_to_gstin.trim() : billingForm.shipped_to_gstin.trim(),
        vehicle_model: billingForm.vehicle_model.trim() || billingForm.vehicle_no.trim(),
        hsn_code: billingForm.hsn_code.trim() || '8714',
        unit: billingForm.unit.trim() || 'Pcs.',
        billing_qty: billingQtyNumber,
        sell_price: parseFloat(billingForm.sell_price) || 0,
        discount: parseFloat(billingForm.discount) || 0,
        tax_type: billingForm.tax_type,
        payment_mode: billingForm.payment_mode,
        gst_percent: parseFloat(billingForm.gst_percent) || 0,
        extra_discount: parseFloat(billingForm.extra_discount) || 0,
        paid_amount: billingForm.paid_amount === '' ? billingTotals.grandTotal : parseFloat(billingForm.paid_amount) || 0
      });

      if (res && res.success && res.data) {
        await loadFittings();
        try {
          const prodRes = await productService.getProducts();
          if (prodRes && prodRes.success && Array.isArray(prodRes.data)) {
            setProductList(prodRes.data);
          }
        } catch (err) {
          console.warn('Error refreshing products:', err);
        }
        setShowProductDropdown(false);
        selectEntryForBilling(res.data);
        showSuccess(res.message || `Bill ${res.data.bill_no} generated and saved (Qty: ${res.data.billed_qty})!`);
      } else {
        setErrorMessage(res?.message || 'Failed to generate bill.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to generate bill.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBill = async (fittingTarget) => {
    const target = fittingTarget || selectedFitting;
    if (!target || target.status !== 'Billed') return;
    if (!window.confirm(`Cancel bill ${target.bill_no || target.fitting_no} and restore ${target.billed_qty} qty back to available stock?`)) {
      return;
    }
    setErrorMessage('');
    try {
      setLoading(true);
      const res = await fittingService.cancelFittingBill(target.id);
      if (res && res.success && res.data) {
        await loadFittings();
        if (String(selectedBillingId) === String(target.id)) {
          selectEntryForBilling(res.data);
        }
        showSuccess(res.message || `Bill cancelled and stock restored!`);
      } else {
        setErrorMessage(res?.message || 'Failed to cancel bill.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to cancel bill.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Header Title Section */}
      <div className="page-title-header">
        <div className="page-title-icon">
          <Wrench size={22} />
        </div>
        <div>
          <div className="page-title-text" style={{ margin: 0, fontSize: '1.45rem' }}>
            FITTING
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: '#64748b', marginTop: '0.15rem' }}>
            <Home size={13} color="#94a3b8" />
            <span>•</span>
            <span>Sales</span>
            <span>•</span>
            <span style={{ fontWeight: 600, color: '#475569' }}>Fitting</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs: Entry | View */}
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

      {/* Error Notification Alert */}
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

      {/* ===================================================================== */}
      {/* TAB 1: ENTRY FORM (Simple RTN-Payment Style Form Layout)              */}
      {/* ===================================================================== */}
      {activeTab === 'entry' && (
        <>
        <form onSubmit={handleSubmitEntry} style={{ maxWidth: '750px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
            {editingFittingId && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#eef2ff',
                color: '#4338ca',
                border: '1px solid #c7d2fe',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                fontSize: '0.9rem',
                fontWeight: 600
              }}>
                <span>Editing Fitting Entry: {editingFittingNo}</span>
                <button
                  type="button"
                  onClick={handleCancelEntry}
                  className="btn-clear-link"
                  style={{ fontSize: '0.85rem' }}
                >
                  Cancel Edit
                </button>
              </div>
            )}

            {/* Fitting Date */}
            <div>
              <fieldset
                className="outlined-fieldset"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                onClick={() => openDatePicker(fittingDatePickerRef)}
              >
                <legend className="outlined-legend">Fitting Date</legend>
                <input
                  type="text"
                  name="fitting_date"
                  value={formData.fitting_date}
                  onChange={(e) => handleEntryFieldChange('fitting_date', e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  className="outlined-input"
                  placeholder="DD-MM-YYYY"
                />
                <input
                  ref={fittingDatePickerRef}
                  type="date"
                  style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
                  onChange={(e) => {
                    if (e.target.value) {
                      handleEntryFieldChange('fitting_date', convertDateToDisplay(e.target.value));
                    }
                  }}
                />
                <Calendar size={18} color="#64748b" style={{ cursor: 'pointer', flexShrink: 0 }} />
              </fieldset>
            </div>

            {/* Supplier Name (Searchable Dropdown) */}
            <div style={{ position: 'relative' }}>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Supplier Name</legend>
                <input
                  type="text"
                  name="supplier_name"
                  autoComplete="off"
                  value={formData.supplier_name}
                  onChange={(e) => {
                    const val = e.target.value;
                    const exactMatch = supplierList.find(
                      (s) => s.name.toLowerCase() === val.trim().toLowerCase()
                    );
                    setFormData((prev) => ({
                      ...prev,
                      supplier_name: val,
                      supplier_id: exactMatch ? exactMatch.id : null,
                      phone_number: exactMatch ? (exactMatch.phone || '') : prev.phone_number
                    }));
                    setShowSupplierDropdown(true);
                  }}
                  onFocus={() => setShowSupplierDropdown(true)}
                  onBlur={() => setTimeout(() => setShowSupplierDropdown(false), 180)}
                  className="outlined-input"
                  placeholder="Search or select supplier..."
                />
              </fieldset>
              {showSupplierDropdown && (() => {
                const q = formData.supplier_name.trim().toLowerCase();
                const filteredSuppliers = supplierList.filter((sup) =>
                  !q || sup.name.toLowerCase().includes(q)
                );
                return (
                  <div style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    zIndex: 55,
                    backgroundColor: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
                    marginTop: '4px',
                    maxHeight: '220px',
                    overflowY: 'auto'
                  }}>
                    {filteredSuppliers.length > 0 ? (
                      filteredSuppliers.map((sup) => (
                        <div
                          key={sup.id}
                          onMouseDown={() => {
                            const hasMappings = Array.isArray(sup.model_parts) && sup.model_parts.length > 0;
                            setFormData((prev) => {
                              const modelStillValid = hasMappings
                                ? sup.model_parts.some(
                                    (mp) => mp.bike_model.toLowerCase() === prev.model.trim().toLowerCase()
                                  )
                                : true;
                              return {
                                ...prev,
                                supplier_id: sup.id,
                                supplier_name: sup.name,
                                phone_number: sup.phone || '',
                                model: modelStillValid ? prev.model : '',
                                particulars: modelStillValid ? prev.particulars : ''
                              };
                            });
                            setShowSupplierDropdown(false);
                          }}
                          style={{
                            padding: '0.6rem 0.9rem',
                            borderBottom: '1px solid #f1f5f9',
                            cursor: 'pointer',
                            backgroundColor: formData.supplier_id === sup.id ? '#f0fdf4' : '#ffffff'
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f8fafc')}
                          onMouseLeave={(e) => (
                            e.currentTarget.style.backgroundColor =
                              formData.supplier_id === sup.id ? '#f0fdf4' : '#ffffff'
                          )}
                        >
                          <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a' }}>
                            {sup.name}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.1rem' }}>
                            {sup.phone ? `Phone: ${sup.phone}` : 'No phone'}
                            {sup.contact_person ? ` • Contact: ${sup.contact_person}` : ''}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div style={{ padding: '0.75rem 0.9rem', fontSize: '0.84rem', color: '#64748b' }}>
                        {supplierList.length === 0
                          ? 'No suppliers saved yet. Add suppliers under Fitting → Supplier.'
                          : `No suppliers matching "${formData.supplier_name.trim()}".`}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Phone Number */}
            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Phone Number</legend>
              <input
                type="tel"
                name="phone_number"
                maxLength={10}
                value={formData.phone_number}
                onChange={(e) =>
                  handleEntryFieldChange('phone_number', e.target.value.replace(/\D/g, '').slice(0, 10))
                }
                className="outlined-input"
                placeholder="10-digit phone number"
              />
            </fieldset>

            {/* Model (Searchable Dropdown filtered by selected Supplier) */}
            <div style={{ position: 'relative' }}>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Model</legend>
                <input
                  type="text"
                  name="model"
                  autoComplete="off"
                  value={formData.model}
                  onFocus={() => setShowModelDropdown(true)}
                  onBlur={() => setTimeout(() => setShowModelDropdown(false), 180)}
                  onChange={(e) => {
                    handleEntryFieldChange('model', e.target.value);
                    setShowModelDropdown(true);
                  }}
                  className="outlined-input"
                  placeholder={
                    supplierModelMappings.length > 0
                      ? 'Select model supplied by this supplier...'
                      : 'e.g. Royal Enfield Classic 350'
                  }
                />
              </fieldset>
              {showModelDropdown && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  zIndex: 45,
                  backgroundColor: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
                  marginTop: '4px',
                  maxHeight: '220px',
                  overflowY: 'auto'
                }}>
                  {filteredEntryModels.length > 0 ? (
                    filteredEntryModels.map((modelName) => {
                      const mappedRow = supplierModelMappings.find(
                        (mp) => mp.bike_model.toLowerCase() === modelName.toLowerCase()
                      );
                      return (
                        <div
                          key={modelName}
                          onMouseDown={() => {
                            setFormData((prev) => {
                              const partStillValid = mappedRow
                                ? (mappedRow.parts || []).some(
                                    (p) => p.toLowerCase() === prev.particulars.trim().toLowerCase()
                                  )
                                : true;
                              return {
                                ...prev,
                                model: modelName,
                                particulars: partStillValid ? prev.particulars : ''
                              };
                            });
                            setShowModelDropdown(false);
                          }}
                          style={{
                            padding: '0.55rem 0.9rem',
                            borderBottom: '1px solid #f1f5f9',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '0.88rem'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f8fafc'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ffffff'; }}
                        >
                          <span style={{ fontWeight: 600, color: '#0f172a' }}>{modelName}</span>
                          {mappedRow && (
                            <span style={{ fontSize: '0.74rem', color: '#4f46e5', fontWeight: 600 }}>
                              {(mappedRow.parts || []).length} {(mappedRow.parts || []).length === 1 ? 'part' : 'parts'}
                            </span>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: '0.65rem 0.9rem', fontSize: '0.84rem', color: '#64748b' }}>
                      No matching models{supplierModelMappings.length > 0 ? ' for this supplier' : ''}.
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Products / Part Name (Manual Entry + Autocomplete) */}
            <div style={{ position: 'relative' }}>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Part Name *</legend>
                <input
                  type="text"
                  name="particulars"
                  required
                  autoComplete="off"
                  value={formData.particulars}
                  onFocus={() => setShowProductDropdown(true)}
                  onBlur={() => setTimeout(() => setShowProductDropdown(false), 180)}
                  onChange={(e) => {
                    handleEntryFieldChange('particulars', e.target.value);
                    setShowProductDropdown(true);
                  }}
                  className="outlined-input"
                  placeholder="Type or select Part Name..."
                />
              </fieldset>
              {showProductDropdown && (filteredEntryProducts.length > 0 || formData.particulars.trim()) && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    zIndex: 40,
                    backgroundColor: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
                    marginTop: '4px',
                    maxHeight: '220px',
                    overflowY: 'auto'
                  }}
                >
                  {filteredEntryProducts.map((item) => {
                    const avail = getAvailableStockForProduct(item);
                    return (
                      <div
                        key={item}
                        onMouseDown={() => {
                          handleEntryFieldChange('particulars', item);
                          setShowProductDropdown(false);
                        }}
                        style={{
                          padding: '0.55rem 0.9rem',
                          borderBottom: '1px solid #f1f5f9',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: '0.88rem'
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f8fafc'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ffffff'; }}
                      >
                        <span style={{ fontWeight: 600, color: '#0f172a' }}>{item}</span>
                        <span style={{ fontSize: '0.74rem', color: avail > 0 ? '#047857' : '#64748b', fontWeight: 600 }}>
                          Stock: {avail}
                        </span>
                      </div>
                    );
                  })}
                  {formData.particulars.trim() &&
                    !availableProducts.some((p) => p.toLowerCase() === formData.particulars.trim().toLowerCase()) && (
                      <div
                        onMouseDown={() => setShowProductDropdown(false)}
                        style={{
                          padding: '0.55rem 0.9rem',
                          cursor: 'pointer',
                          fontSize: '0.84rem',
                          color: '#4f46e5',
                          fontWeight: 600,
                          backgroundColor: '#eef2ff'
                        }}
                      >
                        + Use new Part Name: "{formData.particulars.trim()}"
                      </div>
                    )}
                </div>
              )}
              {formData.particulars.trim() && (
                <div className="field-subtext">
                  Current Available Stock for "{formData.particulars.trim()}":{' '}
                  <strong style={{ color: '#4f46e5' }}>{getAvailableStockForProduct(formData.particulars)}</strong>
                </div>
              )}
            </div>

            {/* Quantity */}
            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Quantity *</legend>
              <input
                type="number"
                name="quantity"
                min="1"
                step="any"
                required
                value={formData.quantity}
                onChange={(e) => handleEntryFieldChange('quantity', e.target.value)}
                className="outlined-input"
                placeholder="Purchased quantity"
              />
            </fieldset>

            {/* Buy Price */}
            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Buy Price (₹)</legend>
              <input
                type="number"
                name="buy_price"
                min="0"
                step="any"
                value={formData.buy_price}
                onChange={(e) => handleEntryFieldChange('buy_price', e.target.value)}
                className="outlined-input"
                placeholder="0.00"
              />
            </fieldset>

            {/* Sell Price */}
            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Sell Price (₹)</legend>
              <input
                type="number"
                name="sell_price"
                min="0"
                step="any"
                value={formData.sell_price}
                onChange={(e) => handleEntryFieldChange('sell_price', e.target.value)}
                className="outlined-input"
                placeholder="0.00"
              />
            </fieldset>

            {/* Discount */}
            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Discount (₹)</legend>
              <input
                type="number"
                name="discount"
                min="0"
                step="any"
                value={formData.discount}
                onChange={(e) => handleEntryFieldChange('discount', e.target.value)}
                className="outlined-input"
                placeholder="0.00"
              />
            </fieldset>

            {/* Amount (Auto-calculated) */}
            <div>
              <fieldset className="outlined-fieldset" style={{ backgroundColor: '#f8fafc' }}>
                <legend className="outlined-legend" style={{ color: '#047857' }}>Amount (₹)</legend>
                <input
                  type="number"
                  name="amount"
                  readOnly
                  value={formData.amount}
                  className="outlined-input"
                  style={{ fontWeight: 700, color: '#047857' }}
                />
              </fieldset>
              <div className="field-subtext">
                Auto-calculated: (Quantity × Sell Price) - Discount | Purchase Cost (Qty × Buy Price): ₹{purchaseTotalPreview}
              </div>
            </div>

            {/* Notes / Remarks */}
            <fieldset className="outlined-fieldset">
              <legend className="outlined-legend">Notes / Remarks</legend>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={(e) => handleEntryFieldChange('notes', e.target.value)}
                className="outlined-textarea"
                rows={3}
                placeholder="Optional notes or remarks..."
              />
            </fieldset>

            {/* Action Buttons (matching RTN-Payment) */}
            <div className="form-actions-row" style={{ justifyContent: 'center', marginTop: '0.75rem' }}>
              <button type="submit" className="btn-save-pill" style={{ minWidth: '130px' }} disabled={loading}>
                {loading ? 'Submitting...' : editingFittingId ? 'Update' : 'Submit'}
              </button>
              <button type="button" onClick={handleCancelEntry} className="btn-clear-link">
                Cancel
              </button>
            </div>
          </div>
        </form>

        {/* Live Available Fitting Stock Overview */}
        {fittingStocks.length > 0 && (
          <div className="table-card" style={{ marginTop: '2rem', maxWidth: '880px' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.9rem 1.25rem',
              borderBottom: '1px solid #e2e8f0',
              background: '#f8fafc',
              flexWrap: 'wrap',
              gap: '0.75rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '0.96rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                  Available Fitting Stock
                </h3>
                <span className="badge-note-pill">
                  {fittingStocks.length} {fittingStocks.length === 1 ? 'part' : 'parts'}
                </span>
                <span
                  className="badge-note-pill"
                  style={{ backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', fontWeight: 700 }}
                >
                  {stockSearchQuery.trim()
                    ? `Filtered Stock: ${totalAvailableStockFiltered} | Total Available Stock: ${totalAvailableStockAll}`
                    : `Total Available Stock: ${totalAvailableStockAll}`}
                </span>
              </div>
              <button
                type="button"
                onClick={handlePrintStock}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.45rem 0.9rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Printer size={15} />
                Print Stock
              </button>
            </div>

            {/* Search Bar */}
            <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #e2e8f0', background: '#ffffff' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                padding: '0.45rem 0.75rem',
                backgroundColor: '#f8fafc'
              }}>
                <Search size={16} color="#64748b" />
                <input
                  type="text"
                  value={stockSearchQuery}
                  onChange={(e) => setStockSearchQuery(e.target.value)}
                  placeholder="Search by Model Name or Part Name..."
                  style={{
                    border: 'none',
                    outline: 'none',
                    background: 'transparent',
                    width: '100%',
                    fontSize: '0.88rem',
                    color: '#0f172a'
                  }}
                />
                {stockSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setStockSearchQuery('')}
                    style={{ border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer', display: 'flex' }}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </div>

            <div className="table-responsive">
              <table className="karoda-table">
                <thead>
                  <tr>
                    <th>MODEL / PARTICULARS</th>
                    <th style={{ textAlign: 'right' }}>PURCHASED</th>
                    <th style={{ textAlign: 'right' }}>BILLED</th>
                    <th style={{ textAlign: 'right' }}>MIN LEVEL</th>
                    <th style={{ textAlign: 'right' }}>AVAILABLE STOCK</th>
                    <th>ALERT</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedFilteredFittingStocks.length > 0 ? (
                    groupedFilteredFittingStocks.map((group) => (
                      <React.Fragment key={group.modelName}>
                        <tr style={{ backgroundColor: '#f1f5f9' }}>
                          <td colSpan={6} style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.88rem' }}>
                            {group.modelName}
                          </td>
                        </tr>
                        {group.items.map((st) => {
                          const isOut = Number(st.available_qty) <= 0;
                          const isLow = !isOut && Number(st.available_qty) < Number(st.min_stock_level ?? 5);
                          return (
                            <tr key={st.id || st.particulars_key}>
                              <td style={{ paddingLeft: '1.75rem', fontWeight: 600, color: '#1e293b' }}>
                                ↳ {st.particulars}
                              </td>
                              <td style={{ textAlign: 'right' }}>{st.total_purchased}</td>
                              <td style={{ textAlign: 'right', color: '#64748b' }}>{st.total_billed}</td>
                              <td style={{ textAlign: 'right', color: '#64748b' }}>{st.min_stock_level ?? 5}</td>
                              <td style={{ textAlign: 'right', fontWeight: 700, color: isOut ? '#b91c1c' : isLow ? '#d97706' : '#047857' }}>
                                {st.available_qty}
                              </td>
                              <td>
                                <span
                                  className="badge-note-pill"
                                  style={{
                                    backgroundColor: isOut ? '#fef2f2' : isLow ? '#fffbeb' : '#ecfdf5',
                                    color: isOut ? '#b91c1c' : isLow ? '#b45309' : '#047857',
                                    border: `1px solid ${isOut ? '#fecaca' : isLow ? '#fde68a' : '#a7f3d0'}`
                                  }}
                                >
                                  {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                        No matching stock records found for "{stockSearchQuery.trim()}".
                      </td>
                    </tr>
                  )}
                </tbody>
                {groupedFilteredFittingStocks.length > 0 && (
                  <tfoot>
                    <tr style={{ backgroundColor: '#f8fafc', fontWeight: 700 }}>
                      <td colSpan={4} style={{ textAlign: 'right', color: '#334155', fontSize: '0.86rem' }}>
                        {stockSearchQuery.trim()
                          ? `Filtered Available Stock (Overall Total: ${totalAvailableStockAll}):`
                          : 'Total Available Stock:'}
                      </td>
                      <td style={{ textAlign: 'right', color: '#047857', fontSize: '0.95rem' }}>
                        {stockSearchQuery.trim() ? totalAvailableStockFiltered : totalAvailableStockAll}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}
        </>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: VIEW SAVED FITTINGS                                            */}
      {/* ===================================================================== */}
      {activeTab === 'view' && (
        <div>
          {/* Stock Availability Alerts Banner */}
          {(stockAlertsSummary.outOfStock.length > 0 || stockAlertsSummary.lowStock.length > 0) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1.25rem' }}>
              {stockAlertsSummary.outOfStock.length > 0 && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  backgroundColor: '#fef2f2',
                  color: '#b91c1c',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  padding: '0.75rem 1.1rem',
                  fontSize: '0.88rem'
                }}>
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span>
                    <strong>Out of Stock Alert:</strong>{' '}
                    {stockAlertsSummary.outOfStock.map((s) => s.particulars).join(', ')} (0 available)
                  </span>
                </div>
              )}
              {stockAlertsSummary.lowStock.length > 0 && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  backgroundColor: '#fffbeb',
                  color: '#b45309',
                  border: '1px solid #fde68a',
                  borderRadius: '8px',
                  padding: '0.75rem 1.1rem',
                  fontSize: '0.88rem'
                }}>
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span>
                    <strong>Low Stock Alert:</strong>{' '}
                    {stockAlertsSummary.lowStock.map((s) => `${s.particulars} (${s.available_qty} left, min ${s.min_stock_level})`).join(', ')}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Top Filter Controls */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '190px' }}>
              <fieldset
                className="outlined-fieldset"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                onClick={() => openDatePicker(fromDatePickerRef)}
              >
                <legend className="outlined-legend">FromDate</legend>
                <input
                  type="text"
                  value={fromDateFilter}
                  onChange={(e) => {
                    setFromDateFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="outlined-input"
                  placeholder="DD-MM-YYYY"
                />
                <input
                  ref={fromDatePickerRef}
                  type="date"
                  style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
                  onChange={(e) => {
                    if (e.target.value) {
                      setFromDateFilter(convertDateToDisplay(e.target.value));
                      setCurrentPage(1);
                    }
                  }}
                />
                <Calendar size={18} color="#64748b" />
              </fieldset>
            </div>

            <div style={{ flex: 1, minWidth: '190px' }}>
              <fieldset
                className="outlined-fieldset"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                onClick={() => openDatePicker(toDatePickerRef)}
              >
                <legend className="outlined-legend">ToDate</legend>
                <input
                  type="text"
                  value={toDateFilter}
                  onChange={(e) => {
                    setToDateFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="outlined-input"
                  placeholder="DD-MM-YYYY"
                />
                <input
                  ref={toDatePickerRef}
                  type="date"
                  style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
                  onChange={(e) => {
                    if (e.target.value) {
                      setToDateFilter(convertDateToDisplay(e.target.value));
                      setCurrentPage(1);
                    }
                  }}
                />
                <Calendar size={18} color="#64748b" />
              </fieldset>
            </div>

            <div style={{ flex: 0.9, minWidth: '160px' }}>
              <fieldset className="outlined-fieldset">
                <legend className="outlined-legend">Status</legend>
                <select
                  className="outlined-select"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Billed">Billed</option>
                </select>
              </fieldset>
            </div>

            <div style={{ paddingTop: '0.25rem', display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
              <button
                type="button"
                className="btn-clear-link"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                  setFromDateFilter('');
                  setToDateFilter('');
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
                onClick={() => {
                  resetEntryForm();
                  handleTabChange('entry');
                }}
              >
                + New Entry
              </button>
            </div>
          </div>

          {/* Table Card Container */}
          <div className="table-card">
            <div className="receipt-search-banner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div className="receipt-search-box" style={{ flex: 1 }}>
                <Search size={18} color="rgba(255,255,255,0.8)" />
                <input
                  type="text"
                  placeholder="Search by Supplier, Model, Products..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCurrentPage(1);
                    }}
                    style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex' }}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              <span style={{ color: '#ffffff', fontSize: '0.84rem', fontWeight: 600 }}>
                {filteredFittings.length} {filteredFittings.length === 1 ? 'record' : 'records'}
              </span>
            </div>

            <div className="table-responsive">
              <table className="karoda-table">
                <thead>
                  <tr>
                    <th>DATE</th>
                    <th>SUPPLIER</th>
                    <th>MODEL & PART NAME</th>
                    <th style={{ textAlign: 'right' }}>QTY</th>
                    <th style={{ textAlign: 'right' }}>BUY / SELL</th>
                    <th style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>TOTAL BUY PRICE</th>
                    <th style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>TOTAL SELL PRICE</th>
                    <th style={{ textAlign: 'right' }}>DISC</th>
                    <th style={{ textAlign: 'center' }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedFittings.length > 0 ? (
                    paginatedFittings.map((row) => {
                      const isBilled = row.status === 'Billed';
                      const purchasedQty = Number(row.purchased_qty ?? row.quantity ?? row.total_qty ?? 0);
                      const billedQty = Number(row.billed_qty ?? 0);
                      const { totalBuyPrice, totalSellPrice } = computeFittingPriceTotals(row);
                      return (
                        <tr key={row.id}>
                          <td style={{ whiteSpace: 'nowrap', color: '#475569' }}>{row.fitting_date}</td>
                          <td>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>{row.supplier_name || '—'}</div>
                            {(row.phone_number || row.customer_phone) && (
                              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                {row.phone_number || row.customer_phone}
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>{row.model || row.vehicle_model || '—'}</div>
                            {row.particulars && (
                              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                {row.particulars}
                              </div>
                            )}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600 }}>
                            {(() => {
                              const stInfo = getStockInfoForProduct(row.particulars);
                              const normalizedKey = String(row.particulars || '').trim().toUpperCase().replace(/\s+/g, ' ');
                              const hasStockMatch = fittingStocks.some((s) => s.particulars_key === normalizedKey);
                              const availStock = hasStockMatch
                                ? Number(stInfo.available_qty || 0)
                                : Number(row.available_stock ?? 0);
                              const minLvl = hasStockMatch
                                ? Number(stInfo.min_stock_level ?? 5)
                                : Number(row.min_stock_level ?? 5);
                              const isOut = availStock <= 0;
                              const isLow = !isOut && availStock < minLvl;
                              return (
                                <>
                                  <div>Purchased: {purchasedQty}</div>
                                  {isBilled && (
                                    <div style={{ fontSize: '0.72rem', color: '#047857' }}>Billed: {billedQty}</div>
                                  )}
                                  <div style={{ fontSize: '0.72rem', color: isOut ? '#b91c1c' : isLow ? '#d97706' : '#4f46e5' }}>
                                    Avail. Stock: {availStock}
                                  </div>
                                  {(isOut || isLow) && (
                                    <div style={{ marginTop: '0.2rem' }}>
                                      <span
                                        style={{
                                          display: 'inline-block',
                                          fontSize: '0.68rem',
                                          fontWeight: 700,
                                          padding: '0.1rem 0.45rem',
                                          borderRadius: '10px',
                                          backgroundColor: isOut ? '#fef2f2' : '#fffbeb',
                                          color: isOut ? '#b91c1c' : '#b45309',
                                          border: `1px solid ${isOut ? '#fecaca' : '#fde68a'}`
                                        }}
                                      >
                                        {isOut ? 'Out of Stock' : 'Low Stock'}
                                      </span>
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </td>
                          <td style={{ textAlign: 'right', fontSize: '0.84rem', whiteSpace: 'nowrap' }}>
                            <div style={{ color: '#64748b' }}>B: ₹{Number(row.buy_price || 0).toFixed(2)}</div>
                            <div style={{ color: '#0f172a', fontWeight: 600 }}>S: ₹{Number(row.sell_price || 0).toFixed(2)}</div>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600, color: '#334155', whiteSpace: 'nowrap' }}>
                            ₹{totalBuyPrice.toFixed(2)}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: '#047857', whiteSpace: 'nowrap' }}>
                            ₹{totalSellPrice.toFixed(2)}
                          </td>
                          <td style={{ textAlign: 'right', color: '#b45309', whiteSpace: 'nowrap' }}>
                            ₹{Number(row.discount || row.total_discount || 0).toFixed(2)}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                              <button
                                type="button"
                                className="btn-icon-circle"
                                title="Edit Fitting"
                                onClick={() => handleEditFitting(row)}
                                style={{ color: '#0891b2' }}
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon-circle"
                                title="Open in Billing"
                                onClick={() => handleOpenInBilling(row)}
                                style={{ color: '#6366f1' }}
                              >
                                <Receipt size={16} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon-circle"
                                title="Delete Fitting"
                                onClick={() => handleDeleteFitting(row)}
                                style={{ color: '#ef4444' }}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                        No Fitting records found. Use the <strong>Entry</strong> tab to add a fitting purchase.
                      </td>
                    </tr>
                  )}
                </tbody>
                {paginatedFittings.length > 0 && (
                  <tfoot>
                    <tr style={{ backgroundColor: '#f8fafc', borderTop: '2px solid #e2e8f0' }}>
                      <td colSpan={5} style={{ textAlign: 'right', fontWeight: 700, color: '#0f172a', fontSize: '0.88rem' }}>
                        TOTAL
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#334155', whiteSpace: 'nowrap' }}>
                        ₹{filteredPriceTotals.totalBuyPrice.toFixed(2)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#047857', whiteSpace: 'nowrap' }}>
                        ₹{filteredPriceTotals.totalSellPrice.toFixed(2)}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Pagination Footer */}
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
                {filteredFittings.length > 0
                  ? `${(currentPage - 1) * itemsPerPage + 1} - ${Math.min(currentPage * itemsPerPage, filteredFittings.length)} of ${filteredFittings.length}`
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

          {/* Product Stock & Minimum Threshold Alerts Card */}
          {fittingStocks.length > 0 && (
            <div className="table-card" style={{ marginTop: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.95rem 1.25rem', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', flexWrap: 'wrap', gap: '0.75rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                  Product Stock Availability & Alerts
                </h3>
                <span className="badge-note-pill">{fittingStocks.length} products tracked</span>
              </div>
              <div className="table-responsive">
                <table className="karoda-table">
                  <thead>
                    <tr>
                      <th>PRODUCT (PART NAME)</th>
                      <th style={{ textAlign: 'right' }}>TOTAL PURCHASED</th>
                      <th style={{ textAlign: 'right' }}>TOTAL BILLED</th>
                      <th style={{ textAlign: 'right' }}>AVAILABLE STOCK</th>
                      <th style={{ textAlign: 'right' }}>MIN STOCK LEVEL</th>
                      <th>ALERT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fittingStocks.map((st) => {
                      const isOut = Number(st.available_qty) <= 0;
                      const isLow = !isOut && Number(st.available_qty) < Number(st.min_stock_level ?? 5);
                      return (
                        <tr key={st.id || st.particulars_key}>
                          <td style={{ fontWeight: 600 }}>{st.particulars}</td>
                          <td style={{ textAlign: 'right' }}>{st.total_purchased}</td>
                          <td style={{ textAlign: 'right', color: '#64748b' }}>{st.total_billed}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: isOut ? '#b91c1c' : isLow ? '#d97706' : '#047857' }}>
                            {st.available_qty}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={minStockDrafts[st.id] ?? String(st.min_stock_level ?? 5)}
                                onChange={(e) => setMinStockDrafts((prev) => ({ ...prev, [st.id]: e.target.value }))}
                                style={{
                                  width: '68px',
                                  padding: '0.25rem 0.45rem',
                                  border: '1px solid #cbd5e1',
                                  borderRadius: '6px',
                                  textAlign: 'right',
                                  fontSize: '0.84rem'
                                }}
                              />
                              <button
                                type="button"
                                className="btn-clear-link"
                                style={{ fontSize: '0.78rem' }}
                                onClick={() => handleUpdateMinStock(st)}
                              >
                                Set
                              </button>
                            </div>
                          </td>
                          <td>
                            <span
                              className="badge-note-pill"
                              style={{
                                backgroundColor: isOut ? '#fef2f2' : isLow ? '#fffbeb' : '#ecfdf5',
                                color: isOut ? '#b91c1c' : isLow ? '#b45309' : '#047857',
                                border: `1px solid ${isOut ? '#fecaca' : isLow ? '#fde68a' : '#a7f3d0'}`
                              }}
                            >
                              {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: BILLING PAGE (Quantity Management & Sales Billing)             */}
      {/* ===================================================================== */}
      {activeTab === 'billing' && (
        <div>
          {fittings.length === 0 ? (
            <div className="table-card" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              <p style={{ marginBottom: '1rem' }}>No saved Fitting entries available for billing yet.</p>
              <button
                type="button"
                className="btn-save-pill"
                onClick={() => handleTabChange('entry')}
              >
                Create Fitting Entry
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {/* Select Fitting Purchase Entry & Invoice / Dispatch Header */}
              <div className="table-card" style={{ padding: '1.35rem 1.5rem', overflow: 'visible' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                    Invoice, Dispatch & Customer Details
                  </h3>
                  {selectedFitting && (
                    <span
                      className="badge-note-pill"
                      style={{
                        backgroundColor: selectedFitting.status === 'Billed' ? '#ecfdf5' : '#fef3c7',
                        color: selectedFitting.status === 'Billed' ? '#047857' : '#b45309'
                      }}
                    >
                      Status: {selectedFitting.status}
                    </span>
                  )}
                </div>

                {/* Row 1: Entry, Invoice No, Dated */}
                <div className="form-grid-3" style={{ marginBottom: '1rem' }}>
                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Select Fitting Entry*</legend>
                    <select
                      className="outlined-select"
                      value={selectedBillingId}
                      onChange={(e) => {
                        const found = fittings.find((f) => String(f.id) === e.target.value);
                        if (found) selectEntryForBilling(found);
                      }}
                    >
                      {fittings.map((f) => (
                        <option key={f.id} value={String(f.id)}>
                          {f.fitting_no} — {f.particulars} (Qty: {f.purchased_qty ?? f.quantity}) [{f.status}]
                        </option>
                      ))}
                    </select>
                  </fieldset>

                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Invoice No. (Auto if blank)</legend>
                    <input
                      type="text"
                      className="outlined-input"
                      placeholder="e.g. FB-2026-001"
                      value={billingForm.bill_no}
                      onChange={(e) => handleBillingFieldChange('bill_no', e.target.value)}
                    />
                  </fieldset>

                  <fieldset
                    className="modern-date-fieldset"
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                    onClick={() => openDatePicker(billDatePickerRef)}
                  >
                    <legend className="outlined-legend">Dated</legend>
                    <input
                      type="text"
                      className="outlined-input"
                      value={billingForm.bill_date}
                      onChange={(e) => handleBillingFieldChange('bill_date', e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <input
                      ref={billDatePickerRef}
                      type="date"
                      style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
                      onChange={(e) => {
                        if (e.target.value) {
                          handleBillingFieldChange('bill_date', convertDateToDisplay(e.target.value));
                        }
                      }}
                    />
                    <span className="calendar-icon-badge">
                      <Calendar size={14} />
                    </span>
                  </fieldset>
                </div>

                {/* Row 2: Company GSTIN, Copy Type, Place of Supply, Reverse Charge */}
                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1.2fr 0.8fr', gap: '1rem', marginBottom: '1rem' }}>
                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Company GSTIN</legend>
                    <input
                      type="text"
                      className="outlined-input"
                      placeholder="e.g. 33AABCR1234F1Z5"
                      value={billingForm.company_gstin}
                      onChange={(e) => handleBillingFieldChange('company_gstin', e.target.value.toUpperCase())}
                    />
                  </fieldset>

                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Copy Label</legend>
                    <select
                      className="outlined-select"
                      value={billingForm.copy_type}
                      onChange={(e) => handleBillingFieldChange('copy_type', e.target.value)}
                    >
                      <option value="Original Copy">Original Copy</option>
                      <option value="Duplicate Copy">Duplicate Copy</option>
                      <option value="Triplicate Copy">Triplicate Copy</option>
                    </select>
                  </fieldset>

                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Place of Supply</legend>
                    <input
                      type="text"
                      className="outlined-input"
                      placeholder="Tamilnadu (33)"
                      value={billingForm.place_of_supply}
                      onChange={(e) => handleBillingFieldChange('place_of_supply', e.target.value)}
                    />
                  </fieldset>

                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Reverse Charge</legend>
                    <select
                      className="outlined-select"
                      value={billingForm.reverse_charge}
                      onChange={(e) => handleBillingFieldChange('reverse_charge', e.target.value)}
                    >
                      <option value="N">N</option>
                      <option value="Y">Y</option>
                    </select>
                  </fieldset>
                </div>

                {/* Row 3: GR/RR No, Transport, Vehicle No, Station */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.15rem' }}>
                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">GR/RR No.</legend>
                    <input
                      type="text"
                      className="outlined-input"
                      value={billingForm.gr_rr_no}
                      onChange={(e) => handleBillingFieldChange('gr_rr_no', e.target.value)}
                    />
                  </fieldset>

                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Transport</legend>
                    <input
                      type="text"
                      className="outlined-input"
                      value={billingForm.transport}
                      onChange={(e) => handleBillingFieldChange('transport', e.target.value)}
                    />
                  </fieldset>

                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Vehicle No.</legend>
                    <input
                      type="text"
                      className="outlined-input"
                      value={billingForm.vehicle_no}
                      onChange={(e) => handleBillingFieldChange('vehicle_no', e.target.value)}
                    />
                  </fieldset>

                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Station</legend>
                    <input
                      type="text"
                      className="outlined-input"
                      value={billingForm.station}
                      onChange={(e) => handleBillingFieldChange('station', e.target.value)}
                    />
                  </fieldset>
                </div>

                {/* Billed To Section */}
                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1rem', marginBottom: '0.85rem' }}>
                  <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#475569', marginBottom: '0.75rem' }}>
                    Billed To (Customer)
                  </div>
                  <div className="form-grid-3" style={{ marginBottom: '0.85rem' }}>
                    <CustomerSearchSelect
                      selectedCustomerName={billingForm.customer_name}
                      customerList={customerList}
                      setCustomerList={setCustomerList}
                      onSelectCustomer={(cust) => {
                        const addr = [cust.address, cust.city, cust.state, cust.pincode].filter(Boolean).join(', ');
                        setBillingForm((prev) => ({
                          ...prev,
                          customer_name: cust.name || '',
                          customer_phone: cust.mob || cust.phone || prev.customer_phone,
                          billed_to_address: addr || prev.billed_to_address
                        }));
                      }}
                    />

                    <fieldset className="outlined-fieldset">
                      <legend className="outlined-legend">Customer Phone</legend>
                      <input
                        type="text"
                        className="outlined-input"
                        maxLength={10}
                        placeholder="10-digit mobile no"
                        value={billingForm.customer_phone}
                        onChange={(e) =>
                          handleBillingFieldChange('customer_phone', e.target.value.replace(/\D/g, '').slice(0, 10))
                        }
                      />
                    </fieldset>

                    <fieldset className="outlined-fieldset">
                      <legend className="outlined-legend">Customer GSTIN / UIN</legend>
                      <input
                        type="text"
                        className="outlined-input"
                        placeholder="Optional GSTIN"
                        value={billingForm.billed_to_gstin}
                        onChange={(e) => handleBillingFieldChange('billed_to_gstin', e.target.value.toUpperCase())}
                      />
                    </fieldset>
                  </div>

                  <fieldset className="outlined-fieldset">
                    <legend className="outlined-legend">Billed To Address</legend>
                    <input
                      type="text"
                      className="outlined-input"
                      placeholder="Customer address, city, state, pincode..."
                      value={billingForm.billed_to_address}
                      onChange={(e) => handleBillingFieldChange('billed_to_address', e.target.value)}
                    />
                  </fieldset>
                </div>

                {/* Shipped To Toggle & Optional Fields */}
                <div>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.86rem', color: '#475569', cursor: 'pointer', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={billingForm.shipped_to_same}
                      onChange={(e) => handleBillingFieldChange('shipped_to_same', e.target.checked)}
                    />
                    <span>Shipped to same as Billed to</span>
                  </label>

                  {!billingForm.shipped_to_same && (
                    <div className="form-grid-3" style={{ marginTop: '0.85rem' }}>
                      <fieldset className="outlined-fieldset">
                        <legend className="outlined-legend">Shipped To Name</legend>
                        <input
                          type="text"
                          className="outlined-input"
                          value={billingForm.shipped_to_name}
                          onChange={(e) => handleBillingFieldChange('shipped_to_name', e.target.value)}
                        />
                      </fieldset>
                      <fieldset className="outlined-fieldset">
                        <legend className="outlined-legend">Shipped To Address</legend>
                        <input
                          type="text"
                          className="outlined-input"
                          value={billingForm.shipped_to_address}
                          onChange={(e) => handleBillingFieldChange('shipped_to_address', e.target.value)}
                        />
                      </fieldset>
                      <fieldset className="outlined-fieldset">
                        <legend className="outlined-legend">Shipped To GSTIN / UIN</legend>
                        <input
                          type="text"
                          className="outlined-input"
                          value={billingForm.shipped_to_gstin}
                          onChange={(e) => handleBillingFieldChange('shipped_to_gstin', e.target.value.toUpperCase())}
                        />
                      </fieldset>
                    </div>
                  )}
                </div>
              </div>

              {/* Selected Product & Quantity Control Card */}
              {selectedFitting && (
                <div className="table-card" style={{ padding: '1.35rem 1.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <h3 style={{ fontSize: '1.02rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                        Product & Quantity Verification — {selectedFitting.fitting_no}
                      </h3>
                      <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.2rem' }}>
                        Supplier: <strong>{selectedFitting.supplier_name || '—'}</strong> • Date: {selectedFitting.fitting_date} • Model: {selectedFitting.model || '—'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span className="badge-note-pill" style={{ backgroundColor: '#eef2ff', color: '#4338ca' }}>
                        Purchased Qty: {purchasedQtyForSelected}
                      </span>
                      <span
                        className="badge-note-pill"
                        style={{
                          backgroundColor: currentStockForSelected > 0 ? '#ecfdf5' : '#fef2f2',
                          color: currentStockForSelected > 0 ? '#047857' : '#b91c1c'
                        }}
                      >
                        Available Stock: {currentStockForSelected}
                      </span>
                    </div>
                  </div>

                  {/* Stock Availability / Insufficient Stock Banner */}
                  {qtyValidationError ? (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.55rem',
                      backgroundColor: '#fef2f2',
                      color: '#b91c1c',
                      border: '1px solid #fecaca',
                      borderRadius: '8px',
                      padding: '0.75rem 1rem',
                      marginBottom: '1rem',
                      fontSize: '0.88rem',
                      fontWeight: 600
                    }}>
                      <AlertCircle size={18} style={{ flexShrink: 0 }} />
                      <span>{qtyValidationError}</span>
                    </div>
                  ) : currentStockForSelected > 0 && currentStockForSelected < selectedStockInfo.min_stock_level ? (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.55rem',
                      backgroundColor: '#fffbeb',
                      color: '#b45309',
                      border: '1px solid #fde68a',
                      borderRadius: '8px',
                      padding: '0.75rem 1rem',
                      marginBottom: '1rem',
                      fontSize: '0.88rem',
                      fontWeight: 600
                    }}>
                      <AlertCircle size={18} style={{ flexShrink: 0 }} />
                      <span>
                        Low Stock Alert – Available stock ({currentStockForSelected}) is below minimum level ({selectedStockInfo.min_stock_level}).
                      </span>
                    </div>
                  ) : null}

                  {/* Product Billing Details Table */}
                  <div className="table-responsive" style={{ border: '1px solid #e2e8f0', borderRadius: '8px', marginBottom: '1.15rem' }}>
                    <table className="karoda-table">
                      <thead>
                        <tr>
                          <th>Particulars</th>
                          <th style={{ textAlign: 'right' }}>Available Stock</th>
                          <th style={{ textAlign: 'right' }}>Billing Qty</th>
                          <th style={{ textAlign: 'right' }}>Buy Price (₹)</th>
                          <th style={{ textAlign: 'right' }}>Sell Price (₹)</th>
                          <th style={{ textAlign: 'right' }}>Discount (₹)</th>
                          <th style={{ textAlign: 'right' }}>Selling Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td style={{ fontWeight: 700, color: '#0f172a' }}>{selectedFitting.particulars}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: '#4f46e5' }}>{currentStockForSelected}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: qtyValidationError ? '#b91c1c' : '#047857' }}>
                            {billingTotals.billingQty}
                          </td>
                          <td style={{ textAlign: 'right', color: '#64748b' }}>₹{billingTotals.buyPrice.toFixed(2)}</td>
                          <td style={{ textAlign: 'right' }}>₹{billingTotals.sellPrice.toFixed(2)}</td>
                          <td style={{ textAlign: 'right', color: '#b45309' }}>₹{billingTotals.itemDisc.toFixed(2)}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: '#047857' }}>
                            ₹{billingTotals.sellingAmount.toFixed(2)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Billing Quantity, HSN, Unit & Pricing Inputs */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.8fr 0.7fr 1fr 1fr', gap: '1rem' }}>
                    <div>
                      <fieldset
                        className="outlined-fieldset"
                        style={qtyValidationError ? { borderColor: '#ef4444' } : {}}
                      >
                        <legend className="outlined-legend" style={qtyValidationError ? { color: '#b91c1c' } : {}}>
                          Billing Qty (Max Avail: {maxBillableQtyForSelected})*
                        </legend>
                        <input
                          type="number"
                          min="1"
                          max={maxBillableQtyForSelected}
                          step="any"
                          className="outlined-input"
                          value={billingForm.billing_qty}
                          onChange={(e) => handleBillingFieldChange('billing_qty', e.target.value)}
                        />
                      </fieldset>
                      {qtyValidationError ? (
                        <div style={{ fontSize: '0.78rem', color: '#b91c1c', marginTop: '0.25rem', fontWeight: 600 }}>
                          {qtyValidationError}
                        </div>
                      ) : (
                        <div className="field-subtext">
                          Remaining stock after save: <strong>{Math.max(0, Number((maxBillableQtyForSelected - billingQtyNumber).toFixed(2)))}</strong>
                        </div>
                      )}
                    </div>

                    <fieldset className="outlined-fieldset">
                      <legend className="outlined-legend">HSN/SAC Code</legend>
                      <input
                        type="text"
                        className="outlined-input"
                        value={billingForm.hsn_code}
                        onChange={(e) => handleBillingFieldChange('hsn_code', e.target.value)}
                      />
                    </fieldset>

                    <fieldset className="outlined-fieldset">
                      <legend className="outlined-legend">Unit</legend>
                      <select
                        className="outlined-select"
                        value={billingForm.unit}
                        onChange={(e) => handleBillingFieldChange('unit', e.target.value)}
                      >
                        <option value="Pcs.">Pcs.</option>
                        <option value="Set">Set</option>
                        <option value="Nos.">Nos.</option>
                        <option value="Pair">Pair</option>
                      </select>
                    </fieldset>

                    <fieldset className="outlined-fieldset">
                      <legend className="outlined-legend">Sell Price (₹)</legend>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className="outlined-input"
                        value={billingForm.sell_price}
                        onChange={(e) => handleBillingFieldChange('sell_price', e.target.value)}
                      />
                    </fieldset>

                    <fieldset className="outlined-fieldset">
                      <legend className="outlined-legend">Discount (₹)</legend>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className="outlined-input"
                        value={billingForm.discount}
                        onChange={(e) => handleBillingFieldChange('discount', e.target.value)}
                      />
                    </fieldset>
                  </div>
                </div>
              )}

              {/* Payment Controls & Totals Summary */}
              {selectedFitting && (
                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.5rem', alignItems: 'start' }}>
                  <div className="table-card" style={{ padding: '1.35rem 1.5rem' }}>
                    <h4 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0f172a', marginBottom: '1rem' }}>
                      Payment & Tax Options
                    </h4>

                    <div className="form-grid-3" style={{ marginBottom: '1rem' }}>
                      <fieldset className="outlined-fieldset">
                        <legend className="outlined-legend">Payment Mode</legend>
                        <select
                          className="outlined-select"
                          value={billingForm.payment_mode}
                          onChange={(e) => handleBillingFieldChange('payment_mode', e.target.value)}
                        >
                          <option value="CASH">CASH</option>
                          <option value="UPI">UPI / GPay / PhonePe</option>
                          <option value="CARD">DEBIT / CREDIT CARD</option>
                          <option value="NET BANKING">NET BANKING / NEFT</option>
                          <option value="CHEQUE">CHEQUE</option>
                        </select>
                      </fieldset>

                      <fieldset className="outlined-fieldset">
                        <legend className="outlined-legend">Tax Type</legend>
                        <select
                          className="outlined-select"
                          value={billingForm.tax_type}
                          onChange={(e) => handleBillingFieldChange('tax_type', e.target.value)}
                        >
                          <option value="IGST">IGST</option>
                          <option value="CGST + SGST">CGST + SGST</option>
                        </select>
                      </fieldset>

                      <fieldset className="outlined-fieldset">
                        <legend className="outlined-legend">GST (%)</legend>
                        <select
                          className="outlined-select"
                          value={billingForm.gst_percent}
                          onChange={(e) => handleBillingFieldChange('gst_percent', e.target.value)}
                        >
                          <option value="0">0% (No GST)</option>
                          <option value="5">5% GST</option>
                          <option value="12">12% GST</option>
                          <option value="18">18% GST</option>
                          <option value="28">28% GST</option>
                        </select>
                      </fieldset>
                    </div>

                    <div className="form-grid">
                      <fieldset className="outlined-fieldset">
                        <legend className="outlined-legend">Additional Discount (₹)</legend>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className="outlined-input"
                          value={billingForm.extra_discount}
                          onChange={(e) => handleBillingFieldChange('extra_discount', e.target.value)}
                        />
                      </fieldset>

                      <fieldset className="outlined-fieldset">
                        <legend className="outlined-legend">Paid Amount (₹)</legend>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className="outlined-input"
                          value={billingForm.paid_amount}
                          onChange={(e) => handleBillingFieldChange('paid_amount', e.target.value)}
                        />
                      </fieldset>
                    </div>
                  </div>

                  {/* Bill Totals Card */}
                  <div className="table-card" style={{ padding: '1.35rem 1.5rem' }}>
                    <h4 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0f172a', marginBottom: '1rem' }}>
                      Bill Summary
                    </h4>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.9rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                        <span>Available Stock / Billing Qty</span>
                        <strong>{maxBillableQtyForSelected} / {billingTotals.billingQty}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#4f46e5', fontWeight: 600 }}>
                        <span>Remaining Stock After Bill</span>
                        <strong>{Math.max(0, Number((maxBillableQtyForSelected - billingTotals.billingQty).toFixed(2)))}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                        <span>Gross Selling ({billingTotals.billingQty} × ₹{billingTotals.sellPrice.toFixed(2)})</span>
                        <span>₹{billingTotals.grossSell.toFixed(2)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#b45309' }}>
                        <span>Discount</span>
                        <span>- ₹{billingTotals.itemDisc.toFixed(2)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, color: '#0f172a' }}>
                        <span>Selling Amount</span>
                        <span>₹{billingTotals.sellingAmount.toFixed(2)}</span>
                      </div>
                      {billingTotals.extraDisc > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#b45309' }}>
                          <span>Additional Discount</span>
                          <span>- ₹{billingTotals.extraDisc.toFixed(2)}</span>
                        </div>
                      )}
                      {billingTotals.gstPct > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                          <span>GST ({billingTotals.gstPct}%)</span>
                          <span>+ ₹{billingTotals.taxAmount.toFixed(2)}</span>
                        </div>
                      )}

                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '0.75rem 0',
                        margin: '0.35rem 0',
                        borderTop: '2px solid #e2e8f0',
                        borderBottom: '2px solid #e2e8f0',
                        fontSize: '1.15rem',
                        fontWeight: 800,
                        color: '#047857'
                      }}>
                        <span>Grand Total</span>
                        <span>₹{billingTotals.grandTotal.toFixed(2)}</span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#0f172a', fontWeight: 600 }}>
                        <span>Paid Amount</span>
                        <span>₹{billingTotals.paidAmount.toFixed(2)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: billingTotals.balanceAmount > 0 ? '#b91c1c' : '#64748b', fontWeight: 600 }}>
                        <span>Balance Due</span>
                        <span>₹{billingTotals.balanceAmount.toFixed(2)}</span>
                      </div>

                      <div style={{
                        marginTop: '0.35rem',
                        padding: '0.55rem 0.75rem',
                        borderRadius: '6px',
                        backgroundColor: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.82rem',
                        color: '#475569'
                      }}>
                        <span>Purchase Cost: ₹{billingTotals.purchaseCost.toFixed(2)}</span>
                        <strong style={{ color: billingTotals.profitMargin >= 0 ? '#047857' : '#b91c1c' }}>
                          Margin: ₹{billingTotals.profitMargin.toFixed(2)}
                        </strong>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-save-pill"
                        disabled={loading || Boolean(qtyValidationError)}
                        onClick={handleGenerateBill}
                        style={{
                          flex: 1,
                          padding: '0.6rem 1.2rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.45rem',
                          opacity: qtyValidationError ? 0.6 : 1
                        }}
                      >
                        <Receipt size={16} />
                        {selectedFitting.status === 'Billed' ? 'Update Bill' : 'Generate Bill'}
                      </button>
                      <button
                        type="button"
                        className="btn-save-pill"
                        disabled={Boolean(qtyValidationError)}
                        onClick={() => setShowPrintPreviewModal(true)}
                        style={{
                          flex: 1,
                          padding: '0.6rem 1.2rem',
                          backgroundColor: '#0f172a',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.45rem',
                          opacity: qtyValidationError ? 0.6 : 1
                        }}
                      >
                        <Printer size={16} />
                        Print Bill
                      </button>
                      {selectedFitting.status === 'Billed' && (
                        <button
                          type="button"
                          className="btn-clear-link"
                          disabled={loading}
                          onClick={() => handleCancelBill(selectedFitting)}
                          style={{
                            width: '100%',
                            padding: '0.45rem',
                            color: '#b91c1c',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.35rem'
                          }}
                        >
                          <RotateCcw size={14} />
                          Cancel Saved Bill & Restore Stock
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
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

      {/* View Fitting Detail Modal */}
      {viewingFitting && (
        <div className="modal-overlay" onClick={() => setViewingFitting(null)}>
          <div
            className="printable-receipt-card"
            style={{ maxWidth: '640px', width: '100%', background: '#ffffff', borderRadius: '10px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.9rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#0f172a' }}>
                  Fitting Details — {viewingFitting.fitting_no}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  Date: {viewingFitting.fitting_date} • Status: {viewingFitting.status}
                </div>
              </div>
              <button type="button" className="btn-icon-circle" onClick={() => setViewingFitting(null)}>
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', maxHeight: '72vh', overflowY: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', fontSize: '0.9rem' }}>
                <div><span style={{ color: '#64748b' }}>Supplier Name:</span> <strong>{viewingFitting.supplier_name || '—'}</strong></div>
                <div><span style={{ color: '#64748b' }}>Phone Number:</span> <strong>{viewingFitting.phone_number || viewingFitting.customer_phone || '—'}</strong></div>
                <div><span style={{ color: '#64748b' }}>Model:</span> <strong>{viewingFitting.model || viewingFitting.vehicle_model || '—'}</strong></div>
                <div><span style={{ color: '#64748b' }}>Part Name:</span> <strong>{viewingFitting.particulars || '—'}</strong></div>
                <div><span style={{ color: '#64748b' }}>Purchased Qty:</span> <strong>{viewingFitting.purchased_qty ?? viewingFitting.quantity}</strong></div>
                <div><span style={{ color: '#64748b' }}>Billed Qty:</span> <strong>{viewingFitting.billed_qty || 0}</strong></div>
                <div><span style={{ color: '#64748b' }}>Buy Price:</span> <strong>₹{Number(viewingFitting.buy_price || 0).toFixed(2)}</strong></div>
                <div><span style={{ color: '#64748b' }}>Sell Price:</span> <strong>₹{Number(viewingFitting.sell_price || 0).toFixed(2)}</strong></div>
                <div><span style={{ color: '#64748b' }}>Total Buy Price:</span> <strong>₹{computeFittingPriceTotals(viewingFitting).totalBuyPrice.toFixed(2)}</strong></div>
                <div><span style={{ color: '#64748b' }}>Total Sell Price:</span> <strong style={{ color: '#047857' }}>₹{computeFittingPriceTotals(viewingFitting).totalSellPrice.toFixed(2)}</strong></div>
                <div><span style={{ color: '#64748b' }}>Discount:</span> <strong>₹{Number(viewingFitting.discount || 0).toFixed(2)}</strong></div>
                <div><span style={{ color: '#64748b' }}>Purchase Cost:</span> <strong>₹{Number(viewingFitting.purchase_amount || 0).toFixed(2)}</strong></div>
                <div><span style={{ color: '#64748b' }}>Amount:</span> <strong style={{ color: '#047857' }}>₹{Number(viewingFitting.amount || 0).toFixed(2)}</strong></div>
                {viewingFitting.bill_no && (
                  <div><span style={{ color: '#64748b' }}>Bill No:</span> <strong>{viewingFitting.bill_no}</strong></div>
                )}
              </div>

              {viewingFitting.notes && (
                <div style={{ padding: '0.65rem 0.85rem', background: '#f8fafc', borderRadius: '6px', fontSize: '0.86rem', color: '#334155' }}>
                  <strong>Notes:</strong> {viewingFitting.notes}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  className="btn-clear-link"
                  onClick={() => {
                    const target = viewingFitting;
                    setViewingFitting(null);
                    handleEditFitting(target);
                  }}
                >
                  Edit Entry
                </button>
                <button
                  type="button"
                  className="btn-save-pill"
                  style={{ padding: '0.5rem 1.35rem', fontSize: '0.88rem' }}
                  onClick={() => handleOpenInBilling(viewingFitting)}
                >
                  Open in Billing
                </button>
              </div>
            </div>
          </div>

          {/* Product Stock & Minimum Threshold Alerts Card */}
          {fittingStocks.length > 0 && (
            <div className="table-card" style={{ marginTop: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.95rem 1.25rem', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', flexWrap: 'wrap', gap: '0.75rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                  Product Stock Availability & Alerts
                </h3>
                <span className="badge-note-pill">{fittingStocks.length} products tracked</span>
              </div>
              <div className="table-responsive">
                <table className="karoda-table">
                  <thead>
                    <tr>
                      <th>PRODUCT (PART NAME)</th>
                      <th style={{ textAlign: 'right' }}>TOTAL PURCHASED</th>
                      <th style={{ textAlign: 'right' }}>TOTAL BILLED</th>
                      <th style={{ textAlign: 'right' }}>AVAILABLE STOCK</th>
                      <th style={{ textAlign: 'right' }}>MIN STOCK LEVEL</th>
                      <th>ALERT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fittingStocks.map((st) => {
                      const isOut = Number(st.available_qty) <= 0;
                      const isLow = !isOut && Number(st.available_qty) < Number(st.min_stock_level ?? 5);
                      return (
                        <tr key={st.id || st.particulars_key}>
                          <td style={{ fontWeight: 600 }}>{st.particulars}</td>
                          <td style={{ textAlign: 'right' }}>{st.total_purchased}</td>
                          <td style={{ textAlign: 'right', color: '#64748b' }}>{st.total_billed}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: isOut ? '#b91c1c' : isLow ? '#d97706' : '#047857' }}>
                            {st.available_qty}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={minStockDrafts[st.id] ?? String(st.min_stock_level ?? 5)}
                                onChange={(e) => setMinStockDrafts((prev) => ({ ...prev, [st.id]: e.target.value }))}
                                style={{
                                  width: '68px',
                                  padding: '0.25rem 0.45rem',
                                  border: '1px solid #cbd5e1',
                                  borderRadius: '6px',
                                  textAlign: 'right',
                                  fontSize: '0.84rem'
                                }}
                              />
                              <button
                                type="button"
                                className="btn-clear-link"
                                style={{ fontSize: '0.78rem' }}
                                onClick={() => handleUpdateMinStock(st)}
                              >
                                Set
                              </button>
                            </div>
                          </td>
                          <td>
                            <span
                              className="badge-note-pill"
                              style={{
                                backgroundColor: isOut ? '#fef2f2' : isLow ? '#fffbeb' : '#ecfdf5',
                                color: isOut ? '#b91c1c' : isLow ? '#b45309' : '#047857',
                                border: `1px solid ${isOut ? '#fecaca' : isLow ? '#fde68a' : '#a7f3d0'}`
                              }}
                            >
                              {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Printable Bill Modal */}
      {showPrintPreviewModal && selectedFitting && (
        <div className="modal-overlay" onClick={() => setShowPrintPreviewModal(false)}>
          <div
            className="printable-receipt-card"
            style={{ maxWidth: '860px', width: '100%', background: '#f8fafc', borderRadius: '10px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="no-print"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.75rem 1.25rem',
                borderBottom: '1px solid #e2e8f0',
                background: '#fff',
                borderTopLeftRadius: '10px',
                borderTopRightRadius: '10px'
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>
                Fitting Bill Preview — {billingForm.bill_no || selectedFitting.bill_no || selectedFitting.fitting_no}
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
                <button type="button" className="btn-icon-circle" onClick={() => setShowPrintPreviewModal(false)}>
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="modal-print-body fitting-print-preview-scroll">
              <FittingBillPrint
                data={{
                  ...selectedFitting,
                  customer_name: billingForm.customer_name || 'Walk-in Customer',
                  customer_phone: billingForm.customer_phone || selectedFitting.phone_number,
                  vehicle_model: billingForm.vehicle_model || selectedFitting.model
                }}
                billing={{
                  ...billingForm,
                  shipped_to_name: billingForm.shipped_to_same
                    ? (billingForm.customer_name || 'Walk-in Customer')
                    : (billingForm.shipped_to_name || billingForm.customer_name || 'Walk-in Customer'),
                  shipped_to_address: billingForm.shipped_to_same
                    ? billingForm.billed_to_address
                    : billingForm.shipped_to_address,
                  shipped_to_gstin: billingForm.shipped_to_same
                    ? billingForm.billed_to_gstin
                    : billingForm.shipped_to_gstin
                }}
              />
            </div>
          </div>
        </div>
      )}
      {printingStock && (
        <div className="print-only">
          <FittingStockPrintLayout
            groupedStocks={groupedAllFittingStocks}
            totalAvailableStock={totalAvailableStockAll}
            totalItems={fittingStocks.length}
          />
        </div>
      )}
    </div>
  );
};
