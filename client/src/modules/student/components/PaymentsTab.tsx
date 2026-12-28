import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eye, HelpCircle, Receipt } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { studentService } from '../studentService';
import { StudentPaymentItem, StudentReceipt } from '../types';

const formatCurrency = (amount: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);

const statusVariant = (status: string) => {
  switch (status) {
    case 'PAID':
      return 'success' as const;
    case 'PENDING':
      return 'warning' as const;
    case 'FAILED':
      return 'danger' as const;
    default:
      return 'neutral' as const;
  }
};

export const PaymentsTab: React.FC = () => {
  const [payments, setPayments] = useState<StudentPaymentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<StudentReceipt | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const loadPayments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await studentService.getPayments();
      setPayments(data);
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load payments.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleViewReceipt = async (paymentId: string) => {
    setLoadingReceiptId(paymentId);
    try {
      const data = await studentService.getReceipt(paymentId);
      setReceipt(data);
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not load receipt.'
      );
    } finally {
      setLoadingReceiptId(null);
    }
  };

  const handleDownload = async () => {
    if (!receipt) return;
    setDownloading(true);
    try {
      await studentService.downloadReceiptText(receipt.payment.id, receipt.receiptNumber);
    } finally {
      setDownloading(false);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <Skeleton className="h-6 w-48" />
        <Skeleton className="mt-4 h-32 w-full" />
      </Card>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadPayments} />;
  }

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl font-bold text-[#17251D]">Payments &amp; Receipts</h3>
            <p className="text-sm text-stone-600">
              View transaction history and download server-generated receipts.
            </p>
          </div>
          <Link to="/contact">
            <Button variant="outline" size="sm">
              <HelpCircle className="h-4 w-4" /> Billing Support
            </Button>
          </Link>
        </div>

        {payments.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No transactions yet"
              description="Your membership and booking payments will appear here."
            />
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-stone-200 text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="pb-2 pr-4">Date</th>
                  <th className="pb-2 pr-4">Item</th>
                  <th className="pb-2 pr-4">Amount</th>
                  <th className="pb-2 pr-4">Method</th>
                  <th className="pb-2 pr-4">Status</th>
                  <th className="pb-2 pr-4">Reference</th>
                  <th className="pb-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {payments.map((p) => {
                  const item =
                    p.subscription?.membership?.name ||
                    p.booking?.space?.name ||
                    'Study Club Payment';
                  return (
                    <tr key={p.id}>
                      <td className="py-3 pr-4 text-stone-600">
                        {new Date(p.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                      </td>
                      <td className="py-3 pr-4 font-medium text-[#17251D]">{item}</td>
                      <td className="py-3 pr-4 font-semibold text-[#17251D]">
                        {formatCurrency(p.amount, p.currency)}
                      </td>
                      <td className="py-3 pr-4 text-stone-600">{p.method}</td>
                      <td className="py-3 pr-4">
                        <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-stone-600">
                        {p.transactionRef || '—'}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            isLoading={loadingReceiptId === p.id}
                            onClick={() => handleViewReceipt(p.id)}
                          >
                            <Eye className="h-3.5 w-3.5" /> Receipt
                          </Button>
                          {p.needsSupport && (
                            <Link to="/contact">
                              <Button variant="ghost" size="sm">
                                Support
                              </Button>
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        isOpen={!!receipt}
        onClose={() => setReceipt(null)}
        title={receipt ? `Receipt ${receipt.receiptNumber}` : 'Receipt'}
      >
        {receipt && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2 font-serif text-lg font-bold text-[#17251D]">
                <Receipt className="h-5 w-5 text-[#B89550]" />
                {receipt.organization}
              </div>
              <Badge variant={statusVariant(receipt.payment.status)}>
                {receipt.payment.status}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-stone-500">Billed To</p>
                <p className="font-semibold text-[#17251D]">{receipt.customer?.fullName}</p>
                <p className="text-stone-600">{receipt.customer?.email}</p>
              </div>
              <div>
                <p className="text-stone-500">Issued</p>
                <p className="font-semibold text-[#17251D]">
                  {new Date(receipt.issuedAt).toLocaleString('en-IN')}
                </p>
              </div>
              <div>
                <p className="text-stone-500">Item</p>
                <p className="font-semibold text-[#17251D]">{receipt.payment.item}</p>
              </div>
              <div>
                <p className="text-stone-500">Reference</p>
                <p className="font-mono font-semibold text-[#17251D]">
                  {receipt.payment.transactionRef || 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-stone-500">Method</p>
                <p className="font-semibold text-[#17251D]">{receipt.payment.method}</p>
              </div>
              <div>
                <p className="text-stone-500">Total Amount</p>
                <p className="text-base font-bold text-[#17251D]">
                  {formatCurrency(receipt.payment.amount, receipt.payment.currency)}
                </p>
              </div>
            </div>

            {receipt.supportNote && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                {receipt.supportNote}{' '}
                <Link to="/contact" className="font-semibold underline">
                  Contact Support
                </Link>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setReceipt(null)}>
                Close
              </Button>
              <Button size="sm" isLoading={downloading} onClick={handleDownload}>
                <Download className="h-3.5 w-3.5" /> Download Receipt
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
