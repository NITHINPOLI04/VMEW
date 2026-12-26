import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { notify } from './utils/notify';
import NotificationHost from './components/Sonner';
import { ConfirmProvider } from './components/ConfirmDialog';
import { useAuthStore } from './stores/authStore';
import AppSkeleton from './components/AppSkeleton';
import NauticalLoader from './components/NauticalLoader';
import { useTemplateStore } from './stores/templateStore';
import { useInvoiceStore } from './stores/invoiceStore';
import { useInventoryStore } from './stores/inventoryStore';
import { useDCStore } from './stores/dcStore';
import { useQuotationStore } from './stores/quotationStore';
import { usePOStore } from './stores/poStore';
import { usePurchaseReportStore } from './stores/purchaseReportStore';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import GenerateBills from './pages/GenerateBills';
import BillLibrary from './pages/BillLibrary';
import Inventory from './pages/Inventory';
import Companies from './pages/Companies';
import TemplateSetup from './pages/TemplateSetup';
import InvoicePreview from './pages/InvoicePreview';
import DCPreview from './pages/DCPreview';
import QuotationPreview from './pages/QuotationPreview';
import PurchaseOrderWorkspace from './pages/PurchaseOrderWorkspace';
import PurchaseOrderLibrary from './pages/PurchaseOrderLibrary';
import PurchaseOrderForm from './components/PurchaseOrderForm';
import PurchaseOrderPreview from './pages/PurchaseOrderPreview';
import HsnCalculator from './pages/HsnCalculator';
import Tools from './pages/Tools';
import PurchaseReportLibrary from './pages/PurchaseReportLibrary';
import PurchaseReportForm from './pages/PurchaseReportForm';

// Components
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import ScrollToTop from './components/ScrollToTop';
import ErrorBoundary from './components/ErrorBoundary';

function App() {
  const { isAuthenticated, loading, isInitializing, checkAuth } = useAuthStore();
  const { fetchTemplateData, clearTemplates } = useTemplateStore();
  const { clearInvoices } = useInvoiceStore();
  const { clearInventory } = useInventoryStore();
  const { clearDCs } = useDCStore();
  const { clearQuotations } = useQuotationStore();
  const { clearPOs } = usePOStore();
  const { clearReports } = usePurchaseReportStore();

  // Initialize auth
  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Fetch templates when the user is authenticated
  useEffect(() => {
    if (isAuthenticated) {
      fetchTemplateData();
    }
  }, [isAuthenticated, fetchTemplateData]);

  // Clear ALL stores when the user logs out to prevent data leakage between sessions
  useEffect(() => {
    if (!isAuthenticated) {
      clearInvoices();
      clearInventory();
      clearTemplates();
      clearDCs();
      clearQuotations();
      clearPOs();
      clearReports();
    }
  }, [isAuthenticated, clearInvoices, clearInventory, clearTemplates, clearDCs, clearQuotations, clearPOs, clearReports]);

  // Network status detection
  useEffect(() => {
    const handleNetworkChange = () => {
      notify.network(navigator.onLine);
    };

    handleNetworkChange();

    window.addEventListener('online', handleNetworkChange);
    window.addEventListener('offline', handleNetworkChange);

    return () => {
      window.removeEventListener('online', handleNetworkChange);
      window.removeEventListener('offline', handleNetworkChange);
    };
  }, []);

  // Prevent mouse-wheel scrolling from changing values in focused number inputs across all forms
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement &&
        target.type === 'number' &&
        document.activeElement === target
      ) {
        target.blur();
      }
    };

    document.addEventListener('wheel', handleWheel, { passive: true });
    return () => document.removeEventListener('wheel', handleWheel);
  }, []);

  if (isInitializing) {
    return <AppSkeleton />;
  }

  if (loading) {
    return <NauticalLoader />;
  }

  return (
    <ConfirmProvider>
      <ErrorBoundary>
      <Router>
        <ScrollToTop />
        <Routes>
          <Route path="/login" element={!isAuthenticated ? <Login /> : <Navigate to="/" />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/generate-bills" element={<GenerateBills />} />
              <Route path="/bill-library" element={<BillLibrary />} />
              <Route path="/purchase-order" element={<PurchaseOrderWorkspace />}>
                <Route index element={<PurchaseOrderLibrary />} />
                <Route path="new" element={<PurchaseOrderForm />} />
              </Route>
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/companies" element={<Companies />} />
              <Route path="/tools" element={<Tools />} />
              <Route path="/tools/hsn-calculator" element={<HsnCalculator />} />
              <Route path="/tools/purchase-report" element={<PurchaseReportLibrary />} />
              <Route path="/tools/purchase-report/new" element={<PurchaseReportForm />} />
              <Route path="/tools/purchase-report/edit/:id" element={<PurchaseReportForm />} />
              <Route path="/template-setup" element={<TemplateSetup />} />
              <Route path="/invoice-preview/:id" element={<InvoicePreview />} />
              <Route path="/dc-preview/:id" element={<DCPreview />} />
              <Route path="/quotation-preview/:id" element={<QuotationPreview />} />
              <Route path="/po-preview/:id" element={<PurchaseOrderPreview />} />
            </Route>
          </Route>
        </Routes>
      </Router>
      </ErrorBoundary>

      <NotificationHost />
    </ConfirmProvider>
  );
}

export default App;