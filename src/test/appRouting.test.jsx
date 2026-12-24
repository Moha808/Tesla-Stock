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
    vi.spyOn(platformService, 'subscribeCryptoAssets').mockImplementation((cb) => {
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
        manualTransactions: [],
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
        manualTransactions: [],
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
    expect(screen.queryByText(/Institutional Audit Controls/i)).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /^Login$/i }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/TSLA Mobility Liquidity Reserve \(60D\)/i)).toBeInTheDocument();
    expect(screen.getByText(/TSLA Institutional Capital Note \(365D\)/i)).toBeInTheDocument();

    const toggleButtons = screen.getAllByRole('button', { name: /Switch to dark mode/i });
    fireEvent.click(toggleButtons[0]);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('voltedge_theme_v1')).toBe('dark');

    const lightButtons = screen.getAllByRole('button', { name: /Switch to light mode/i });
    fireEvent.click(lightButtons[0]);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  }, 15000);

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

  it('displays BTC and USDT QR deposit cards on user deposit page without ETH', async () => {
    activeUser = {
      uid: 'u3',
      email: 'qr@example.com',
      fullName: 'QR Investor',
      role: 'user',
      accountStatus: 'active',
      emailVerified: true,
    };
    vi.spyOn(platformService, 'subscribeCryptoAssets').mockImplementation((cb) => {
      cb([
        {
          assetId: 'btc_mainnet',
          symbol: 'BTC',
          name: 'Bitcoin',
          network: 'BTC (Bitcoin Mainnet)',
          walletAddress: 'bc1qexamplewalletaddress000000000000',
          enabled: true,
        },
        {
          assetId: 'usdt_trc20',
          symbol: 'USDT',
          name: 'Tether USD',
          network: 'TRON (TRC20)',
          walletAddress: 'TExampleTrc20WalletAddress000000000',
          enabled: true,
        },
        {
          assetId: 'eth_erc20',
          symbol: 'ETH',
          name: 'Ethereum',
          network: 'Ethereum ERC-20',
          walletAddress: '0xExampleEthAddress',
          enabled: true,
        },
      ]);
      return () => {};
    });

    window.history.pushState({}, '', '/dashboard/deposit');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Scan QR Code to Deposit \(BTC \/ USDT\)/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText(/BTC Deposit/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/USDT Deposit/i)).toBeInTheDocument();
    expect(screen.queryByText(/ETH Deposit/i)).not.toBeInTheDocument();
  });

  it('renders updated About page content cleanly', async () => {
    window.history.pushState({}, '', '/about');
    render(<App />);
    await waitFor(() => {
      expect(
        screen.getByText(/address financial instability around the world/i)
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText(/real estate management and investment company/i)
    ).toBeInTheDocument();
  });

  it('navigates from Admin Overview Review Deposits & Review Withdrawals buttons and opens review modals', async () => {
    activeUser = {
      uid: 'a1',
      email: 'admin@example.com',
      fullName: 'Admin User',
      role: 'admin',
      accountStatus: 'active',
      emailVerified: true,
    };
    vi.spyOn(platformService, 'subscribeAdminDashboard').mockImplementation((cb) => {
      cb({
        users: [],
        investmentProducts: [],
        investments: [],
        deposits: [
          {
            depositId: 'dep_1',
            userId: 'u1',
            userEmail: 'investor@example.com',
            asset: 'USDT',
            network: 'TRON (TRC20)',
            amount: 500,
            transactionHash: '0x1234567890abcdef1234567890abcdef',
            status: 'pending',
            createdAt: '2026-12-20T00:00:00.000Z',
          },
        ],
        withdrawals: [
          {
            withdrawalId: 'wd_1',
            userId: 'u1',
            userEmail: 'investor@example.com',
            asset: 'BTC',
            network: 'BTC (Bitcoin Mainnet)',
            amount: 250,
            destinationAddress: 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
            status: 'pending',
            createdAt: '2026-12-20T00:00:00.000Z',
          },
        ],
        transactions: [],
        manualTransactions: [],
        cryptoSettings: [],
        auditLogs: [],
        supportTickets: [],
        platformConfig: { catalogSeeded: true },
      });
      return () => {};
    });

    window.history.pushState({}, '', '/admin');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole('link', { name: /Review Deposits \(1\)/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('link', { name: /Review Deposits \(1\)/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Deposit Management/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /^Verify$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Approve & Credit Ledger/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));

    fireEvent.click(screen.getAllByRole('link', { name: /Withdrawal Management/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Withdrawal Management/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /^Manage$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Approve & Mark Paid Outside Site/i)).toBeInTheDocument();
    });
  });

  it('verifies and completes password reset on /reset-password and pre-fills Forgot Password from /admin/login', async () => {
    window.history.pushState({}, '', '/admin/login');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Administrator Sign In/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('admin@yourdomain.com'), {
      target: { value: 'admin@example.com' },
    });
    fireEvent.click(screen.getByRole('link', { name: /Forgot password\?/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue('admin@example.com')).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: /Back to Sign In/i })).toHaveAttribute(
      'href',
      '/admin/login'
    );

    const verifySpy = vi
      .spyOn(platformService, 'verifyResetCode')
      .mockResolvedValue('admin@example.com');
    const confirmSpy = vi
      .spyOn(platformService, 'confirmPasswordResetCode')
      .mockResolvedValue({ updated: true });

    window.history.pushState({}, '', '/reset-password?oobCode=sample-oob-123');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Set New Password/i)).toBeInTheDocument();
      expect(screen.getByText('admin@example.com')).toBeInTheDocument();
    });

    const pwInputs = screen.getAllByPlaceholderText(/Min 6 characters|Repeat new password/i);
    fireEvent.change(pwInputs[0], { target: { value: 'NewStrongPass99' } });
    fireEvent.change(pwInputs[1], { target: { value: 'NewStrongPass99' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith('sample-oob-123');
      expect(confirmSpy).toHaveBeenCalledWith('sample-oob-123', 'NewStrongPass99');
      expect(screen.getByText(/Your password has been updated/i)).toBeInTheDocument();
    });
  });

  it('shows Deposit Successful banner on investor dashboard when an approved deposit exists', async () => {
    activeUser = {
      uid: 'u4',
      email: 'funded@example.com',
      fullName: 'Funded Investor',
      role: 'user',
      accountStatus: 'active',
      emailVerified: true,
      availableBalance: 5000,
    };
    vi.spyOn(platformService, 'subscribeUserDashboard').mockImplementation((cb) => {
      cb({
        profile: activeUser,
        investments: [],
        deposits: [
          {
            depositId: 'dep_ok_1',
            asset: 'USDT',
            amount: 5000,
            status: 'approved',
            verificationNotes: 'WhatsApp verified',
            reviewedAt: '2026-12-20T12:00:00.000Z',
            createdAt: '2026-12-20T11:55:00.000Z',
          },
        ],
        withdrawals: [],
        transactions: [],
        manualTransactions: [],
        supportTickets: [],
      });
      return () => {};
    });

    window.history.pushState({}, '', '/dashboard');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Deposit Successful — \$5,000\.00 Credited/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Dismiss deposit notification/i }));
    await waitFor(() => {
      expect(screen.queryByText(/Deposit Successful — \$5,000\.00 Credited/i)).not.toBeInTheDocument();
    });
  });

  it('supports Admin adding manual BTC/USDT transaction history and User viewing it', async () => {
    const saveSpy = vi
      .spyOn(platformService, 'adminSaveManualTransaction')
      .mockResolvedValue({
        recordId: 'mtx_1',
        userId: 'u9',
        transactionDate: '2026-12-21',
        amount: 0.25,
        currency: 'BTC',
        source: 'admin_manual',
      });

    activeUser = {
      uid: 'a1',
      email: 'admin@example.com',
      fullName: 'Admin User',
      role: 'admin',
      accountStatus: 'active',
      emailVerified: true,
    };

    vi.spyOn(platformService, 'subscribeAdminDashboard').mockImplementation((cb) => {
      cb({
        users: [{ uid: 'u9', email: 'client@example.com', fullName: 'Client Nine', role: 'user' }],
        investmentProducts: [],
        investments: [],
        deposits: [],
        withdrawals: [],
        transactions: [],
        manualTransactions: [],
        cryptoSettings: [],
        auditLogs: [],
        supportTickets: [],
        platformConfig: { catalogSeeded: true },
      });
      return () => {};
    });

    window.history.pushState({}, '', '/admin/manual-transactions');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Manual Transaction History/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Add Transaction History/i }));
    await waitFor(() => {
      expect(screen.getByText(/Add Transaction Record/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/0\.50 or 1000/i), {
      target: { value: '0.25' },
    });
    fireEvent.change(screen.getByDisplayValue('USDT'), {
      target: { value: 'BTC' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Transaction/i }));

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          targetUid: 'u9',
          amount: 0.25,
          currency: 'BTC',
          source: 'admin_manual',
        })
      );
    });

    // Now verify user dashboard displays synced manual history
    activeUser = {
      uid: 'u9',
      email: 'client@example.com',
      fullName: 'Client Nine',
      role: 'user',
      accountStatus: 'active',
      emailVerified: true,
    };
    vi.spyOn(platformService, 'subscribeUserDashboard').mockImplementation((cb) => {
      cb({
        profile: activeUser,
        investments: [],
        deposits: [],
        withdrawals: [],
        transactions: [],
        manualTransactions: [
          {
            recordId: 'mtx_1',
            userId: 'u9',
            transactionDate: '2026-12-21',
            amount: 0.25,
            currency: 'BTC',
            description: 'Admin-verified record',
            source: 'admin_manual',
          },
        ],
        supportTickets: [],
      });
      return () => {};
    });

    window.history.pushState({}, '', '/dashboard/manual-transactions');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Recorded Manual Transactions/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Upload Transaction History \(CSV or PDF\)/i)).not.toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '2026-12-21' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '0.25' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'BTC' })).toBeInTheDocument();
  });

  it('allows Admin to edit Available Balance and Total Approved Deposits on /admin/users', async () => {
    const updateBalancesSpy = vi
      .spyOn(platformService, 'adminUpdateUserBalances')
      .mockResolvedValue({
        targetUid: 'u10',
        availableBalance: 4500,
        totalAccountBalance: 5200,
        totalDeposited: 6000,
      });

    activeUser = {
      uid: 'a1',
      email: 'admin@example.com',
      fullName: 'Admin User',
      role: 'admin',
      accountStatus: 'active',
      emailVerified: true,
    };

    vi.spyOn(platformService, 'subscribeAdminDashboard').mockImplementation((cb) => {
      cb({
        users: [
          {
            uid: 'u10',
            email: 'editme@example.com',
            fullName: 'Editable Investor',
            role: 'user',
            accountStatus: 'active',
            availableBalance: 1200,
            totalDeposited: 1500,
            activeInvestmentValue: 300,
          },
        ],
        investmentProducts: [],
        investments: [],
        deposits: [],
        withdrawals: [],
        transactions: [],
        manualTransactions: [],
        cryptoSettings: [],
        auditLogs: [],
        supportTickets: [],
        platformConfig: { catalogSeeded: true },
      });
      return () => {};
    });

    window.history.pushState({}, '', '/admin/users');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Credit \/ Manage/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Credit \/ Manage/i }));
    await waitFor(() => {
      expect(
        screen.getByText(
          /Edit Available Balance, Total Account Balance & Total Approved Deposits/i
        )
      ).toBeInTheDocument();
    });

    const balanceInputs = screen.getAllByPlaceholderText('0.00');
    fireEvent.change(balanceInputs[0], { target: { value: '4500' } });
    fireEvent.change(balanceInputs[1], { target: { value: '5200' } });
    fireEvent.change(balanceInputs[2], { target: { value: '6000' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Balance & Deposit Totals/i }));

    await waitFor(() => {
      expect(updateBalancesSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          targetUid: 'u10',
          availableBalance: 4500,
          totalAccountBalance: '5200',
          totalDeposited: 6000,
        })
      );
      expect(
        screen.getAllByText(/Total Account Balance set to \$5,200\.00/i).length
      ).toBeGreaterThanOrEqual(1);
    });
  });

  it('includes manual transaction history records inside Dashboard Deposit History chart', async () => {
    activeUser = {
      uid: 'u11',
      email: 'chartuser@example.com',
      fullName: 'Chart Investor',
      role: 'user',
      accountStatus: 'active',
      emailVerified: true,
      availableBalance: 2500,
      totalDeposited: 2500,
    };

    vi.spyOn(platformService, 'subscribeUserDashboard').mockImplementation((cb) => {
      cb({
        profile: activeUser,
        investments: [],
        deposits: [],
        withdrawals: [],
        transactions: [],
        manualTransactions: [
          {
            recordId: 'mtx_chart_1',
            userId: 'u11',
            transactionDate: '2026-12-23',
            amount: 2500,
            currency: 'USDT',
            description: 'Manual deposit entry',
            source: 'admin_manual',
          },
        ],
        supportTickets: [],
      });
      return () => {};
    });

    window.history.pushState({}, '', '/dashboard');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Submitted deposits & manual history records/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/No deposit records found\./i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/No completed ledger capital events recorded yet\./i)
    ).not.toBeInTheDocument();
  });
});
