import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Layers,
  Briefcase,
  ArrowDownLeft,
  ArrowUpRight,
  ListOrdered,
  TrendingUp,
  User,
  Shield,
  LifeBuoy,
  Users,
  Coins,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import PublicLayout from './layouts/PublicLayout';
import DashboardLayout from './layouts/DashboardLayout';

// Public Pages
import HomePage from './pages/public/HomePage';
import AboutPage from './pages/public/AboutPage';
import PlansPage from './pages/public/PlansPage';
import MarketsPage from './pages/public/MarketsPage';
import ContactPage from './pages/public/ContactPage';
import LegalPage from './pages/public/LegalPage';

// Auth Pages
import LoginPage from './pages/auth/LoginPage';
import AdminLoginPage from './pages/auth/AdminLoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';

// User Dashboard Pages
import DashboardOverview from './pages/dashboard/DashboardOverview';
import DashboardPlans from './pages/dashboard/DashboardPlans';
import MyInvestments from './pages/dashboard/MyInvestments';
import DepositPage from './pages/dashboard/DepositPage';
import WithdrawPage from './pages/dashboard/WithdrawPage';
import TransactionsPage from './pages/dashboard/TransactionsPage';
import ManualTransactionsPage from './pages/dashboard/ManualTransactionsPage';
import DashboardMarketPage from './pages/dashboard/DashboardMarketPage';
import ProfilePage from './pages/dashboard/ProfilePage';
import SecurityPage from './pages/dashboard/SecurityPage';
import SupportPage from './pages/dashboard/SupportPage';

// Admin Pages
import AdminOverview from './pages/admin/AdminOverview';
import AdminUsers from './pages/admin/AdminUsers';
import AdminDeposits from './pages/admin/AdminDeposits';
import AdminWithdrawals from './pages/admin/AdminWithdrawals';
import AdminInvestments from './pages/admin/AdminInvestments';
import AdminMarkets from './pages/admin/AdminMarkets';
import AdminCrypto from './pages/admin/AdminCrypto';
import AdminAuditLogs from './pages/admin/AdminAuditLogs';
import AdminManualTransactions from './pages/admin/AdminManualTransactions';

const USER_NAV = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/plans', label: 'Investment Plans', icon: Layers },
  { to: '/dashboard/investments', label: 'My Investments', icon: Briefcase },
  { to: '/dashboard/deposit', label: 'Deposit', icon: ArrowDownLeft },
  { to: '/dashboard/withdraw', label: 'Withdraw', icon: ArrowUpRight },
  { to: '/dashboard/transactions', label: 'Transactions', icon: ListOrdered },
  { to: '/dashboard/manual-transactions', label: 'Manual History', icon: FileText },
  { to: '/dashboard/markets', label: 'Market Overview', icon: TrendingUp },
  { to: '/dashboard/profile', label: 'Profile', icon: User },
  { to: '/dashboard/security', label: 'Security', icon: Shield },
  { to: '/dashboard/support', label: 'Support', icon: LifeBuoy },
];

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User Management', icon: Users },
  { to: '/admin/deposits', label: 'Deposit Management', icon: ArrowDownLeft },
  { to: '/admin/withdrawals', label: 'Withdrawal Management', icon: ArrowUpRight },
  { to: '/admin/investments', label: 'Investment Management', icon: Layers },
  { to: '/admin/markets', label: 'Market Management', icon: TrendingUp },
  { to: '/admin/crypto', label: 'Crypto Configuration', icon: Coins },
  { to: '/admin/manual-transactions', label: 'Manual Tx History', icon: FileText },
  { to: '/admin/audit-logs', label: 'Reports & Audit Logs', icon: FileSpreadsheet },
  { to: '/admin/security', label: 'Account Security', icon: Shield },
];

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
        <Routes>
          {/* Public Website */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/plans" element={<PlansPage />} />
            <Route path="/markets" element={<MarketsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/legal/:docType" element={<LegalPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<Navigate to="/dashboard" replace />} />
          </Route>

          {/* Investor Dashboard */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute requiredRole="user">
                <DashboardLayout navItems={USER_NAV} portalTitle="Investor Portal" />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardOverview />} />
            <Route path="plans" element={<DashboardPlans />} />
            <Route path="investments" element={<MyInvestments />} />
            <Route path="deposit" element={<DepositPage />} />
            <Route path="withdraw" element={<WithdrawPage />} />
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="manual-transactions" element={<ManualTransactionsPage />} />
            <Route path="markets" element={<DashboardMarketPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="security" element={<SecurityPage />} />
            <Route path="support" element={<SupportPage />} />
          </Route>

          {/* Administrator Console */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute requiredRole="admin" requireVerifiedEmail={false}>
                <DashboardLayout navItems={ADMIN_NAV} portalTitle="Admin Console" isAdminConsole />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminOverview />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="deposits" element={<AdminDeposits />} />
            <Route path="withdrawals" element={<AdminWithdrawals />} />
            <Route path="investments" element={<AdminInvestments />} />
            <Route path="markets" element={<AdminMarkets />} />
            <Route path="crypto" element={<AdminCrypto />} />
            <Route path="manual-transactions" element={<AdminManualTransactions />} />
            <Route path="audit-logs" element={<AdminAuditLogs />} />
            <Route path="security" element={<SecurityPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
