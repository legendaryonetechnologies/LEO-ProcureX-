import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProcureXProvider } from '@/store/ProcureXContext';
import { AppShell } from '@/components/AppShell';
import { DashboardPage } from '@/pages/Dashboard';
import { RequisitionsPage } from '@/pages/RequisitionsPage';
import { SuppliersRfqsPage } from '@/pages/SuppliersRfqsPage';
import { QuoteComparisonPage } from '@/pages/QuoteComparisonPage';
import { OrdersPage } from '@/pages/OrdersPage';
import { ReceiptsPage } from '@/pages/ReceiptsPage';
import { InvoicesLedgerPage } from '@/pages/InvoicesLedgerPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';

export function App() {
  return (
    <ProcureXProvider>
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/requisitions" element={<RequisitionsPage />} />
            <Route path="/suppliers" element={<SuppliersRfqsPage />} />
            <Route path="/comparisons" element={<QuoteComparisonPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/receipts" element={<ReceiptsPage />} />
            <Route path="/invoices" element={<InvoicesLedgerPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </ProcureXProvider>
  );
}

export default App;
