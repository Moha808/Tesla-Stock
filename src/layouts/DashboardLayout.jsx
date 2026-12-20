import { useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import { Menu, X, LogOut, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BRAND } from '../config/constants';
import ThemeToggle from '../components/common/ThemeToggle';
import Modal from '../components/common/Modal';

export default function DashboardLayout({ navItems, portalTitle = 'Investor Portal' }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function confirmLogout() {
    setLoggingOut(true);
    try {
      const wasAdmin = user?.role === 'admin';
      await logout();
      setLogoutModalOpen(false);
      navigate(wasAdmin ? '/admin/login' : '/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#141414] text-[#111111] dark:text-white border-r border-neutral-200 dark:border-neutral-800 transition-colors">
      <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between shrink-0">
        <Link to="/" onClick={() => setDrawerOpen(false)} className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#E82127] flex items-center justify-center text-white font-bold">
            VE
          </div>
          <div>
            <p className="font-bold text-sm tracking-tight text-[#111111] dark:text-white">
              {BRAND.name}
            </p>
            <p className="text-[10px] uppercase tracking-widest text-neutral-500 dark:text-neutral-400">
              {portalTitle}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-neutral-500 hover:text-[#111111] dark:text-neutral-400 dark:hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1" aria-label="Dashboard navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#E82127] text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10 hover:text-[#111111] dark:hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2 shrink-0">
        <div className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
          <p className="text-xs font-semibold text-[#111111] dark:text-white truncate">
            {user?.fullName || user?.email}
          </p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate font-mono">
            {user?.email}
          </p>
        </div>

        <Link
          to="/"
          onClick={() => setDrawerOpen(false)}
          className="flex items-center justify-between px-3 py-1.5 rounded-lg text-xs text-neutral-600 dark:text-neutral-400 hover:text-[#111111] dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5"
        >
          <span>Public Website</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>

        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            setLogoutModalOpen(true);
          }}
          className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-sm font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-dvh overflow-hidden flex bg-[#F5F5F5] dark:bg-[#0a0a0a]">
      {/* Desktop Sidebar (fixed height, never scrolls with main dashboard) */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 h-full">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{SidebarContent}</div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Scrollable Main Dashboard Column */}
      <div className="flex-1 min-w-0 h-full overflow-y-auto overflow-x-hidden flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#141414]/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800 px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-lg text-[#111111] dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
              aria-label="Open navigation drawer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-bold text-sm text-[#111111] dark:text-white truncate">
              {portalTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline text-xs text-neutral-500 dark:text-neutral-400 truncate max-w-[160px]">
              {user?.fullName || user?.email}
            </span>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              aria-label="Logout"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#111111] dark:bg-[#262626] text-white text-xs font-semibold hover:bg-[#E82127] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto min-w-0">
          <Outlet />
        </main>
      </div>

      {/* Logout Confirmation Modal */}
      <Modal
        open={logoutModalOpen}
        onClose={() => !loggingOut && setLogoutModalOpen(false)}
        title="Confirm Logout"
        maxWidth="max-w-sm"
      >
        <div className="space-y-5 text-sm">
          <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
            Are you sure you want to log out of your <strong className="text-[#111111] dark:text-white">{BRAND.name}</strong> session?
          </p>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => setLogoutModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loggingOut}
              onClick={confirmLogout}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E82127] text-white text-xs font-semibold hover:bg-[#c81b20] disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {loggingOut ? 'Logging out...' : 'Yes, Logout'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
