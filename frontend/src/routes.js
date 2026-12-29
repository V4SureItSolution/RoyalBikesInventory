import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { DashboardLayout } from './layouts/DashboardLayout';
import { DirectStock } from './pages/DirectStock';
import { Receipt } from './pages/Receipt';
import { VoucherEntry } from './pages/VoucherEntry';
import { RtnPayment } from './pages/RtnPayment';
import { DeliveryChallan } from './pages/DeliveryChallan';
import { BookingOrder } from './pages/BookingOrder';
import { Fitting } from './pages/Fitting';
import { SupplierRegistration } from './pages/SupplierRegistration';
import { BikeModelsParts } from './pages/BikeModelsParts';
import { Billing } from './pages/Billing';
import { CurrentStockReport } from './pages/CurrentStockReport';
import { DayBookReport } from './pages/DayBookReport';
import { Analytics } from './pages/Analytics';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { DCEntrySingleView } from './pages/DCEntrySingleView';
import { AuthLayout } from './layouts/AuthLayout';
import { ProtectedRoute } from './components/ProtectedRoute';

// Generic Royal Bikes Module View Placeholder
const ModuleView = ({ title }) => (
  <div style={{ padding: '1rem' }}>
    <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a', marginBottom: '1rem' }}>{title}</h2>
    <div className="table-card" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
      {title} records and entry forms.
    </div>
  </div>
);

export const AppRoutes = () => {
  return (
    <Routes>
      {/* Auth Routes */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      {/* Protected App Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<Navigate to="/delivery-challan" replace />} />
          <Route path="/dashboard" element={<Navigate to="/delivery-challan" replace />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/direct-stock" element={<DirectStock />} />
          <Route path="/booking-order" element={<BookingOrder />} />
          <Route path="/booking-order/entry" element={<BookingOrder />} />
          <Route path="/booking-order/view" element={<BookingOrder />} />
          <Route path="/receipt" element={<Receipt />} />
          <Route path="/voucher-entry" element={<VoucherEntry />} />
          <Route path="/rtn-payment" element={<RtnPayment />} />
          <Route path="/delivery-challan" element={<DeliveryChallan />} />
          <Route path="/delivery-challan/entry" element={<DeliveryChallan />} />
          <Route path="/delivery-challan/view" element={<DeliveryChallan />} />
          <Route path="/fitting" element={<Fitting />} />
          <Route path="/fitting/entry" element={<Fitting />} />
          <Route path="/fitting/supplier" element={<SupplierRegistration />} />
          <Route path="/fitting/supplier-registration" element={<SupplierRegistration />} />
          <Route path="/fitting/bike-models" element={<BikeModelsParts />} />
          <Route path="/fitting/view" element={<Fitting />} />
          <Route path="/fitting/billing" element={<Navigate to="/billing/entry" replace />} />
          <Route path="/billing" element={<Billing />} />
          <Route path="/billing/entry" element={<Billing />} />
          <Route path="/billing/view" element={<Billing />} />
          <Route path="/billing/payment-tracking" element={<Billing />} />
          <Route path="/dc-entry-single-view" element={<DCEntrySingleView />} />
          <Route path="/pages/dc-entry-single-view" element={<DCEntrySingleView />} />
          <Route path="/current-stock-report" element={<CurrentStockReport />} />
          <Route path="/mis-report" element={<DayBookReport />} />
          <Route path="/day-book" element={<DayBookReport />} />
          <Route path="/application-settings" element={<ModuleView title="Application Settings" />} />
          <Route path="*" element={<Navigate to="/analytics" replace />} />
        </Route>
      </Route>
    </Routes>
  );
};

export default AppRoutes;
