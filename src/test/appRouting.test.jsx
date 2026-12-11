import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import App from '../App';
import { platformService } from '../services/platformService';

describe('App routing, RBAC, theme toggle, password visibility & logout', () => {
  let activeUser = null;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    activeUser = null;

    vi.restoreAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({ status: 'unavailable', error: 'Mocked offline' }),
      })
    );

    vi.spyOn(platformService, 'subscribeAuth').mockImplementation((cb) => {
      cb(activeUser);
      return () => {};
    });
    vi.spyOn(platformService, 'subscribePublicConfig').mockImplementation((cb) => {
      cb({
        supportEmail: 'support@voltedgecapital.com',
        supportHours: 'Mon–Fri, 08:00–18:00 UTC',
      });
      return () => {};
    });
    vi.spyOn(platformService, 'subscribeInvestmentProducts').mockImplementation((cb) => {
      cb([]);
      return () => {};
    });
    vi.spyOn(platformService, 'subscribeUserDashboard').mockImplementation((cb) => {
      cb({
        profile: activeUser || {},
        investments: [],
        deposits: [],
        withdrawals: [],
        transactions: [],
        supportTickets: [],
      });
      return () => {};
    });
    vi.spyOn(platformService, 'subscribeAdminDashboard').mockImplementation((cb) => {
      cb({
        users: [],
        investmentProducts: [],
        investments: [],
        deposits: [],
        withdrawals: [],
        transactions: [],
        cryptoSettings: [],
        auditLogs: [],
        supportTickets: [],
        platformConfig: {},
      });
      return () => {};
    });
    vi.spyOn(platformService, 'logout').mockImplementation(async () => {
      activeUser = null;
    });
  });

  it('renders Homepage cleanly without demo banners and toggles light/dark mode', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    await waitFor(() => {
      expect(
        screen.getByText(/Disciplined exposure to Tesla-linked market dynamics/i)
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/LOCAL DEMO SANDBOX/i)).not.toBeInTheDocument();

    const toggleButtons = screen.getAllByRole('button', { name: /Switch to dark mode/i });
    fireEvent.click(toggleButtons[0]);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('voltedge_theme_v1')).toBe('dark');

    const lightButtons = screen.getAllByRole('button', { name: /Switch to light mode/i });
    fireEvent.click(lightButtons[0]);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('toggles password visibility on login form and does not show demo credential buttons', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Sign in to your account/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Fill Demo Investor/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Fill Demo Admin/i)).not.toBeInTheDocument();

    const pwInput = screen.getByPlaceholderText('••••••••');
    expect(pwInput).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: /Show password/i }));
    expect(pwInput).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', { name: /Hide password/i }));
    expect(pwInput).toHaveAttribute('type', 'password');
  });

  it('redirects unauthenticated users away from /admin to dedicated /admin/login portal', async () => {
    window.history.pushState({}, '', '/admin');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Administrator Sign In/i)).toBeInTheDocument();
    });
  });

  it('redirects unauthenticated users away from /dashboard to /login', async () => {
    window.history.pushState({}, '', '/dashboard');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Sign in to your account/i)).toBeInTheDocument();
    });
  });

  it('submits forgot-password form cleanly', async () => {
    const spy = vi.spyOn(platformService, 'requestPasswordReset').mockResolvedValue({ sent: true });
    window.history.pushState({}, '', '/forgot-password');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Reset Password/i)).toBeInTheDocument();
    });
    fireEvent.change(screen.getByPlaceholderText('name@example.com'), {
      target: { value: 'investor@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send Reset Instructions/i }));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith('investor@example.com');
      expect(
        screen.getByText(/If an account matches this email, a password reset link has been sent/i)
      ).toBeInTheDocument();
    });
  });

  it('prevents standard users from accessing /admin routes and displays visible Logout buttons', async () => {
    activeUser = {
      uid: 'u1',
      email: 'investor@example.com',
      fullName: 'Investor One',
      role: 'user',
      accountStatus: 'active',
      emailVerified: true,
      availableBalance: 0,
      reservedBalance: 0,
      activeInvestmentValue: 0,
      totalDeposited: 0,
      totalWithdrawn: 0,
      realizedPerformance: 0,
      unrealizedPerformance: 0,
    };
    window.history.pushState({}, '', '/admin');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Portfolio Overview/i)).toBeInTheDocument();
    });

    const logoutButtons = screen.getAllByRole('button', { name: /Logout/i });
    expect(logoutButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(logoutButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Confirm Logout/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Yes, Logout/i }));

    await waitFor(() => {
      expect(screen.getByText(/Sign in to your account/i)).toBeInTheDocument();
    });
  });

  it('allows authenticated administrators into /admin console with visible Logout', async () => {
    activeUser = {
      uid: 'a1',
      email: 'admin@example.com',
      fullName: 'Admin User',
      role: 'admin',
      accountStatus: 'active',
      emailVerified: true,
    };
    window.history.pushState({}, '', '/admin');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Administrator Overview/i)).toBeInTheDocument();
    });
    expect(screen.getAllByRole('button', { name: /Logout/i }).length).toBeGreaterThanOrEqual(1);
  });

  it('allows newly registered users straight into /dashboard without email verification gate', async () => {
    activeUser = {
      uid: 'u2',
      email: 'unverified@example.com',
      fullName: 'New Investor',
      role: 'user',
      accountStatus: 'active',
      emailVerified: false,
      availableBalance: 0,
      reservedBalance: 0,
      activeInvestmentValue: 0,
      totalDeposited: 0,
      totalWithdrawn: 0,
      realizedPerformance: 0,
      unrealizedPerformance: 0,
    };
    window.history.pushState({}, '', '/dashboard');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Portfolio Overview/i)).toBeInTheDocument();
    });
  });
});
