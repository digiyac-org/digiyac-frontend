import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { fetchApi, formatMinorCurrency, type Coordinates, type PaymentMode } from '@digiyac/shared';
import { CampusMap } from './components/CampusMap';

const DEFAULT_CAMPUS_CENTER: Coordinates = { lat: 6.5179, lng: 3.3967 };

function BackendStatusPill() {
  const [status, setStatus] = useState<'checking' | 'up' | 'offline'>('checking');

  useEffect(() => {
    fetchApi<{ service: string; status: string }>('/api/v1/system/ping')
      .then(() => setStatus('up'))
      .catch(() => setStatus('offline'));
  }, []);

  const pillStyles =
    status === 'up'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : status === 'offline'
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-slate-100 text-slate-600 border-slate-200';

  const label =
    status === 'up' ? 'Java Core Online' : status === 'offline' ? 'Java Core Offline' : 'Checking API';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${pillStyles}`}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === 'up' ? 'bg-emerald-500' : status === 'offline' ? 'bg-amber-500' : 'bg-slate-400'
        }`}
      />
      {label}
    </span>
  );
}

function StudentBookPage() {
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('ESCROW');
  const [pickupLabel, setPickupLabel] = useState('Engineering Block B');
  const [dropoffLabel, setDropoffLabel] = useState('Moremi Hall Gate');
  const [dropoffPin, setDropoffPin] = useState<Coordinates>({ lat: 6.5194, lng: 3.3988 });
  const [itemAmountMinor] = useState(500_000);
  const deliveryFeeMinor = 100_000;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h1 className="text-base font-semibold text-slate-900">Campus Delivery &amp; Escrow</h1>
            <p className="text-xs text-slate-500">Tap the map to drop your exact hostel pin</p>
          </div>
          <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
            Campus #1
          </span>
        </div>

        <CampusMap
          center={DEFAULT_CAMPUS_CENTER}
          pickupPin={DEFAULT_CAMPUS_CENTER}
          dropoffPin={dropoffPin}
          onSelectPin={setDropoffPin}
          heightClass="h-56"
        />

        <p className="mt-2 text-xs text-slate-500 tabular-nums">
          Drop-off pin: {dropoffPin.lat.toFixed(5)}, {dropoffPin.lng.toFixed(5)}
        </p>
      </div>

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Pickup Landmark</label>
          <input
            value={pickupLabel}
            onChange={(e) => setPickupLabel(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Hostel / Drop-off Landmark</label>
          <input
            value={dropoffLabel}
            onChange={(e) => setDropoffLabel(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-900"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setPaymentMode('ESCROW')}
            className={`rounded-xl border p-3 text-left transition ${
              paymentMode === 'ESCROW'
                ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <div className="text-xs font-semibold">Escrow Protected</div>
            <div className="mt-0.5 text-[11px] text-slate-500">Released via 4-digit OTP</div>
          </button>
          <button
            type="button"
            onClick={() => setPaymentMode('PAY_ON_DELIVERY')}
            className={`rounded-xl border p-3 text-left transition ${
              paymentMode === 'PAY_ON_DELIVERY'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <div className="text-xs font-semibold">Pay on Delivery</div>
            <div className={`mt-0.5 text-[11px] ${paymentMode === 'PAY_ON_DELIVERY' ? 'text-slate-300' : 'text-slate-500'}`}>
              Cash or transfer at drop-off
            </div>
          </button>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
          <span className="text-slate-600">
            {paymentMode === 'ESCROW' ? 'Total Escrow (Item + Fee)' : 'Delivery Fee'}
          </span>
          <span className="font-semibold text-slate-900 tabular-nums">
            {formatMinorCurrency(
              paymentMode === 'ESCROW' ? itemAmountMinor + deliveryFeeMinor : deliveryFeeMinor,
              'NGN',
            )}
          </span>
        </div>

        <button
          type="button"
          className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Ping Nearby Student Runners
        </button>
      </div>
    </div>
  );
}

function QuickCheckoutPage() {
  const { code } = useParams();
  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
        WhatsApp Escrow Link • {code}
      </div>
      <h1 className="text-lg font-semibold text-slate-900">10-Second Campus Checkout</h1>
      <p className="text-sm text-slate-600">
        Confirm your WhatsApp number and hostel pin to lock funds in Escrow until you hand over your 4-digit OTP.
      </p>
      <Link
        to="/"
        className="inline-block rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white"
      >
        Back to Campus Map
      </Link>
    </div>
  );
}

function RunnerHubPage() {
  const [online, setOnline] = useState(false);
  const walletMinor = -30_000;
  const debtLimitMinor = 250_000;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <div className="text-xs font-medium text-slate-500">Runner Dispatch Status</div>
          <div className="text-base font-semibold text-slate-900">
            {online ? 'Online — Receiving Campus Pings' : 'Offline — Lecture / Break'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOnline((prev) => !prev)}
          className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition ${
            online ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-slate-900 hover:bg-slate-800'
          }`}
        >
          {online ? 'Go Offline' : 'Go Online'}
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Wallet / Cash-Commission Balance</span>
          <span className="text-xs font-medium text-amber-700">
            Debt Ceiling: {formatMinorCurrency(-debtLimitMinor, 'NGN')}
          </span>
        </div>
        <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
          {formatMinorCurrency(walletMinor, 'NGN')}
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Prepaid/Escrow deliveries automatically offset cash commission owed.
        </p>
      </div>

      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-100/70 p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          Live Dispatch Offer Preview (FE-03)
        </div>
        <div className="mt-2 flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-slate-900">Main Gate → Moremi Hall</div>
            <div className="text-xs text-slate-500">Escrow Prepaid • Est. 7 min walk</div>
          </div>
          <div className="text-right">
            <div className="text-sm font-bold text-emerald-700 tabular-nums">
              +{formatMinorCurrency(80_000, 'NGN')}
            </div>
            <div className="text-[11px] text-slate-500">20s to accept</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AppShell() {
  const location = useLocation();
  const isRunner = location.pathname.startsWith('/runner');

  return (
    <div className="mx-auto min-h-screen max-w-md bg-slate-50 pb-20">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white">
            D
          </span>
          <span className="text-sm font-bold tracking-tight text-slate-900">DIGIYAC</span>
        </Link>
        <BackendStatusPill />
      </header>

      <main className="p-4">
        <Routes>
          <Route path="/" element={<StudentBookPage />} />
          <Route path="/d/:code" element={<QuickCheckoutPage />} />
          <Route path="/runner" element={<RunnerHubPage />} />
        </Routes>
      </main>

      <nav className="fixed bottom-0 left-1/2 z-20 grid w-full max-w-md -translate-x-1/2 grid-cols-2 border-t border-slate-200 bg-white">
        <Link
          to="/"
          className={`py-3 text-center text-xs font-semibold ${
            !isRunner ? 'text-slate-900' : 'text-slate-400'
          }`}
        >
          Student / Book
        </Link>
        <Link
          to="/runner"
          className={`py-3 text-center text-xs font-semibold ${
            isRunner ? 'text-emerald-700' : 'text-slate-400'
          }`}
        >
          Runner Hustle
        </Link>
      </nav>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
