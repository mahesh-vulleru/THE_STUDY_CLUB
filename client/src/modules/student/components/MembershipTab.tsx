import React, { useCallback, useEffect, useState } from 'react';
import { Check, CheckCircle2, Clock, Copy, CreditCard, Gift, RefreshCw } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { studentService } from '../studentService';
import {
  CreateSubscriptionResponse,
  MembershipPlan,
  StudentMembershipResponse,
  StudentSubscriptionItem,
} from '../types';

const formatCurrency = (amount: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-IN', { dateStyle: 'medium' });

const statusVariant = (status?: string | null) => {
  switch (status) {
    case 'ACTIVE':
    case 'PAID':
      return 'success' as const;
    case 'PENDING':
      return 'warning' as const;
    case 'EXPIRED':
    case 'FAILED':
    case 'CANCELLED':
      return 'danger' as const;
    default:
      return 'neutral' as const;
  }
};

export const MembershipTab: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const [membershipData, setMembershipData] = useState<StudentMembershipResponse | null>(null);
  const [history, setHistory] = useState<StudentSubscriptionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'QUARTERLY'>('MONTHLY');
  const [method, setMethod] = useState<'UPI' | 'CARD' | 'NET_BANKING' | 'CASH'>('UPI');
  const [promoCode, setPromoCode] = useState('');
  const [referral, setReferral] = useState<{ referralCode: string; shareMessage: string } | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [submittingPlanId, setSubmittingPlanId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [checkoutResult, setCheckoutResult] = useState<CreateSubscriptionResponse | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [membership, subs] = await Promise.all([
        studentService.getMembership(),
        studentService.getSubscriptions(),
      ]);
      setMembershipData(membership);
      setHistory(subs);
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to load membership details.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    studentService.getReferral().then(setReferral).catch(() => {});
  }, [loadData]);

  const handleSubscribe = async (plan: MembershipPlan) => {
    setSubmittingPlanId(plan._id);
    setActionError(null);
    setCheckoutResult(null);
    try {
      const res = await studentService.createSubscription({
        membershipId: plan._id,
        billingCycle,
        method,
        promoCode: promoCode.trim() || undefined,
      });
      setCheckoutResult(res);
      setPromoCode('');
      await loadData();
      onChanged?.();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not initiate membership purchase.';
      setActionError(message);
    } finally {
      setSubmittingPlanId(null);
    }
  };

  const handleToggleAutoRenew = async () => {
    const current = membershipData?.currentSubscription;
    if (!current) return;
    await studentService.toggleAutoRenew(current.id, !current.autoRenew);
    await loadData();
    onChanged?.();
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Card>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="mt-3 h-4 w-72" />
        </Card>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <Skeleton className="h-5 w-32" />
              <Skeleton className="mt-4 h-8 w-24" />
              <Skeleton className="mt-4 h-24 w-full" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error || !membershipData) {
    return <ErrorState message={error || 'Unable to load membership.'} onRetry={loadData} />;
  }

  const current = membershipData.currentSubscription;

  return (
    <div className="space-y-8">
      {/* Current Subscription */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
              <CreditCard className="h-4 w-4 text-[#B89550]" />
              Current Membership
            </div>
            {current ? (
              <>
                <h3 className="mt-2 font-serif text-2xl font-bold text-[#17251D]">
                  {current.plan?.name || 'Membership Plan'}
                </h3>
                <p className="mt-1 text-sm text-stone-600">
                  {formatDate(current.startDate)} – {formatDate(current.endDate)}
                  {current.plan?.accessHours ? ` · ${current.plan.accessHours}` : ''}
                </p>
              </>
            ) : (
              <>
                <h3 className="mt-2 font-serif text-2xl font-bold text-[#17251D]">
                  No active subscription
                </h3>
                <p className="mt-1 text-sm text-stone-600">
                  Choose a plan below to start or renew your Study Club membership.
                </p>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant(current?.status)}>{current?.status || 'NONE'}</Badge>
            {current && (
              <Button variant="outline" size="sm" onClick={handleToggleAutoRenew}>
                Auto-Renew: {current.autoRenew ? 'ON' : 'OFF'}
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={loadData}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
          </div>
        </div>
      </Card>

      {/* Server-state payment feedback */}
      {checkoutResult && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">
              Subscription initiated — payment status: {checkoutResult.payment.status}
            </p>
            <p className="mt-0.5">
              Plan: {checkoutResult.subscription.plan.name} · Amount:{' '}
              {formatCurrency(checkoutResult.payment.amount, checkoutResult.payment.currency)} ·
              Ref: <code className="font-mono">{checkoutResult.payment.transactionRef}</code>
            </p>
            <p className="mt-1 text-xs text-amber-800">
              Status updates automatically once verified by the payment server.
            </p>
          </div>
        </div>
      )}

      {actionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {/* Plan Browser */}
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <h3 className="font-serif text-xl font-bold text-[#17251D]">Browse Plans</h3>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-lg border border-stone-200 bg-white p-1 text-xs font-medium">
              {(['MONTHLY', 'QUARTERLY'] as const).map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  className={`rounded-md px-3 py-1.5 transition-colors cursor-pointer ${
                    billingCycle === cycle
                      ? 'bg-[#26382B] text-white'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {cycle === 'MONTHLY' ? 'Monthly (30d)' : 'Quarterly (90d)'}
                </button>
              ))}
            </div>
            <select
              value={method}
              onChange={(e) =>
                setMethod(e.target.value as 'UPI' | 'CARD' | 'NET_BANKING' | 'CASH')
              }
              aria-label="Payment method"
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-[#292B28]"
            >
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="NET_BANKING">Net Banking</option>
              <option value="CASH">Cash at Desk</option>
            </select>
            <input
              type="text"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="Promo code"
              maxLength={32}
              className="w-32 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-mono text-xs uppercase text-[#292B28]"
            />
          </div>
        </div>

        {membershipData.plans.length === 0 ? (
          <EmptyState
            title="No plans available"
            description="Membership plans are currently being updated. Check back shortly."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {membershipData.plans.map((plan) => {
              const displayPrice =
                billingCycle === 'QUARTERLY'
                  ? (plan.priceQuarterly ?? plan.priceMonthly * 3)
                  : plan.priceMonthly;
              const isCurrent =
                current?.plan?._id === plan._id && current?.status === 'ACTIVE';

              return (
                <Card
                  key={plan._id}
                  hover
                  className={`flex flex-col justify-between ${
                    plan.isPopular ? 'border-[#B89550] ring-1 ring-[#B89550]/30' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-serif text-xl font-bold text-[#17251D]">{plan.name}</h4>
                      {plan.isPopular && <Badge variant="gold">Popular</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-stone-600">{plan.tagline}</p>

                    <div className="mt-4">
                      <span className="font-serif text-3xl font-bold text-[#17251D]">
                        {formatCurrency(displayPrice, plan.currency)}
                      </span>
                      <span className="ml-1 text-xs text-stone-500">
                        / {billingCycle === 'QUARTERLY' ? '90 days' : '30 days'}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-stone-500">Access: {plan.accessHours}</p>

                    <ul className="mt-4 space-y-2 text-sm text-stone-700">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#26382B]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6">
                    {isCurrent ? (
                      <Button
                        variant="outline"
                        className="w-full"
                        isLoading={submittingPlanId === plan._id}
                        onClick={() => handleSubscribe(plan)}
                      >
                        <CheckCircle2 className="h-4 w-4" /> Renew Plan
                      </Button>
                    ) : (
                      <Button
                        className="w-full"
                        isLoading={submittingPlanId === plan._id}
                        onClick={() => handleSubscribe(plan)}
                      >
                        Choose Plan
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Referral Card */}
      {referral && (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-[#B89550]/40 bg-[#F5F0E6]/60">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-600">
              <Gift className="h-4 w-4 text-[#B89550]" /> Refer a Friend
            </p>
            <p className="mt-1 text-sm text-stone-700">
              Share your code:{' '}
              <span className="font-mono font-bold text-[#17251D]">{referral.referralCode}</span>
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await navigator.clipboard?.writeText(referral.referralCode);
              setCopiedRef(true);
              setTimeout(() => setCopiedRef(false), 2000);
            }}
          >
            <Copy className="h-3.5 w-3.5" /> {copiedRef ? 'Copied!' : 'Copy Code'}
          </Button>
        </Card>
      )}

      {/* Renewal History */}
      <Card>
        <h3 className="font-serif text-xl font-bold text-[#17251D]">Renewal History</h3>
        {history.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No subscription history yet"
              description="Your past and pending membership renewals will appear here."
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-stone-200 text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="pb-2 pr-4">Plan</th>
                  <th className="pb-2 pr-4">Period</th>
                  <th className="pb-2 pr-4">Status</th>
                  <th className="pb-2 pr-4">Amount</th>
                  <th className="pb-2 pr-4">Payment</th>
                  <th className="pb-2">Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-4 font-medium text-[#17251D]">
                      {item.plan?.name || 'Plan'}
                    </td>
                    <td className="py-3 pr-4 text-stone-600">
                      {formatDate(item.startDate)} – {formatDate(item.endDate)}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge variant={statusVariant(item.status)}>{item.status}</Badge>
                    </td>
                    <td className="py-3 pr-4 text-stone-700">
                      {item.payment
                        ? formatCurrency(item.payment.amount, item.payment.currency)
                        : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      {item.payment ? (
                        <Badge variant={statusVariant(item.payment.status)}>
                          {item.payment.status}
                        </Badge>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 font-mono text-xs text-stone-600">
                      {item.payment?.transactionRef || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
