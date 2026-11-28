import { useEffect, useState, type FormEvent } from 'react';
import {
  api,
  DEFAULT_UNIVERSITY_ID,
  formatMinorCurrency,
  type DeliveryOrderResponse,
  type RunnerKycResponse,
  type TransportMode,
  type WalletSummaryResponse,
  type WalletTransactionResponse,
} from '@digiyac/shared';
import { KycStatusBadge, OrderStatusBadge } from '../components/StatusBadge';
import { useSession } from '../hooks/useSession';

interface CourierHubPageProps {
  onRequireAuth: () => void;
}

export function CourierHubPage({ onRequireAuth }: CourierHubPageProps) {
  const session = useSession();

  const [kyc, setKyc] = useState<RunnerKycResponse | null>(null);
  const [kycMissing, setKycMissing] = useState(false);
  const [wallet, setWallet] = useState<WalletSummaryResponse | null>(null);
  const [transactions, setTransactions] = useState<WalletTransactionResponse[]>([]);
  const [activeOrders, setActiveOrders] = useState<DeliveryOrderResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // KYC form state
  const [matricNumber, setMatricNumber] = useState('');
  const [bankCode, setBankCode] = useState('058');
  const [accountNumber, setAccountNumber] = useState('');
  const [idDocumentUrl, setIdDocumentUrl] = useState('');
  const [liveSelfieUrl, setLiveSelfieUrl] = useState('');
  const [guarantorPhone, setGuarantorPhone] = useState('');
  const [transportMode, setTransportMode] = useState<TransportMode>('FOOT');
  const [kycSubmitting, setKycSubmitting] = useState(false);

  // Trip action state
  const [claimOrderId, setClaimOrderId] = useState('');
  const [pickupCodeByOrder, setPickupCodeByOrder] = useState<Record<string, string>>({});
  const [photoUrlByOrder, setPhotoUrlByOrder] = useState<Record<string, string>>({});
  const [otpByOrder, setOtpByOrder] = useState<Record<string, string>>({});
  const [busyAction, setBusyAction] = useState(false);

  async function loadCourierWorkspace() {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const [walletRes, txRes, activeRes] = await Promise.all([
        api.wallets.me('NGN'),
        api.wallets.myTransactions('NGN'),
        api.deliveries.runnerActive(),
      ]);
      setWallet(walletRes.data);
      setTransactions(txRes.data ?? []);
      setActiveOrders(activeRes.data ?? []);

      try {
        const kycRes = await api.runners.myKyc();
        setKyc(kycRes.data);
        setKycMissing(false);
      } catch {
        setKyc(null);
        setKycMissing(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load courier workspace');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadCourierWorkspace();
  }, [session?.user.id]);

  async function handleSubmitKyc(e: FormEvent) {
    e.preventDefault();
    if (!session) return;
    setKycSubmitting(true);
    setError(null);
    try {
      const res = await api.runners.submitKyc({
        universityId: session.user.universityId ?? DEFAULT_UNIVERSITY_ID,
        matricNumber,
        bankCode,
        accountNumber,
        idDocumentUrl,
        liveSelfieUrl,
        guarantorPhone,
        transportMode,
      });
      setKyc(res.data);
      setKycMissing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'KYC submission failed');
    } finally {
      setKycSubmitting(false);
    }
  }

  async function runTripAction(fn: () => Promise<unknown>) {
    setBusyAction(true);
    setError(null);
    try {
      await fn();
      await loadCourierWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyAction(false);
    }
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center sm:p-8">
        <h1 className="text-base font-semibold text-[var(--ink)]">Campus Courier Hub</h1>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Sign in with your student account to complete courier KYC, claim campus deliveries, and track earnings.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="pressable hover-brand mt-4 min-h-10 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-xs font-semibold text-white"
        >
          Sign in to continue
        </button>
      </div>
    );
  }

  if (loading && !wallet) {
    return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="h-36 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)] lg:col-span-5" />
        <div className="h-48 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)] lg:col-span-7" />
      </div>
    );
  }

  const debtRatioPct =
    wallet && wallet.debtLimitMinor > 0 && wallet.availableBalanceMinor < 0
      ? Math.min(100, Math.round((Math.abs(wallet.availableBalanceMinor) / wallet.debtLimitMinor) * 100))
      : 0;

  return (
    <div className="space-y-4">
      {error && (
        <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-3 py-2 text-xs font-medium text-[var(--danger)]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="space-y-4 lg:col-span-5">
          {wallet && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--ink-muted)]">Courier Wallet Balance</span>
                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    wallet.cashDeliveriesLocked
                      ? 'bg-[var(--danger-tint)] text-[var(--danger)]'
                      : 'bg-[var(--ok-tint)] text-[var(--ok)]'
                  }`}
                >
                  {wallet.cashDeliveriesLocked ? 'Cash Pings Paused' : 'Eligible for All Trips'}
                </span>
              </div>
              <div className="mt-1 text-2xl font-bold text-[var(--ink)] tabular-nums">
                {formatMinorCurrency(wallet.availableBalanceMinor, wallet.currency)}
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)] tabular-nums">
                <span>Locked: {formatMinorCurrency(wallet.lockedBalanceMinor, wallet.currency)}</span>
                <span>Commission limit: {formatMinorCurrency(-wallet.debtLimitMinor, wallet.currency)}</span>
              </div>
              {debtRatioPct > 0 && (
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                  <div
                    className="h-full rounded-full bg-[var(--warn)]"
                    style={{ width: `${debtRatioPct}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {kyc ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-[var(--ink)]">
                  {kyc.matricNumber} · {kyc.transportMode}
                </div>
                <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                  Tier {kyc.trustTier} · Rating {kyc.ratingAvg}
                </div>
              </div>
              <KycStatusBadge status={kyc.kycStatus} />
            </div>
          ) : kycMissing ? (
            <form onSubmit={handleSubmitKyc} className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
              <div>
                <h2 className="text-sm font-semibold text-[var(--ink)]">Apply as a Campus Courier</h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Submit your student credentials once for verification.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {(['FOOT', 'BICYCLE', 'SCOOTER', 'BIKE'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTransportMode(mode)}
                    className={`pressable min-h-10 rounded-xl border py-2 text-[11px] font-semibold ${
                      transportMode === mode
                        ? 'border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand)]'
                        : 'border-[var(--border)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <input
                required
                value={matricNumber}
                onChange={(e) => setMatricNumber(e.target.value)}
                placeholder="Matric number (e.g. ENG/2023/041)"
                className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  required
                  inputMode="numeric"
                  value={bankCode}
                  onChange={(e) => setBankCode(e.target.value)}
                  placeholder="Bank code"
                  className="rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
                <input
                  required
                  inputMode="numeric"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="10-digit account"
                  className="rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)] sm:col-span-2"
                />
              </div>
              <input
                required
                value={idDocumentUrl}
                onChange={(e) => setIdDocumentUrl(e.target.value)}
                placeholder="Student ID card URL"
                className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
              <input
                required
                value={liveSelfieUrl}
                onChange={(e) => setLiveSelfieUrl(e.target.value)}
                placeholder="Live selfie URL"
                className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
              <input
                required
                type="tel"
                value={guarantorPhone}
                onChange={(e) => setGuarantorPhone(e.target.value)}
                placeholder="Campus guarantor phone"
                className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />

              <button
                type="submit"
                disabled={kycSubmitting}
                className="pressable hover-brand min-h-11 w-full rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {kycSubmitting ? 'Submitting KYC...' : 'Submit courier KYC'}
              </button>
            </form>
          ) : null}

          {kyc?.kycStatus === 'APPROVED' && (
            <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-[var(--ink)]">Claim Delivery by Order ID</h2>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={claimOrderId}
                  onChange={(e) => setClaimOrderId(e.target.value)}
                  placeholder="Paste order UUID"
                  className="min-w-0 flex-1 rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
                <button
                  type="button"
                  disabled={busyAction || !claimOrderId.trim()}
                  onClick={() =>
                    void runTripAction(async () => {
                      await api.deliveries.accept(claimOrderId.trim());
                      setClaimOrderId('');
                    })
                  }
                  className="pressable hover-brand min-h-10 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Claim delivery
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4 lg:col-span-7">
          {activeOrders.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[var(--ink)]">Active Courier Trips</h2>
              {activeOrders.map((order) => (
                <div key={order.id} className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--ink)]">{order.trackingCode}</div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {order.pickupLabel} to {order.dropoffLabel}
                      </div>
                    </div>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  {order.status === 'ASSIGNED' && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() =>
                        void runTripAction(() =>
                          api.deliveries.arrivePickup(order.id, { lat: order.pickupLat, lng: order.pickupLng }),
                        )
                      }
                      className="pressable hover-brand min-h-10 w-full rounded-xl bg-[var(--brand)] px-4 py-2.5 text-xs font-semibold text-white"
                    >
                      Confirm arrival at pickup
                    </button>
                  )}

                  {order.status === 'ARRIVED_PICKUP' && (
                    <div className="space-y-2">
                      <input
                        inputMode="numeric"
                        maxLength={4}
                        value={pickupCodeByOrder[order.id] ?? ''}
                        onChange={(e) => setPickupCodeByOrder((p) => ({ ...p, [order.id]: e.target.value }))}
                        placeholder="4-digit pickup code"
                        className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                      />
                      <input
                        value={photoUrlByOrder[order.id] ?? 'https://cdn.digiyac.app/pickup-proof.jpg'}
                        onChange={(e) => setPhotoUrlByOrder((p) => ({ ...p, [order.id]: e.target.value }))}
                        placeholder="Pickup photo URL"
                        className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                      />
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          void runTripAction(() =>
                            api.deliveries.confirmPickup(order.id, {
                              pickupCode: pickupCodeByOrder[order.id] ?? '',
                              pickupPhotoUrl: photoUrlByOrder[order.id] ?? 'https://cdn.digiyac.app/pickup-proof.jpg',
                            }),
                          )
                        }
                        className="pressable hover-brand min-h-10 w-full rounded-xl bg-[var(--brand)] px-4 py-2.5 text-xs font-semibold text-white"
                      >
                        Confirm pickup &amp; start trip
                      </button>
                    </div>
                  )}

                  {order.status === 'IN_TRANSIT' && (
                    <div className="space-y-2">
                      {!order.arrivedDropoffAt && (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() =>
                            void runTripAction(() =>
                              api.deliveries.arriveDropoff(order.id, { lat: order.dropoffLat, lng: order.dropoffLng }),
                            )
                          }
                          className="pressable hover-surface min-h-10 w-full rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold text-[var(--ink)]"
                        >
                          Mark arrived at drop-off gate
                        </button>
                      )}
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          inputMode="numeric"
                          maxLength={4}
                          autoComplete="one-time-code"
                          value={otpByOrder[order.id] ?? ''}
                          onChange={(e) => setOtpByOrder((p) => ({ ...p, [order.id]: e.target.value }))}
                          placeholder="4-digit recipient OTP"
                          className="min-w-0 flex-1 rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                        />
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() =>
                            void runTripAction(() =>
                              api.deliveries.complete(order.id, { deliveryOtp: otpByOrder[order.id] ?? '' }),
                            )
                          }
                          className="pressable hover-brand min-h-10 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white"
                        >
                          Verify OTP
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {transactions.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-[var(--ink)]">Recent Ledger Entries</h2>
              <div className="divide-y divide-[var(--border)]">
                {transactions.slice(0, 6).map((tx) => (
                  <div key={tx.postingId} className="flex items-center justify-between gap-3 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--ink)]">{tx.description}</div>
                      <div className="text-[11px] text-[var(--ink-muted)]">{tx.referenceType ?? tx.direction}</div>
                    </div>
                    <div
                      className={`shrink-0 font-semibold tabular-nums ${
                        tx.signedDeltaMinor >= 0 ? 'text-[var(--ok)]' : 'text-[var(--ink)]'
                      }`}
                    >
                      {tx.signedDeltaMinor >= 0 ? '+' : ''}
                      {formatMinorCurrency(tx.signedDeltaMinor, tx.currency)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeOrders.length === 0 && transactions.length === 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
              <h2 className="text-sm font-semibold text-[var(--ink)]">No active courier trips yet</h2>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Once your courier KYC is approved, claimed campus deliveries and wallet ledger postings will appear here.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
