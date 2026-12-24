import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import maplibregl from 'maplibre-gl';
import {
  api,
  BASE_DELIVERY_FEE_MINOR,
  CAMPUS_LANDMARKS,
  clearStoredSession,
  DEFAULT_CAMPUS_NAME,
  formatMinorCurrency,
  getStoredSession,
  saveStoredSession,
  subscribeSession,
  type AdminRunnerKycView,
  type AuthTokenResponse,
  type CampusLandmarkResponse,
  type DeliveryOrderResponse,
  type PlatformFinanceSnapshot,
  type PublicTrackingResponse,
  type RunnerKycStatus,
  type UniversityResponse,
} from '@digiyac/shared';
import { ThemeToggle } from './components/ThemeToggle';

const MAPBOX_TOKEN = (import.meta.env.VITE_MAPBOX_TOKEN as string | undefined)?.trim() ?? '';

const SUPER_ADMIN_STREET_STYLE: string | maplibregl.StyleSpecification = MAPBOX_TOKEN
  ? {
      version: 8,
      sources: {
        mapbox: {
          type: 'raster',
          tiles: [
            `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/512/{z}/{x}/{y}@2x?access_token=${encodeURIComponent(MAPBOX_TOKEN)}`,
          ],
          tileSize: 512,
          maxzoom: 22,
          attribution: '© Mapbox © OpenStreetMap',
        },
      },
      layers: [
        { id: 'map-bg', type: 'background', paint: { 'background-color': '#eaf3f8' } },
        { id: 'mapbox-tiles', type: 'raster', source: 'mapbox' },
      ],
    }
  : 'https://tiles.openfreemap.org/styles/liberty';

const ESRI_STREET_FALLBACK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    'esri-streets': {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© Esri, OpenStreetMap contributors',
    },
  },
  layers: [
    { id: 'map-bg', type: 'background', paint: { 'background-color': '#eaf3f8' } },
    { id: 'base-esri-streets', type: 'raster', source: 'esri-streets' },
  ],
};

function useAdminSession(): AuthTokenResponse | null {
  const [session, setSession] = useState<AuthTokenResponse | null>(() => getStoredSession());
  useEffect(() => subscribeSession(() => setSession(getStoredSession())), []);
  return session;
}

