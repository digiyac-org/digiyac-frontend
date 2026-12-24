import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  api,
  formatMinorCurrency,
  type AuthTokenResponse,
  type CampusLandmarkResponse,
  type UniversityResponse,
} from '@digiyac/shared';
import {
  ApiGapBanner,
  ConfirmDialog,
  DetailModal,
  EmptyState,
  StatCard,
  StatusPill,
} from '../components/ui';

export function CityPricingPage({ session }: { session: AuthTokenResponse | null }) {
  const [cities, setCities] = useState<UniversityResponse[]>([]);
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [landmarks, setLandmarks] = useState<CampusLandmarkResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [pricingFilter, setPricingFilter] = useState<'ALL' | 'SURGE' | 'DEFAULT'>('ALL');

  // Landmark creation
  const [newName, setNewName] = useState('');
  const [newZone, setNewZone] = useState('');
  const [newLat, setNewLat] = useState('4.9094');
  const [newLng, setNewLng] = useState('-1.7561');

  // Edit pricing modal state
  const [editingCity, setEditingCity] = useState<UniversityResponse | null>(null);
  const [editBaseFeeGhs, setEditBaseFeeGhs] = useState('');
  const [editCommissionPct, setEditCommissionPct] = useState('');
  const [editDebtLimitGhs, setEditDebtLimitGhs] = useState('');
  const [editSurge, setEditSurge] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [editValidationError, setEditValidationError] = useState<string | null>(null);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  // Create city modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createSlug, setCreateSlug] = useState('');
  const [createCurrency, setCreateCurrency] = useState('GHS');
  const [createBaseFeeGhs, setCreateBaseFeeGhs] = useState('5.00');
  const [createCommissionPct, setCreateCommissionPct] = useState('20');
  const [createDebtLimitGhs, setCreateDebtLimitGhs] = useState('50.00');
  const [createSurge, setCreateSurge] = useState('1.00');
  const [createError, setCreateError] = useState<string | null>(null);

  async function loadCities() {
    setLoading(true);
    setError(null);
    try {
      const res = session ? await api.campuses.listAll() : await api.campuses.listActive();
      const rows = res.data ?? [];
      setCities(rows);
      if (rows.length > 0 && !selectedCityId) {
        setSelectedCityId(rows[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load cities and pricing.');
    } finally {
      setLoading(false);
    }
  }

  async function loadLandmarks(cityId: string) {
    try {
      const res = await api.campuses.listLandmarks(cityId);
      setLandmarks(res.data ?? []);
    } catch {
      setLandmarks([]);
    }
  }

  useEffect(() => {
    void loadCities();
  }, [session?.user.id]);

  useEffect(() => {
    if (selectedCityId) void loadLandmarks(selectedCityId);
  }, [selectedCityId]);

  function openEditModal(city: UniversityResponse) {
    setEditingCity(city);
    setEditBaseFeeGhs((city.baseFeeMinor / 100).toFixed(2));
    setEditCommissionPct((city.commissionBps / 100).toFixed(2));
    setEditDebtLimitGhs((city.debtLimitMinor / 100).toFixed(2));
    setEditSurge(Number(city.surgeMultiplier).toFixed(2));
    setEditActive(city.active);
    setEditValidationError(null);
  }

  function validateEditForm(): boolean {
    const baseMinor = Math.round(Number(editBaseFeeGhs) * 100);
    const commBps = Math.round(Number(editCommissionPct) * 100);
    const debtMinor = Math.round(Number(editDebtLimitGhs) * 100);
    const surge = Number(editSurge);

    if (!Number.isFinite(baseMinor) || baseMinor < 100 || baseMinor > 500_000) {
      setEditValidationError('Base fee must be between 1.00 and 5,000.00.');
      return false;
    }
    if (!Number.isFinite(commBps) || commBps < 0 || commBps > 5000) {
      setEditValidationError('Commission must be between 0% and 50%.');
      return false;
    }
    if (!Number.isFinite(debtMinor) || debtMinor < 0 || debtMinor > 5_000_000) {
      setEditValidationError('Debt limit must be between 0.00 and 50,000.00.');
      return false;
    }
    if (!Number.isFinite(surge) || surge < 0.5 || surge > 5.0) {
      setEditValidationError('Surge multiplier must be between 0.50x and 5.00x.');
      return false;
    }
    setEditValidationError(null);
    return true;
  }

  async function savePricing() {
    if (!editingCity) return;
    setBusyId(editingCity.id);
    setError(null);
    setNotice(null);
    try {
      const res = await api.campuses.updatePricing(editingCity.id, {
        baseFeeMinor: Math.round(Number(editBaseFeeGhs) * 100),
        commissionBps: Math.round(Number(editCommissionPct) * 100),
        debtLimitMinor: Math.round(Number(editDebtLimitGhs) * 100),
        surgeMultiplier: Number(Number(editSurge).toFixed(2)),
        active: editActive,
      });
      if (res.data) {
        const updated = res.data;
        setCities((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        setNotice(`Updated pricing for ${updated.name}.`);
        setEditingCity(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save pricing update.');
    } finally {
      setBusyId(null);
      setConfirmSaveOpen(false);
    }
  }

  async function handleCreateCity(e: FormEvent) {
    e.preventDefault();
    setCreateError(null);
    const slug = createSlug.trim().toLowerCase();
    if (!/^[a-z0-9-]+$/.test(slug)) {
      setCreateError('Slug must be lowercase letters, numbers, and hyphens only.');
      return;
    }
    const baseMinor = Math.round(Number(createBaseFeeGhs) * 100);
    const commBps = Math.round(Number(createCommissionPct) * 100);
    const debtMinor = Math.round(Number(createDebtLimitGhs) * 100);
    const surge = Number(createSurge);
    if (baseMinor < 100 || baseMinor > 500_000) {
      setCreateError('Base fee must be between 1.00 and 5,000.00.');
      return;
    }
    if (commBps < 0 || commBps > 5000) {
      setCreateError('Commission must be between 0% and 50%.');
      return;
    }
    if (debtMinor < 0 || debtMinor > 5_000_000) {
      setCreateError('Debt limit must be between 0.00 and 50,000.00.');
      return;
    }
    if (surge < 0.5 || surge > 5.0) {
      setCreateError('Surge multiplier must be between 0.50x and 5.00x.');
      return;
    }

    setBusyId('create-city');
    try {
      const res = await api.campuses.create({
        name: createName.trim(),
        slug,
        currency: createCurrency.trim().toUpperCase(),
        baseFeeMinor: baseMinor,
        commissionBps: commBps,
        debtLimitMinor: debtMinor,
        surgeMultiplier: Number(surge.toFixed(2)),
      });
      if (res.data) {
        const created = res.data;
        setCities((prev) => [...prev, created]);
        setSelectedCityId(created.id);
        setCreateOpen(false);
        setCreateName('');
        setCreateSlug('');
        setNotice(`Created service area "${created.name}".`);
      }
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create city.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddLandmark(e: FormEvent) {
    e.preventDefault();
    if (!selectedCityId || !newName.trim() || !newZone.trim()) return;
    setBusyId('add-landmark');
    setError(null);
    try {
      await api.campuses.createLandmark(selectedCityId, {
        name: newName.trim(),
        zoneCode: newZone.trim(),
        lat: Number(newLat),
        lng: Number(newLng),
      });
      setNewName('');
      setNewZone('');
      await loadLandmarks(selectedCityId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add landmark.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeactivateLandmark(landmarkId: string) {
    if (!selectedCityId) return;
    setBusyId(landmarkId);
    setError(null);
    try {
      await api.campuses.deactivateLandmark(selectedCityId, landmarkId);
      await loadLandmarks(selectedCityId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove landmark.');
    } finally {
      setBusyId(null);
    }
  }

  const filteredCities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cities.filter((c) => {
      if (statusFilter === 'ACTIVE' && !c.active) return false;
      if (statusFilter === 'INACTIVE' && c.active) return false;
      const isSurge = Number(c.surgeMultiplier) !== 1;
      if (pricingFilter === 'SURGE' && !isSurge) return false;
      if (pricingFilter === 'DEFAULT' && isSurge) return false;
      if (q && !`${c.name} ${c.slug} ${c.currency}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [cities, search, statusFilter, pricingFilter]);

  const activeCount = cities.filter((c) => c.active).length;
  const inactiveCount = cities.length - activeCount;
  const customSurgeCount = cities.filter((c) => Number(c.surgeMultiplier) !== 1).length;
  const defaultPricingCount = cities.length - customSurgeCount;

  const previewBase = Number.isFinite(Number(editBaseFeeGhs)) ? Number(editBaseFeeGhs) : 0;
  const previewSurge = Number.isFinite(Number(editSurge)) ? Number(editSurge) : 1;
  const previewEffective = previewBase * previewSurge;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
            City &amp; Campus Pricing Management
          </h1>
          <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
            Manage live base fees, commission rates, debt limits, surge multipliers, and landmarks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadCities()}
            className="pressable h-9 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
          {session && (
            <button
              type="button"
              onClick={() => {
                setCreateError(null);
                setCreateOpen(true);
              }}
              className="pressable h-9 rounded-full bg-[#7c63f2] px-4 text-xs font-bold text-white hover:bg-[#6a4fe8]"
            >
              + Add City / Zone
            </button>
          )}
        </div>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Configured" value={String(cities.length)} />
        <StatCard label="Active" value={String(activeCount)} tone="ok" />
        <StatCard label="Inactive" value={String(inactiveCount)} tone={inactiveCount > 0 ? 'warn' : 'default'} />
        <StatCard label="Custom Surge" value={String(customSurgeCount)} tone="brand" />
        <StatCard label="Default 1.00x" value={String(defaultPricingCount)} />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-4 py-3 text-xs font-medium text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[var(--ok)]/30 bg-[var(--ok-tint)] px-4 py-3 text-xs font-medium text-[var(--ok)]"
        >
          {notice}
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:grid-cols-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search city / campus name or slug..."
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
        >
          <option value="ALL">All statuses</option>
          <option value="ACTIVE">Active only</option>
          <option value="INACTIVE">Inactive only</option>
        </select>
        <select
          value={pricingFilter}
          onChange={(e) => setPricingFilter(e.target.value as 'ALL' | 'SURGE' | 'DEFAULT')}
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
        >
          <option value="ALL">All pricing modes</option>
          <option value="SURGE">Custom surge (!= 1.00x)</option>
          <option value="DEFAULT">Default (1.00x)</option>
        </select>
      </div>

      {/* Cities Table */}
      {filteredCities.length === 0 ? (
        <EmptyState
          title="No matching cities or service areas"
          description="Try clearing your filters, or add a new city configuration."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3 font-bold">City / Service Area</th>
                  <th className="px-4 py-3 font-bold">Currency</th>
                  <th className="px-4 py-3 font-bold">Base Fee</th>
                  <th className="px-4 py-3 font-bold">Commission</th>
                  <th className="px-4 py-3 font-bold">Debt Limit</th>
                  <th className="px-4 py-3 font-bold">Surge</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredCities.map((city) => {
                  const surgeOn = Number(city.surgeMultiplier) !== 1;
                  return (
                    <tr
                      key={city.id}
                      onClick={() => setSelectedCityId(city.id)}
                      className={`cursor-pointer text-[var(--ink)] tabular-nums transition-colors ${
                        selectedCityId === city.id
                          ? 'bg-[var(--brand-tint)]/35'
                          : 'hover:bg-[var(--surface)]/70'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-bold">{city.name}</div>
                        <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                          {city.slug}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold">{city.currency}</td>
                      <td className="px-4 py-3">
                        {formatMinorCurrency(city.baseFeeMinor, city.currency)}
                      </td>
                      <td className="px-4 py-3">{(city.commissionBps / 100).toFixed(2)}%</td>
                      <td className="px-4 py-3">
                        {formatMinorCurrency(city.debtLimitMinor, city.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill
                          label={`${Number(city.surgeMultiplier).toFixed(2)}x`}
                          tone={surgeOn ? 'warn' : 'default'}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill
                          label={city.active ? 'Active' : 'Inactive'}
                          tone={city.active ? 'ok' : 'danger'}
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {session ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(city);
                            }}
                            className="pressable rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
                          >
                            Edit pricing
                          </button>
                        ) : (
                          <span className="text-[11px] text-[var(--ink-muted)]">Sign in</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Landmarks Panel */}
      {selectedCityId && (
        <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
          <div>
            <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
              Verified Landmarks ({landmarks.length})
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              PostGIS WGS-84 coordinates served to senders, couriers, and dispatch pricing.
            </p>
          </div>

          {session && (
            <form onSubmit={handleAddLandmark} className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Landmark name"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)] sm:col-span-2"
              />
              <input
                required
                value={newZone}
                onChange={(e) => setNewZone(e.target.value)}
                placeholder="Zone (e.g. Central / Anaji)"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  required
                  type="number"
                  step="any"
                  value={newLat}
                  onChange={(e) => setNewLat(e.target.value)}
                  placeholder="Lat"
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
                <input
                  required
                  type="number"
                  step="any"
                  value={newLng}
                  onChange={(e) => setNewLng(e.target.value)}
                  placeholder="Lng"
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
              </div>
              <button
                type="submit"
                disabled={busyId === 'add-landmark' || !newName.trim()}
                className="pressable h-10 rounded-xl bg-[#7c63f2] px-4 text-xs font-bold text-white hover:bg-[#6a4fe8] disabled:opacity-50"
              >
                Add landmark
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {landmarks.map((lm) => (
              <div
                key={lm.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs"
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

      <ApiGapBanner title="Pricing history & region metadata">
        The backend does not yet provide a <strong>pricing change audit/history endpoint</strong>,
        nor separate <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">region</code>,{' '}
        <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">country</code>, or
        min/max price cap fields. No synthetic pricing history is displayed.
      </ApiGapBanner>

      {/* Edit Pricing Modal */}
      <DetailModal
        open={Boolean(editingCity)}
        title={editingCity ? `Edit Pricing: ${editingCity.name}` : ''}
        subtitle={editingCity?.slug}
        onClose={() => setEditingCity(null)}
      >
        {editingCity && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (validateEditForm()) setConfirmSaveOpen(true);
            }}
            className="space-y-4 text-xs"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-bold text-[var(--ink)]">
                  Base Fee ({editingCity.currency})
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={editBaseFeeGhs}
                  onChange={(e) => setEditBaseFeeGhs(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-[var(--ink)]">Commission (%)</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={editCommissionPct}
                  onChange={(e) => setEditCommissionPct(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-[var(--ink)]">
                  Courier Debt Limit ({editingCity.currency})
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={editDebtLimitGhs}
                  onChange={(e) => setEditDebtLimitGhs(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-[var(--ink)]">
                  Surge Multiplier (0.50 – 5.00x)
                </label>
                <input
                  required
                  type="number"
                  step="0.05"
                  value={editSurge}
                  onChange={(e) => setEditSurge(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5">
              <input
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
                className="h-4 w-4 accent-[#7c63f2]"
              />
              <span className="font-semibold text-[var(--ink)]">
                Service area active (visible to customers)
              </span>
            </label>

            {/* Live Preview */}
            <div className="rounded-xl border border-[var(--brand)]/30 bg-[var(--brand-tint)] p-3.5">
              <div className="text-[11px] font-bold text-[var(--brand-ink)] uppercase">
                Live Base Fee Preview
              </div>
              <div className="mt-1 text-sm font-extrabold text-[var(--ink)] tabular-nums">
                {editingCity.currency} {previewBase.toFixed(2)} × {previewSurge.toFixed(2)}x ={' '}
                {editingCity.currency} {previewEffective.toFixed(2)}
              </div>
            </div>

            {editValidationError && (
              <div
                role="alert"
                className="rounded-xl bg-[var(--danger-tint)] px-3.5 py-2 font-medium text-[var(--danger)]"
              >
                {editValidationError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCity(null)}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 font-bold text-[var(--ink)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="pressable rounded-xl bg-[#7c63f2] px-5 py-2 font-bold text-white hover:bg-[#6a4fe8]"
              >
                Review &amp; Save
              </button>
            </div>
          </form>
        )}
      </DetailModal>

      {/* Create City Modal */}
      <DetailModal
        open={createOpen}
        title="Create City / Service Area"
        subtitle="POST /api/v1/campuses"
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreateCity} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-[var(--ink)]">Display Name</label>
              <input
                required
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="e.g. Accra Metro"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[var(--ink)]">Slug</label>
              <input
                required
                value={createSlug}
                onChange={(e) => setCreateSlug(e.target.value)}
                placeholder="e.g. accra-metro"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[var(--ink)]">Currency (ISO)</label>
              <input
                required
                maxLength={3}
                value={createCurrency}
                onChange={(e) => setCreateCurrency(e.target.value.toUpperCase())}
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[var(--ink)]">Base Fee</label>
              <input
                required
                type="number"
                step="0.01"
                value={createBaseFeeGhs}
                onChange={(e) => setCreateBaseFeeGhs(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[var(--ink)]">Commission (%)</label>
              <input
                required
                type="number"
                step="0.01"
                value={createCommissionPct}
                onChange={(e) => setCreateCommissionPct(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[var(--ink)]">Debt Limit</label>
              <input
                required
                type="number"
                step="0.01"
                value={createDebtLimitGhs}
                onChange={(e) => setCreateDebtLimitGhs(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[var(--ink)]">Surge Multiplier</label>
              <input
                required
                type="number"
                step="0.05"
                value={createSurge}
                onChange={(e) => setCreateSurge(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
          </div>

          {createError && (
            <div
              role="alert"
              className="rounded-xl bg-[var(--danger-tint)] px-3.5 py-2 font-medium text-[var(--danger)]"
            >
              {createError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 font-bold text-[var(--ink)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyId === 'create-city'}
              className="pressable rounded-xl bg-[#7c63f2] px-5 py-2 font-bold text-white hover:bg-[#6a4fe8] disabled:opacity-50"
            >
              {busyId === 'create-city' ? 'Creating...' : 'Create City'}
            </button>
          </div>
        </form>
      </DetailModal>

      <ConfirmDialog
        open={confirmSaveOpen}
        title="Confirm pricing update?"
        description={
          editingCity
            ? `Save updated pricing for ${editingCity.name}: base fee ${editingCity.currency} ${previewBase.toFixed(
                2,
              )}, commission ${editCommissionPct}%, surge ${previewSurge.toFixed(2)}x, status ${
                editActive ? 'Active' : 'Inactive'
              }.`
            : ''
        }
        confirmLabel="Save changes"
        busy={busyId === editingCity?.id}
        onConfirm={() => void savePricing()}
        onClose={() => setConfirmSaveOpen(false)}
      />
    </div>
  );
}
