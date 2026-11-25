import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import maplibregl from 'maplibre-gl';
import { fetchApi, formatMinorCurrency } from '@digiyac/shared';

const OSM_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [{ id: 'osm-tiles', type: 'raster', source: 'osm' }],
};

function EagleViewRadarPage() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;
    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: OSM_STYLE,
      center: [3.3967, 6.5179],
      zoom: 15,
    });
    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    new maplibregl.Marker({ color: '#059669' }).setLngLat([3.3967, 6.5179]).addTo(map);
    new maplibregl.Marker({ color: '#0284c7' }).setLngLat([3.3988, 6.5194]).addTo(map);
    return () => map.remove();
  }, []);

  const kpis = [
    { label: 'Escrow Held', value: formatMinorCurrency(4_250_000, 'NGN') },
    { label: 'Platform Profit Today', value: formatMinorCurrency(840_000, 'NGN') },
    { label: 'Online Runners', value: '18' },
    { label: 'Unassigned > 90s', value: '0' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Eagle-View Live Campus Radar</h1>
        <p className="text-sm text-slate-500">Real-time runner positions, active escrow trips, and stuck-order alerts.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{kpi.value}</div>
          </div>
        ))}
      </div>

      <div
        ref={mapContainerRef}
        className="h-[440px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
      />
    </div>
  );
}

function RunnerKycPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Runner KYC Verification Queue</h1>
        <p className="text-sm text-slate-500">
          Inspect Student ID / Admission Letter, live camera selfie, and Paystack bank name-match before approval.
        </p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Connects to <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">BE-02</code> KYC endpoints once
        implemented.
      </div>
    </div>
  );
}

function CampusesSurgePage() {
  const [surgeActive, setSurgeActive] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Campuses, Pricing &amp; Surge</h1>
          <p className="text-sm text-slate-500">Configure base fees, commission bps, debt ceilings, and rain surge.</p>
        </div>
        <button
          type="button"
          onClick={() => setSurgeActive((prev) => !prev)}
          className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition ${surgeActive ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-900 hover:bg-slate-800'
            }`}
        >
          {surgeActive ? 'Rain Surge Active (1.40x)' : 'Enable 1.40x Rain Surge'}
        </button>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-slate-900">Campus #1 (Default)</span>
          <span className="text-slate-600 tabular-nums">
            Base: {formatMinorCurrency(50_000, 'NGN')} • Commission: 20.00% • Multiplier:{' '}
            {surgeActive ? '1.40x' : '1.00x'}
          </span>
        </div>
      </div>
    </div>
  );
}

function DisputesPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Escrow Disputes &amp; Cash-Debt Monitor</h1>
        <p className="text-sm text-slate-500">
          Review pickup photo proof, 4-digit OTP logs, and execute 1-click Escrow Release or Sender Refund.
        </p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        No active disputes. Runners breaching the cash-commission debt ceiling appear here automatically.
      </div>
    </div>
  );
}

function AdminLayout() {
  const location = useLocation();
  const [apiUp, setApiUp] = useState<boolean | null>(null);

  useEffect(() => {
    fetchApi<{ status: string }>('/api/v1/system/ping')
      .then(() => setApiUp(true))
      .catch(() => setApiUp(false));
  }, []);

  const navItems = [
    { path: '/', label: 'Eagle-View Radar' },
    { path: '/kyc', label: 'Runner KYC Queue' },
    { path: '/campuses', label: 'Campuses & Surge' },
    { path: '/disputes', label: 'Escrow & Disputes' },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="w-64 shrink-0 border-r border-slate-200 bg-white p-5">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white">
            D
          </span>
          <div>
            <div className="text-sm font-bold text-slate-900">DIGIYAC Admin</div>
            <div className="text-[11px] text-slate-500">
              {apiUp === true ? 'Java Core Connected' : apiUp === false ? 'Java Core Offline' : 'Connecting...'}
            </div>
          </div>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`block rounded-xl px-3 py-2 text-sm font-medium transition ${active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <main className="flex-1 p-8">
        <Routes>
          <Route path="/" element={<EagleViewRadarPage />} />
          <Route path="/kyc" element={<RunnerKycPage />} />
          <Route path="/campuses" element={<CampusesSurgePage />} />
          <Route path="/disputes" element={<DisputesPage />} />
        </Routes>
      </main>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AdminLayout />
    </BrowserRouter>
  );
}