function OperationsRadarPage() {
  const session = useAdminSession();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const [finance, setFinance] = useState<PlatformFinanceSnapshot | null>(null);
  const [financeError, setFinanceError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadSummary() {
    if (!session) return;
    setLoading(true);
    setFinanceError(null);
    try {
      const res = await api.wallets.systemSummary('GHS');
      setFinance(res.data);
    } catch (err) {
      setFinanceError(err instanceof Error ? err.message : 'Unable to fetch platform summary');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSummary();
  }, [session?.user.id]);

  useEffect(() => {
    if (!mapContainerRef.current) return;
    const container = mapContainerRef.current;
    const map = new maplibregl.Map({
      container,
      style: SUPER_ADMIN_STREET_STYLE,
      center: [-1.7561, 4.9094],
      zoom: 15.5,
    });
    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    let didStyleLoad = false;
    let didFallback = false;
    map.on('error', () => {
      if (!didStyleLoad && !didFallback) {
        didFallback = true;
        map.setStyle(ESRI_STREET_FALLBACK_STYLE);
      }
    });

    map.on('style.load', () => {
      didStyleLoad = true;
      map.resize();
    });

    for (const lm of CAMPUS_LANDMARKS) {
      new maplibregl.Marker({ color: '#7356ed' })
        .setLngLat([lm.coords.lng, lm.coords.lat])
        .setPopup(new maplibregl.Popup({ offset: 16 }).setText(`${lm.name} (${lm.zone})`))
        .addTo(map);
    }

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      map.remove();
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">Live Operations Radar</h1>
          <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
            Escrow liability, platform commission revenue, and active service landmarks.
          </p>
        </div>
        {session && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadSummary()}
            className="pressable hover-surface rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-bold text-[var(--ink)]"
          >
            {loading ? 'Refreshing...' : 'Refresh ledger'}
          </button>
        )}
      </div>

      {!session && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--ink-muted)]">
          Sign in with an <strong className="text-[var(--ink)]">ADMIN</strong> or{' '}
          <strong className="text-[var(--ink)]">SUPER_ADMIN</strong> account to view live ledger totals.
        </div>
      )}

      {financeError && (
        <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-4 py-3 text-xs font-medium text-[var(--danger)]">
          {financeError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
          <div className="text-xs font-medium text-[var(--ink-muted)]">Escrow Liability Held</div>
          <div className="mt-1 text-2xl font-bold text-[var(--ink)] tabular-nums">
            {finance ? formatMinorCurrency(finance.escrowHeldMinor, finance.currency) : 'GH₵0.00'}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
          <div className="text-xs font-medium text-[var(--ink-muted)]">Net Platform Revenue</div>
          <div className="mt-1 text-2xl font-bold text-[var(--ok)] tabular-nums">
            {finance ? formatMinorCurrency(finance.platformRevenueMinor, finance.currency) : 'GH₵0.00'}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
          <div className="text-xs font-medium text-[var(--ink-muted)]">Gateway Clearing</div>
          <div className="mt-1 text-2xl font-bold text-[var(--ink)] tabular-nums">
            {finance ? formatMinorCurrency(finance.gatewayClearingMinor, finance.currency) : 'GH₵0.00'}
          </div>
        </div>
      </div>

      <div
        ref={mapContainerRef}
        className="h-72 w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] sm:h-96 lg:h-[440px]"
      />
    </div>
  );
}

function OrderInspectorPage() {
  const [query, setQuery] = useState('');
  const [order, setOrder] = useState<DeliveryOrderResponse | null>(null);
  const [publicTrack, setPublicTrack] = useState<PublicTrackingResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    setOrder(null);
    setPublicTrack(null);

    try {
      if (trimmed.toUpperCase().startsWith('DGY-')) {
        const res = await api.deliveries.track(trimmed);
        setPublicTrack(res.data);
      } else {
        const res = await api.deliveries.getById(trimmed);
        setOrder(res.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order lookup failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmEscrow(orderId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await api.deliveries.confirmEscrow(orderId);
      setOrder(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm escrow');
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel(orderId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await api.deliveries.cancel(orderId);
      setOrder(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel order');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[var(--ink)]">Order &amp; Escrow Inspector</h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Look up any delivery by Tracking Code (DGY-XXXXXX) or Order UUID to inspect status or confirm escrow.
        </p>
      </div>

      <form onSubmit={handleLookup} className="flex flex-col gap-2 sm:flex-row">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="DGY-XXXXXX or order UUID"
          className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--brand)]"
        />
        <button
          type="submit"
          disabled={busy}
          className="pressable min-h-10 rounded-full bg-[#7356ed] px-5 py-2 text-xs font-bold text-[#0b2230] hover:bg-[#5d43df]"
        >
          {busy ? 'Searching...' : 'Inspect order'}
        </button>
      </form>

      {error && (
        <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-4 py-3 text-xs font-medium text-[var(--danger)]">
          {error}
        </div>
      )}

      {order && (
        <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-base font-bold text-[var(--ink)]">{order.trackingCode}</div>
              <div className="text-xs text-[var(--ink-muted)]">
                {order.pickupLabel} to {order.dropoffLabel}
              </div>
            </div>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--brand-tint)] px-3 py-1 text-xs font-semibold text-[var(--brand)]">
              {order.status}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-3 text-xs sm:grid-cols-2">
            <div>
              <span className="text-[var(--ink-muted)]">Recipient:</span>{' '}
              <span className="font-medium text-[var(--ink)]">{order.receiverName}</span>
            </div>
            <div>
              <span className="text-[var(--ink-muted)]">Delivery Fee:</span>{' '}
              <span className="font-semibold text-[var(--ink)] tabular-nums">
                {formatMinorCurrency(order.deliveryFeeMinor, order.currency)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
            {order.status === 'AWAITING_PAYMENT' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmEscrow(order.id)}
                className="pressable rounded-full bg-[#7356ed] px-4 py-2 text-xs font-bold text-[#0b2230] hover:bg-[#5d43df]"
              >
                Confirm escrow payment
              </button>
            )}
            {(order.status === 'AWAITING_PAYMENT' || order.status === 'SEARCHING_RUNNER') && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCancel(order.id)}
                className="pressable rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold text-[var(--ink)]"
              >
                Cancel order
              </button>
            )}
          </div>
        </div>
      )}

      {publicTrack && (
        <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-base font-bold text-[var(--ink)]">{publicTrack.trackingCode}</span>
            <span className="rounded-full bg-[var(--brand-tint)] px-3 py-1 font-semibold text-[var(--brand)]">
              {publicTrack.status}
            </span>
          </div>
          <div className="text-[var(--ink-muted)]">
            {publicTrack.pickupLabel} to {publicTrack.dropoffLabel}
          </div>
          <div className="font-semibold text-[var(--ink)] tabular-nums">
            Fee: {formatMinorCurrency(publicTrack.deliveryFeeMinor, publicTrack.currency)} ({publicTrack.paymentMode})
          </div>
        </div>
      )}
    </div>
  );
}

