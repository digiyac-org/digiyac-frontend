import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import maplibregl from 'maplibre-gl';
import {
  api,
  CAMPUS_LANDMARKS,
  logoutSession,
  formatMinorCurrency,
  getStoredSession,
  saveStoredSession,
  subscribeSession,
  type AdminRunnerKycView,
  type AuthTokenResponse,
  type DeliveryOrderResponse,
  type PlatformFinanceSnapshot,
  type PublicTrackingResponse,
  type RunnerKycStatus,
} from '@digiyac/shared';
import { ThemeToggle } from './components/ThemeToggle';
import { CityPricingPage } from './pages/CityPricingPage';
import { DisputesPage } from './pages/DisputesPage';
import { FinanceLedgerPage } from './pages/FinanceLedgerPage';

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

const SAFE_RASTER_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[a-z0-9+/=\s]+$/i;

export function isAdminRole(role?: string | null): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN';
}

export function isSafeRasterImageSrc(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (SAFE_RASTER_DATA_URL_REGEX.test(trimmed)) return true;
  try {
    return new URL(trimmed).protocol === 'https:';
  } catch {
    return false;
  }
}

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
                            className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-[var(--ink)]"
                          >
                            {isSafeRasterImageSrc(app.idDocumentUrl) ? (
                              <img
                                src={app.idDocumentUrl.trim()}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="h-6 w-8 rounded border border-slate-200 object-cover"
                              />
                            ) : (
                              <span className="inline-flex rounded-full bg-[var(--danger-tint)] px-2 py-0.5 text-[10px] font-bold text-[var(--danger)] no-underline">
                                Blocked unsafe image URL
                              </span>
                            )}
                            <span>ID photo</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({ title: `${app.fullName} · Live Selfie`, url: app.liveSelfieUrl })}
                            className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-[var(--ink)]"
                          >
                            {isSafeRasterImageSrc(app.liveSelfieUrl) ? (
                              <img
                                src={app.liveSelfieUrl.trim()}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="h-6 w-6 rounded-full border border-slate-200 object-cover"
                              />
                            ) : (
                              <span className="inline-flex rounded-full bg-[var(--danger-tint)] px-2 py-0.5 text-[10px] font-bold text-[var(--danger)] no-underline">
                                Blocked unsafe image URL
                              </span>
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
            <div className="flex max-h-[75vh] items-center justify-center bg-[var(--surface)] p-4">
              {isSafeRasterImageSrc(previewDoc.url) ? (
                <img
                  src={previewDoc.url.trim()}
                  alt={previewDoc.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[68vh] w-auto rounded-xl object-contain"
                />
              ) : (
                <span className="inline-flex rounded-full bg-[var(--danger-tint)] px-3 py-1.5 text-xs font-bold text-[var(--danger)]">
                  Blocked unsafe image URL
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AuthenticatedAdminWorkspace({ session }: { session: AuthTokenResponse }) {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleSignOut() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutSession(false);
    } finally {
      setLoggingOut(false);
    }
  }
  const [pendingKycCount, setPendingKycCount] = useState(0);

  useEffect(() => {
    if (!isAdminRole(session.user.role)) {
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
  }, [session.user.id, session.user.role]);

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

  const navItems = [
    { path: '/', label: 'Operations Radar' },
    { path: '/disputes-desk', label: 'Dispute Management' },
    { path: '/finance', label: 'Finance Ledger' },
    { path: '/campuses', label: 'City Pricing' },
    { path: '/disputes', label: 'Order Inspector' },
    { path: '/kyc', label: 'Courier KYC Queue' },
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
                  active ? 'bg-[#7356ed] text-white' : 'text-[var(--ink-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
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
        <div className="space-y-2 text-xs">
          <div className="font-semibold text-[var(--ink)]">{session.user.fullName}</div>
          <div className="text-[11px] text-[var(--ink-muted)]">{session.user.role}</div>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleSignOut()}
            className="pressable hover-surface w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2 text-xs font-semibold text-[var(--ink)] disabled:opacity-60"
          >
            {loggingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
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
              <Route path="/disputes-desk" element={<DisputesPage session={session} />} />
              <Route path="/finance" element={<FinanceLedgerPage session={session} />} />
              <Route path="/disputes" element={<OrderInspectorPage />} />
              <Route path="/kyc" element={<CourierKycQueuePage />} />
              <Route path="/campuses" element={<CityPricingPage session={session} />} />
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

function AdminLayout() {
  const session = useAdminSession();
  const [switchingAccount, setSwitchingAccount] = useState(false);

  async function handleSwitchAccount() {
    if (switchingAccount) return;
    setSwitchingAccount(true);
    try {
      await logoutSession(false);
    } finally {
      setSwitchingAccount(false);
    }
  }
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setSubmitting(true);
    try {
      const res = await api.auth.login({ identifier, password });
      if (res.data) {
        if (!isAdminRole(res.data.user.role)) {
          setPassword('');
          setAuthError('Access denied: An Administrator account is required to access Super Admin.');
          return;
        }
        saveStoredSession(res.data);
        setPassword('');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  }

  if (!session) {
    return (
      <div className="flex min-h-dvh flex-col bg-[var(--bg)]">
        <header className="safe-top flex items-center justify-between border-b border-[var(--border)] px-4 py-3 sm:px-6">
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
          <ThemeToggle />
        </header>

        <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
            <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">Super Admin Sign In</h1>
            <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
              Sign in with an <strong className="text-[var(--ink)]">ADMIN</strong> or{' '}
              <strong className="text-[var(--ink)]">SUPER_ADMIN</strong> account to access Ghana operations and ledger controls.
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="admin-identifier" className="mb-1.5 block text-xs font-semibold text-[var(--ink)]">
                  Email or phone
                </label>
                <input
                  id="admin-identifier"
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin@digiyac.com"
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
              </div>
              <div>
                <label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold text-[var(--ink)]">
                  Password
                </label>
                <input
                  id="admin-password"
                  required
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]"
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="pressable min-h-11 w-full rounded-full bg-[#7356ed] py-2.5 text-sm font-bold text-white hover:bg-[#5d43df] disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  if (!isAdminRole(session.user.role)) {
    return (
      <div className="flex min-h-dvh flex-col bg-[var(--bg)]">
        <header className="safe-top flex items-center justify-between border-b border-[var(--border)] px-4 py-3 sm:px-6">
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
          <ThemeToggle />
        </header>

        <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center shadow-sm sm:p-8">
            <span className="inline-flex rounded-full bg-[var(--danger-tint)] px-3 py-1 text-xs font-bold text-[var(--danger)]">
              Access Restricted
            </span>
            <h1 className="font-display mt-3 text-2xl font-extrabold text-[var(--ink)]">
              Administrator Access Required
            </h1>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              You are currently signed in as <strong className="text-[var(--ink)]">{session.user.fullName}</strong> ({session.user.role}).
              An <strong className="text-[var(--ink)]">ADMIN</strong> or <strong className="text-[var(--ink)]">SUPER_ADMIN</strong> account is required to access Super Admin.
            </p>
            <button
              type="button"
              disabled={switchingAccount}
              onClick={() => void handleSwitchAccount()}
              className="pressable mt-6 min-h-11 w-full rounded-full bg-[#7356ed] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#5d43df] disabled:opacity-60"
            >
              {switchingAccount ? 'Signing out...' : 'Sign out & switch account'}
            </button>
          </div>
        </main>
      </div>
    );
  }

  return <AuthenticatedAdminWorkspace key={session.user.id} session={session} />;
}

export function App() {
  return (
    <BrowserRouter>
      <AdminLayout />
    </BrowserRouter>
  );
}
