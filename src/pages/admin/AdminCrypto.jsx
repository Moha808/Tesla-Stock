import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { platformService } from '../../services/platformService';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

const EMPTY_ASSET = {
  symbol: '',
  name: '',
  network: '',
  walletAddress: '',
  instructions: '',
  enabled: true,
};

export default function AdminCrypto() {
  const [assets, setAssets] = useState([]);
  const [modal, setModal] = useState({ open: false, assetId: null, form: EMPTY_ASSET });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsub = platformService.subscribeAdminDashboard((res) => {
      setAssets(res.cryptoSettings || []);
    });
    return () => unsub();
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await platformService.adminSaveCryptoAsset({
        assetId: modal.assetId,
        payload: modal.form,
      });
      setModal({ open: false, assetId: null, form: EMPTY_ASSET });
    } finally {
      setBusy(false);
    }
  }

  async function toggleEnabled(a) {
    await platformService.adminSaveCryptoAsset({
      assetId: a.assetId,
      payload: { ...a, enabled: !a.enabled },
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111111]">Cryptocurrency Payment Configuration</h1>
          <p className="text-sm text-neutral-600 mt-0.5">
            Configure supported assets, networks, deposit addresses, and compliance instructions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {assets.length === 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await platformService.adminPublishStarterCatalog({ products: false, crypto: true });
                } finally {
                  setBusy(false);
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-[#E82127] text-white text-xs font-semibold hover:bg-[#c81b20] cursor-pointer"
            >
              Load BTC/ETH/USDT Templates
            </button>
          )}
          <button
            type="button"
            onClick={() => setModal({ open: true, assetId: null, form: EMPTY_ASSET })}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-[#E82127] cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Asset
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {assets.map((a) => (
          <div key={a.assetId} className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-lg text-[#111111]">{a.symbol}</span>
              <StatusBadge status={a.enabled ? 'active' : 'inactive'} />
            </div>
            <p className="text-xs font-medium text-neutral-600">
              {a.name} • {a.network}
            </p>
            <p className="font-mono text-xs bg-neutral-50 p-2.5 rounded-lg border border-neutral-200 break-all">
              {a.walletAddress}
            </p>
            <p className="text-xs text-neutral-500 leading-relaxed">{a.instructions}</p>
            <div className="flex items-center gap-3 pt-2 text-xs">
              <button
                type="button"
                onClick={() => setModal({ open: true, assetId: a.assetId, form: a })}
                className="font-semibold text-[#111111] hover:text-[#E82127] cursor-pointer"
              >
                Edit Wallet / Instructions
              </button>
              <button
                type="button"
                onClick={() => toggleEnabled(a)}
                className="font-semibold text-neutral-600 hover:underline cursor-pointer"
              >
                {a.enabled ? 'Disable' : 'Enable'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false, assetId: null, form: EMPTY_ASSET })}
        title={modal.assetId ? 'Edit Crypto Asset' : 'Add Crypto Asset'}
      >
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Symbol</label>
              <input
                type="text"
                required
                value={modal.form.symbol}
                onChange={(e) => setModal((s) => ({ ...s, form: { ...s.form, symbol: e.target.value } }))}
                placeholder="BTC"
                className="w-full p-2.5 rounded-xl border border-neutral-300"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Asset Name</label>
              <input
                type="text"
                required
                value={modal.form.name}
                onChange={(e) => setModal((s) => ({ ...s, form: { ...s.form, name: e.target.value } }))}
                placeholder="Bitcoin"
                className="w-full p-2.5 rounded-xl border border-neutral-300"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Network</label>
            <input
              type="text"
              required
              value={modal.form.network}
              onChange={(e) => setModal((s) => ({ ...s, form: { ...s.form, network: e.target.value } }))}
              placeholder="Bitcoin Mainnet"
              className="w-full p-2.5 rounded-xl border border-neutral-300"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Wallet Address</label>
            <input
              type="text"
              required
              value={modal.form.walletAddress}
              onChange={(e) =>
                setModal((s) => ({ ...s, form: { ...s.form, walletAddress: e.target.value } }))
              }
              className="w-full p-2.5 rounded-xl border border-neutral-300 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Deposit Instructions</label>
            <textarea
              rows={3}
              value={modal.form.instructions}
              onChange={(e) =>
                setModal((s) => ({ ...s, form: { ...s.form, instructions: e.target.value } }))
              }
              className="w-full p-2.5 rounded-xl border border-neutral-300"
            />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={modal.form.enabled}
              onChange={(e) => setModal((s) => ({ ...s, form: { ...s.form, enabled: e.target.checked } }))}
              className="accent-[#E82127]"
            />
            <span>Method Enabled</span>
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#111111] text-white font-semibold hover:bg-[#E82127] cursor-pointer"
          >
            Save Configuration
          </button>
        </form>
      </Modal>
    </div>
  );
}
