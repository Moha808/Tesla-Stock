import { useEffect, useState } from 'react';
import {
  MessageCircle,
  AlertCircle,
  CheckCircle2,
  Upload,
} from 'lucide-react';
import { platformService } from '../../services/platformService';
import { formatCurrency, formatDateTime, validateProofFile } from '../../services/validation';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/common/StatusBadge';
import CryptoQrCard from '../../components/common/CryptoQrCard';

function formatWhatsappHref(rawNumber, user) {
  const digits = String(rawNumber || '').replace(/[^0-9]/g, '');
  if (!digits) return null;
  const text = encodeURIComponent(
    `Hello Admin, I would like to deposit crypto into my VoltEdge Capital account.\nName: ${
      user?.fullName || ''
    }\nEmail: ${user?.email || ''}\nUser ID: ${user?.uid || ''}\nPlease share the wallet address.`
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export default function DepositPage() {
  const { user } = useAuth();
  const [config, setConfig] = useState(null);
  const [assets, setAssets] = useState([]);
  const [deposits, setDeposits] = useState([]);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [amount, setAmount] = useState('');
  const [transactionHash, setTransactionHash] = useState('');
  const [notes, setNotes] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: '', text: '' });

  useEffect(() => {
    const unsubConfig = platformService.subscribePublicConfig(setConfig);
    const unsubAssets = platformService.subscribeCryptoAssets((assetList) => {
      const supported = (assetList || []).filter(
        (a) => String(a.symbol || '').toUpperCase() !== 'ETH'
      );
      setAssets(supported);
      setSelectedAssetId((prev) =>
        supported.some((a) => a.assetId === prev) ? prev : (supported[0]?.assetId ?? '')
      );
    });
    const unsubDash = platformService.subscribeUserDashboard((dash) => {
      setDeposits(dash.deposits || []);
    });
    return () => {
      unsubConfig();
      unsubAssets();
      unsubDash();
    };
  }, []);

  const selectedAsset = assets.find((a) => a.assetId === selectedAssetId);
  const whatsappUrl = formatWhatsappHref(config?.whatsappNumber, user);

  function handleFileChange(e) {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setProofFile(null);
      return;
    }
    const check = validateProofFile(file);
    if (!check.valid) {
      setStatus({ type: 'error', text: check.error });
      e.target.value = '';
      setProofFile(null);
      return;
    }
    setProofFile(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus({ type: '', text: '' });
    setSubmitting(true);
    try {
      let proofUrl = null;
      if (proofFile) {
        proofUrl = await platformService.uploadDepositProof(proofFile, user.uid);
      }
      const res = await platformService.submitDepositRequest({
        assetId: selectedAssetId,
        amount: Number(amount),
        transactionHash,
        proofUrl,
        notes,
      });
      setStatus({
        type: 'success',
        text: `Deposit request ${res.depositId} submitted (${res.status}). Your balance will update as soon as an administrator verifies the transfer.`,
      });
      setAmount('');
      setTransactionHash('');
      setNotes('');
      setProofFile(null);
    } catch (err) {
      setStatus({ type: 'error', text: err.message || 'Deposit submission failed.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#111111]">Cryptocurrency Deposit</h1>
        <p className="text-sm text-neutral-600 mt-0.5">
          Contact the administrator via WhatsApp to obtain a verified deposit wallet address. Once
          your crypto transfer is confirmed, your dashboard balance updates in real time.
        </p>
      </div>

      {deposits.find((d) => d.status === 'approved') && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          <div>
            <p className="font-bold text-sm">
              Deposit Successful —{' '}
              {formatCurrency(deposits.find((d) => d.status === 'approved').amount)} Credited
            </p>
            <p className="mt-0.5">
              Latest verified deposit ({deposits.find((d) => d.status === 'approved').asset}) was
              credited on{' '}
              {formatDateTime(
                deposits.find((d) => d.status === 'approved').reviewedAt ||
                  deposits.find((d) => d.status === 'approved').createdAt
              )}
              .
            </p>
          </div>
        </div>
      )}

      {/* Primary WhatsApp Deposit Card */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-6 sm:p-8 shadow-xs grid lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp Deposit Desk
          </div>
          <h2 className="text-xl font-bold text-[#111111]">
            Step 1: Request a Wallet Address on WhatsApp
          </h2>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Message the administrator directly on WhatsApp with your account email (
            <span className="font-mono text-[#111111]">{user?.email}</span>). Send your crypto to the
            wallet address provided, and the administrator will verify and credit your available
            balance directly on your dashboard.
          </p>
          {config?.whatsappNumber ? (
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Contact Admin on WhatsApp
              </a>
              <span className="text-xs font-mono text-neutral-600">
                WhatsApp: {config.whatsappNumber}
              </span>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Admin WhatsApp number has not been configured yet. Administrators can set it in{' '}
              <strong>Admin Console → Market &amp; Platform Configuration</strong>, or you may
              contact support at <span className="font-mono">{config?.supportEmail}</span>.
            </div>
          )}
        </div>

        <div className="lg:col-span-5 p-5 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2.5 text-xs text-neutral-700">
          <p className="font-bold text-sm text-[#111111]">How Deposits Work</p>
          <ol className="space-y-2 list-decimal list-inside">
            <li>Contact the administrator on WhatsApp to get the active deposit wallet address.</li>
            <li>Transfer the agreed cryptocurrency amount to that wallet address.</li>
            <li>Share your transaction confirmation with the administrator on WhatsApp.</li>
            <li>The administrator credits your account balance so you can acquire Tesla-linked plans.</li>
          </ol>
        </div>
      </div>

      {/* Direct BTC & USDT QR Code Deposit Section */}
      {assets.length > 0 && (
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 sm:p-8 shadow-xs space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E82127]">
              Supported Deposit Wallets
            </p>
            <h2 className="text-xl font-bold text-[#111111] mt-1">
              Scan QR Code to Deposit (BTC / USDT)
            </h2>
            <p className="text-sm text-neutral-600 mt-1">
              Scan the scannable QR code or copy the wallet address below, then submit your
              transaction hash for verification or confirm with the administrator on WhatsApp.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-6">
            {assets.map((asset) => (
              <CryptoQrCard key={asset.assetId} asset={asset} />
            ))}
          </div>
        </div>
      )}

      {/* Optional On-Site Hash Submission (shown when admin configures on-site crypto wallets) */}
      {assets.length > 0 && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-6 space-y-5"
          >
            <h2 className="text-lg font-bold text-[#111111]">
              Optional: Submit Blockchain Hash for Verification
            </h2>

            {status.text && (
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
                  status.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {status.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{status.text}</span>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Cryptocurrency Asset
                </label>
                <select
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm bg-white"
                >
                  {assets.map((a) => (
                    <option key={a.assetId} value={a.assetId}>
                      {a.symbol} — {a.network}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Intended Amount (USD Equivalent)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="10"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="1000.00"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm"
                />
              </div>
            </div>

            {selectedAsset && (
              <div className="pt-1">
                <CryptoQrCard asset={selectedAsset} compact />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Blockchain Transaction Hash (TxID)
              </label>
              <input
                type="text"
                required
                value={transactionHash}
                onChange={(e) => setTransactionHash(e.target.value)}
                placeholder="Paste BTC or USDT (TRON TRC20) TxID / hash"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 font-mono text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Proof of Payment Receipt (Optional PNG/JPG/PDF, max 5MB)
              </label>
              <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-neutral-300 text-xs text-neutral-600 hover:bg-neutral-50 cursor-pointer">
                <Upload className="w-4 h-4 text-neutral-500" />
                <span>{proofFile ? proofFile.name : 'Choose receipt image or PDF'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Reference Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Sender wallet label or WhatsApp reference"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedAsset}
              className="w-full px-5 py-3 rounded-xl bg-[#111111] text-white text-sm font-semibold hover:bg-[#E82127] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Submitting Request...' : 'Submit Deposit Hash for Verification'}
            </button>
          </form>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-6 space-y-3 text-xs text-neutral-600">
            <h2 className="text-lg font-bold text-[#111111]">Verification Policy</h2>
            <p>• Submitting a screenshot or hash does not automatically credit your account.</p>
            <p>• Duplicate transaction hashes are rejected automatically.</p>
            <p>• All deposits are verified by an administrator before crediting.</p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-200">
          <h2 className="text-base font-bold text-[#111111]">Your Deposit History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Asset</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Reference</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Verification Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {deposits.map((d) => (
                <tr key={d.depositId}>
                  <td className="px-6 py-3.5 text-xs text-neutral-600 whitespace-nowrap">
                    {formatDateTime(d.createdAt)}
                  </td>
                  <td className="px-6 py-3.5 font-medium text-[#111111]">{d.asset}</td>
                  <td className="px-6 py-3.5 font-semibold tabular-nums">{formatCurrency(d.amount)}</td>
                  <td className="px-6 py-3.5 font-mono text-xs text-neutral-500 max-w-[180px] truncate">
                    {d.transactionHash}
                  </td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={d.status} />
                  </td>
                  <td className="px-6 py-3.5 text-xs text-neutral-600">{d.verificationNotes || '—'}</td>
                </tr>
              ))}
              {deposits.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-xs text-neutral-500">
                    No deposits recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
