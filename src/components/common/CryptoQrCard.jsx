import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check, QrCode, AlertTriangle } from 'lucide-react';

export function isConfiguredWalletAddress(address) {
  const val = String(address || '').trim();
  return Boolean(val) && !val.startsWith('CONFIGURE_ADMIN_');
}

export default function CryptoQrCard({ asset, compact = false }) {
  const [copied, setCopied] = useState(false);
  if (!asset) return null;

  const configured = isConfiguredWalletAddress(asset.walletAddress);

  function handleCopy() {
    if (!configured) return;
    navigator.clipboard?.writeText(asset.walletAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-neutral-50 border border-neutral-200 flex flex-col items-center text-center space-y-3 min-w-0">
      <div className="w-full flex items-center justify-between gap-2 text-left">
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#111111] truncate">
            {asset.symbol} Deposit
          </p>
          <p className="text-xs text-neutral-500 truncate">Network: {asset.network}</p>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-neutral-200 text-[11px] font-semibold text-[#111111] shrink-0">
          <QrCode className="w-3 h-3 text-[#E82127]" />
          {asset.symbol}
        </span>
      </div>

      {configured ? (
        <div className="p-3 bg-white rounded-2xl border border-neutral-200 shadow-xs inline-flex items-center justify-center">
          {asset.qrCodeUrl ? (
            <img
              src={asset.qrCodeUrl}
              alt={`${asset.symbol} deposit QR code`}
              className={compact ? 'w-36 h-36 object-contain' : 'w-44 h-44 object-contain'}
            />
          ) : (
            <QRCodeSVG
              value={asset.walletAddress}
              size={compact ? 144 : 176}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#111111"
            />
          )}
        </div>
      ) : (
        <div className="w-full py-6 px-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-col items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-700" />
          <p>
            Wallet address pending configuration by Administrator in{' '}
            <strong>Admin Console → Crypto Configuration</strong>.
          </p>
        </div>
      )}

      <div className="w-full space-y-1.5 text-left">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Wallet Address
          </span>
          {configured && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#E82127] hover:underline cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Address'}
            </button>
          )}
        </div>
        <p className="font-mono text-xs bg-white p-2.5 rounded-xl border border-neutral-200 break-all text-[#111111]">
          {configured ? asset.walletAddress : 'Not configured yet'}
        </p>
      </div>

      {asset.instructions && (
        <p className="text-xs text-neutral-600 leading-relaxed text-left w-full">
          {asset.instructions}
        </p>
      )}
    </div>
  );
}