function CourierKycQueuePage() {
  const session = useAdminSession();
  const [statusFilter, setStatusFilter] = useState<RunnerKycStatus | 'ALL'>('PENDING_APPROVAL');
  const [applications, setApplications] = useState<AdminRunnerKycView[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string } | null>(null);

  async function loadApplications(filter: RunnerKycStatus | 'ALL' = statusFilter, silent = false) {
    if (!session) return;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await api.admin.listRunnerKyc(filter === 'ALL' ? undefined : filter);
      setApplications(res.data ?? []);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Unable to load courier KYC queue');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    void loadApplications(statusFilter);
  }, [session?.user.id, statusFilter]);

  // Live 5s background sync + window focus refresh
  useEffect(() => {
    if (!session) return;
    const interval = window.setInterval(() => {
      void loadApplications(statusFilter, true);
    }, 5_000);
    const onFocus = () => void loadApplications(statusFilter, true);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [session?.user.id, statusFilter]);

  async function handleReview(userId: string, action: 'approve' | 'reject' | 'suspend') {
    setBusyUserId(userId);
    setError(null);
    try {
      if (action === 'approve') await api.admin.approveRunnerKyc(userId);
      else if (action === 'reject') await api.admin.rejectRunnerKyc(userId);
      else await api.admin.suspendRunnerKyc(userId);
      await loadApplications(statusFilter);
      window.dispatchEvent(new CustomEvent('digiyac:kyc-updated'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update courier KYC status');
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">Courier KYC Verification Queue</h1>
          <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
            Inspect Ghana Card / National IDs, live selfies, and guarantor numbers before approving couriers.
          </p>
        </div>
        {session && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadApplications(statusFilter)}
            className="pressable hover-surface rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-bold text-[var(--ink)]"
          >
            {loading ? 'Refreshing...' : 'Refresh queue'}
          </button>
        )}
      </div>

      {!session && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--ink-muted)]">
          Sign in with an <strong className="text-[var(--ink)]">ADMIN</strong> or{' '}
          <strong className="text-[var(--ink)]">SUPER_ADMIN</strong> account to review courier KYC applications.
        </div>
      )}

      {session && (
        <>
          <div role="group" aria-label="Filter KYC status" className="inline-flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: 'PENDING_APPROVAL', label: 'Pending' },
                { id: 'APPROVED', label: 'Approved' },
                { id: 'REJECTED', label: 'Rejected' },
                { id: 'SUSPENDED', label: 'Suspended' },
                { id: 'ALL', label: 'All' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={statusFilter === tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`pressable rounded-lg px-3 py-1.5 text-xs font-bold ${
                  statusFilter === tab.id ? 'bg-white text-[#0b2230]' : 'text-slate-600 hover:text-[#0b2230]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {error && (
            <div role="alert" className="rounded-xl bg-[var(--danger-tint)] px-4 py-3 text-xs font-medium text-[var(--danger)]">
              {error}
            </div>
          )}

          {applications.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-xs text-[var(--ink-muted)]">
              {loading ? 'Loading courier applications...' : 'No courier KYC applications in this state.'}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Applicant</th>
                    <th className="px-4 py-3 font-semibold">National ID &amp; Mode</th>
                    <th className="px-4 py-3 font-semibold">Documents</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {applications.map((app) => (
                    <tr key={app.userId} className="text-[var(--ink)]">
                      <td className="px-4 py-3.5">
                        <div className="font-bold">{app.fullName}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          {app.phone} {app.email ? `· ${app.email}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        <div className="font-semibold">{app.nationalIdNumber}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          {app.transportMode} · Guarantor: {app.guarantorPhone}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-3 font-semibold text-[#4c35c8]">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({ title: `${app.fullName} · Ghana Card / ID`, url: app.idDocumentUrl })}
                            className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-[#0b2230]"
                          >
                            {app.idDocumentUrl.startsWith('data:image/') && (
                              <img
                                src={app.idDocumentUrl}
                                alt=""
                                className="h-6 w-8 rounded border border-slate-200 object-cover"
                              />
                            )}
                            <span>ID photo</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({ title: `${app.fullName} · Live Selfie`, url: app.liveSelfieUrl })}
                            className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-[#0b2230]"
                          >
                            {app.liveSelfieUrl.startsWith('data:image/') && (
                              <img
                                src={app.liveSelfieUrl}
                                alt=""
                                className="h-6 w-6 rounded-full border border-slate-200 object-cover"
                              />
                            )}
                            <span>Live selfie</span>
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-full bg-[#eeeaff] px-2.5 py-1 text-[11px] font-bold text-[#0b2230]">
                          {app.kycStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          {app.kycStatus !== 'APPROVED' && (
                            <button
                              type="button"
                              disabled={busyUserId === app.userId}
                              onClick={() => void handleReview(app.userId, 'approve')}
                              className="pressable rounded-full bg-[#7356ed] px-3.5 py-1.5 text-xs font-bold text-[#0b2230] hover:bg-[#5d43df] disabled:opacity-50"
                            >
                              Approve
                            </button>
                          )}
                          {app.kycStatus === 'PENDING_APPROVAL' && (
                            <button
                              type="button"
                              disabled={busyUserId === app.userId}
                              onClick={() => void handleReview(app.userId, 'reject')}
                              className="pressable rounded-full border border-[var(--border)] px-3.5 py-1.5 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-tint)] disabled:opacity-50"
                            >
                              Reject
                            </button>
                          )}
                          {app.kycStatus === 'APPROVED' && (
                            <button
                              type="button"
                              disabled={busyUserId === app.userId}
                              onClick={() => void handleReview(app.userId, 'suspend')}
                              className="pressable rounded-full border border-[var(--border)] px-3.5 py-1.5 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-tint)] disabled:opacity-50"
                            >
                              Suspend
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewDoc.title}
          onClick={() => setPreviewDoc(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
              <div className="text-sm font-bold text-[#0b2230]">{previewDoc.title}</div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="pressable rounded-full border border-[var(--border)] px-3 py-1 text-xs font-semibold text-[#0b2230]"
              >
                Close
              </button>
            </div>
            <div className="flex max-h-[75vh] items-center justify-center bg-slate-50 p-4">
              <img
                src={previewDoc.url}
                alt={previewDoc.title}
                className="max-h-[68vh] w-auto rounded-xl object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CampusesPricingPage() {
  const session = useAdminSession();
  const [campuses, setCampuses] = useState<UniversityResponse[]>([]);
  const [selectedCampusId, setSelectedCampusId] = useState<string | null>(null);
  const [landmarks, setLandmarks] = useState<CampusLandmarkResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newZone, setNewZone] = useState('Academic');
  const [newLat, setNewLat] = useState('4.9091');
  const [newLng, setNewLng] = useState('-1.7564');

  async function loadCampuses() {
    setLoading(true);
    setError(null);
    try {
      const res = session ? await api.campuses.listAll() : await api.campuses.listActive();
      const rows = res.data ?? [];
      setCampuses(rows);
      if (rows.length > 0 && !selectedCampusId) {
        setSelectedCampusId(rows[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load campuses');
    } finally {
      setLoading(false);
    }
  }

  async function loadLandmarks(campusId: string) {
    try {
      const res = await api.campuses.listLandmarks(campusId);
      setLandmarks(res.data ?? []);
    } catch {
      setLandmarks([]);
    }
  }

  useEffect(() => {
    void loadCampuses();
  }, [session?.user.id]);

  useEffect(() => {
    if (selectedCampusId) {
      void loadLandmarks(selectedCampusId);
    }
  }, [selectedCampusId]);

  async function handleToggleSurge(campus: UniversityResponse) {
    if (!session) return;
    setBusyId(campus.id);
    setError(null);
    const nextSurge = Number(campus.surgeMultiplier) > 1 ? 1.0 : 1.4;
    try {
      await api.campuses.updatePricing(campus.id, { surgeMultiplier: nextSurge });
      await loadCampuses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update surge multiplier');
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddLandmark(e: FormEvent) {
    e.preventDefault();
    if (!session || !selectedCampusId) return;
    setBusyId('add-landmark');
    setError(null);
    try {
      await api.campuses.createLandmark(selectedCampusId, {
        name: newName.trim(),
        zoneCode: newZone.trim(),
        lat: Number(newLat),
        lng: Number(newLng),
      });
      setNewName('');
      await loadLandmarks(selectedCampusId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create landmark');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeactivateLandmark(landmarkId: string) {
    if (!session || !selectedCampusId) return;
    setBusyId(landmarkId);
    setError(null);
    try {
      await api.campuses.deactivateLandmark(selectedCampusId, landmarkId);
      await loadLandmarks(selectedCampusId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove landmark');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">Campuses, Landmarks &amp; Surge</h1>
          <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
            Live PostGIS service-area pricing, commission rates, debt limits, and demand surge multipliers.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void loadCampuses()}
          className="pressable hover-surface rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-bold text-[var(--ink)]"
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg)]">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]">
            <tr>
              <th className="whitespace-nowrap px-4 py-2.5 font-semibold">Campus</th>
              <th className="whitespace-nowrap px-4 py-2.5 font-semibold">Base Fee</th>
              <th className="whitespace-nowrap px-4 py-2.5 font-semibold">Commission</th>
              <th className="whitespace-nowrap px-4 py-2.5 font-semibold">Debt Limit</th>
              <th className="whitespace-nowrap px-4 py-2.5 font-semibold">Multiplier</th>
              <th className="whitespace-nowrap px-4 py-2.5 text-right font-semibold">Surge Control</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {campuses.length === 0 ? (
              <tr className="text-[var(--ink)] tabular-nums">
                <td className="whitespace-nowrap px-4 py-3 font-semibold">{DEFAULT_CAMPUS_NAME}</td>
                <td className="whitespace-nowrap px-4 py-3">{formatMinorCurrency(BASE_DELIVERY_FEE_MINOR, 'GHS')}</td>
                <td className="whitespace-nowrap px-4 py-3">20.00%</td>
                <td className="whitespace-nowrap px-4 py-3">{formatMinorCurrency(5_000, 'GHS')}</td>
                <td className="whitespace-nowrap px-4 py-3">1.00x</td>
                <td className="whitespace-nowrap px-4 py-3 text-right text-[var(--ink-muted)]">API offline</td>
              </tr>
            ) : (
              campuses.map((campus) => {
                const surgeOn = Number(campus.surgeMultiplier) > 1;
                return (
                  <tr
                    key={campus.id}
                    onClick={() => setSelectedCampusId(campus.id)}
                    className={`cursor-pointer text-[var(--ink)] tabular-nums ${
                      selectedCampusId === campus.id ? 'bg-[var(--brand-tint)]/40' : 'hover:bg-[var(--surface)]'
                    }`}
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="font-semibold">{campus.name}</div>
                      <div className="text-[11px] text-[var(--ink-muted)]">{campus.slug}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {formatMinorCurrency(campus.baseFeeMinor, campus.currency)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{(campus.commissionBps / 100).toFixed(2)}%</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {formatMinorCurrency(campus.debtLimitMinor, campus.currency)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold">
                      {Number(campus.surgeMultiplier).toFixed(2)}x
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {session ? (
                        <button
                          type="button"
                          disabled={busyId === campus.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleToggleSurge(campus);
                          }}
                          className={`pressable rounded-full px-3.5 py-1.5 text-[11px] font-bold disabled:opacity-50 ${
                            surgeOn ? 'bg-[var(--warn)] text-white' : 'bg-[#7356ed] text-[#0b2230] hover:bg-[#5d43df]'
                          }`}
                        >
                          {surgeOn ? 'Reset to 1.00x' : 'Enable 1.40x Surge'}
                        </button>
                      ) : (
                        <span className="text-[11px] text-[var(--ink-muted)]">Sign in to edit</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {selectedCampusId && (
        <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--ink)]">Verified Landmarks ({landmarks.length})</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                PostGIS WGS-84 coordinates served to senders, couriers, and dispatch pricing.
              </p>
            </div>
          </div>

          {session && (
            <form onSubmit={handleAddLandmark} className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Landmark name"
                className="rounded-xl border border-[var(--border)] px-3 py-2 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)] sm:col-span-2"
              />
              <input
                required
                value={newZone}
                onChange={(e) => setNewZone(e.target.value)}
                placeholder="Zone (e.g. Central / Anaji / TTU)"
                className="rounded-xl border border-[var(--border)] px-3 py-2 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  required
                  type="number"
                  step="any"
                  value={newLat}
                  onChange={(e) => setNewLat(e.target.value)}
                  placeholder="Lat"
                  className="rounded-xl border border-[var(--border)] px-2.5 py-2 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
                <input
                  required
                  type="number"
                  step="any"
                  value={newLng}
                  onChange={(e) => setNewLng(e.target.value)}
                  placeholder="Lng"
                  className="rounded-xl border border-[var(--border)] px-2.5 py-2 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
              </div>
              <button
                type="submit"
                disabled={busyId === 'add-landmark' || !newName.trim()}
                className="pressable rounded-full bg-[#7356ed] px-4 py-2 text-xs font-bold text-[#0b2230] hover:bg-[#5d43df] disabled:opacity-50"
              >
                Add landmark
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {landmarks.map((lm) => (
              <div
                key={lm.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[var(--ink)]">{lm.name}</div>
                  <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                    {lm.zoneCode} · {lm.lat.toFixed(5)}, {lm.lng.toFixed(5)}
                  </div>
                </div>
                {session && (
                  <button
                    type="button"
                    disabled={busyId === lm.id}
                    onClick={() => void handleDeactivateLandmark(lm.id)}
                    className="shrink-0 text-[11px] font-semibold text-[var(--danger)] hover:underline disabled:opacity-50"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AdminLayout() {
  const location = useLocation();
  const session = useAdminSession();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingKycCount, setPendingKycCount] = useState(0);

  useEffect(() => {
    if (!session) {
      setPendingKycCount(0);
      return;
    }
    let cancelled = false;
    async function loadPendingCount() {
      try {
        const res = await api.admin.listRunnerKyc('PENDING_APPROVAL');
        if (!cancelled) setPendingKycCount(res.data?.length ?? 0);
      } catch {
        // ignore transient badge polling errors
      }
    }
    void loadPendingCount();
    const interval = window.setInterval(() => void loadPendingCount(), 5_000);
    const onRefresh = () => void loadPendingCount();
    window.addEventListener('focus', onRefresh);
    window.addEventListener('digiyac:kyc-updated', onRefresh);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', onRefresh);
      window.removeEventListener('digiyac:kyc-updated', onRefresh);
    };
  }, [session?.user.id]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = await api.auth.login({ identifier, password });
      if (res.data) {
        saveStoredSession(res.data);
        setPassword('');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed');
    }
  }

  const navItems = [
    { path: '/', label: 'Operations Radar' },
    { path: '/disputes', label: 'Order Inspector' },
    { path: '/kyc', label: 'Courier KYC Queue' },
    { path: '/campuses', label: 'Campuses & Surge' },
  ];

  const sidebarContent = (
    <>
      <div>
        <div className="mb-6 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/digiyac-logo.png"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 object-contain"
            />
            <div>
              <div className="font-display text-base font-extrabold tracking-tight text-[var(--ink)]">DIGIYAC Admin</div>
              <div className="text-[11px] text-[var(--ink-muted)]">Operations &amp; Ledger</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="pressable rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)] lg:hidden"
            >
              Close
            </button>
          </div>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`pressable flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold ${
                  active ? 'bg-[#7356ed] text-[#0b2230]' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{item.label}</span>
                {item.path === '/kyc' && pendingKycCount > 0 && (
                  <span className="rounded-full bg-[#2b2046] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                    {pendingKycCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[var(--border)] pt-4">
        {session ? (
          <div className="space-y-2 text-xs">
            <div className="font-semibold text-[var(--ink)]">{session.user.fullName}</div>
            <div className="text-[11px] text-[var(--ink-muted)]">{session.user.role}</div>
            <button
              type="button"
              onClick={clearStoredSession}
              className="pressable hover-surface w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2 text-xs font-semibold text-[var(--ink)]"
            >
              Sign out
            </button>
          </div>
        ) : (
          <form onSubmit={handleLogin} className="space-y-2">
            <div className="text-xs font-semibold text-[var(--ink)]">Admin Sign In</div>
            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Email or phone"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
            />
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
            />
            {authError && <div className="text-[11px] text-[var(--danger)]">{authError}</div>}
            <button
              type="submit"
              className="pressable w-full rounded-full bg-[#7356ed] py-2 text-xs font-bold text-[#0b2230] hover:bg-[#5d43df]"
            >
              Sign in
            </button>
          </form>
        )}
      </div>
    </>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg)] lg:flex-row">
      <header className="safe-top sticky top-0 z-20 flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg)]/95 px-4 py-3 backdrop-blur-sm lg:hidden">
        <div className="flex items-center gap-2.5">
          <img
            src="/images/digiyac-logo.png"
            alt=""
            width={28}
            height={28}
            className="h-7 w-7 shrink-0 object-contain"
          />
          <div>
            <div className="font-display text-base font-extrabold tracking-tight text-[var(--ink)]">DIGIYAC Admin</div>
            <div className="text-[11px] text-[var(--ink-muted)]">Operations &amp; Ledger</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-expanded={mobileMenuOpen}
            className="pressable hover-surface inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink)]"
          >
            Menu
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="safe-top safe-bottom flex h-full w-72 max-w-[85vw] flex-col justify-between border-r border-[var(--border)] bg-[var(--surface)] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-[var(--border)] bg-[var(--surface)] p-5 lg:sticky lg:top-0 lg:flex lg:h-dvh">
        {sidebarContent}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Routes>
              <Route path="/" element={<OperationsRadarPage />} />
              <Route path="/disputes" element={<OrderInspectorPage />} />
              <Route path="/kyc" element={<CourierKycQueuePage />} />
              <Route path="/campuses" element={<CampusesPricingPage />} />
            </Routes>
          </div>
        </main>

        <footer className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-5 text-xs text-[var(--ink-muted)] sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-display font-extrabold text-[var(--ink)]">DIGIYAC Admin</span>
              <span>© {new Date().getFullYear()} · Operations &amp; Ledger Console</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <a href="mailto:support@digiyac.com" className="hover:text-[var(--ink)]">
                support@digiyac.com
              </a>
              <a href="mailto:privacy@digiyac.com" className="hover:text-[var(--ink)]">
                privacy@digiyac.com
              </a>
            </div>
          </div>
        </footer>
      </div>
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
