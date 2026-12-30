import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Download, Eye, HelpCircle, LifeBuoy, Printer, Receipt } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { studentService } from '../studentService';
import { StudentPaymentItem, StudentReceipt, SupportTicketItem } from '../types';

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
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'PENDING' | 'FAILED'>('ALL');
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<StudentReceipt | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const [ticketOpen, setTicketOpen] = useState(false);
  const [ticketForm, setTicketForm] = useState({
    category: 'PAYMENT' as 'PAYMENT' | 'BOOKING' | 'MEMBERSHIP' | 'FACILITY' | 'OTHER',
    subject: '',
    message: '',
    paymentRef: '',
  });
  const [submittingTicket, setSubmittingTicket] = useState(false);

  const loadPayments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [payData, ticketData] = await Promise.all([
        studentService.getPayments(),
        studentService.getTickets(),
      ]);
      setPayments(payData);
      setTickets(ticketData);
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load payments.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const openSupportForRef = (ref?: string | null) => {
    setTicketForm({
      category: 'PAYMENT',
      subject: ref ? `Issue with payment ${ref}` : '',
      message: '',
      paymentRef: ref || '',
    });
    setTicketOpen(true);
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingTicket(true);
    try {
      await studentService.createTicket({
        category: ticketForm.category,
        subject: ticketForm.subject.trim(),
        message: ticketForm.message.trim(),
        paymentRef: ticketForm.paymentRef.trim() || undefined,
      });
      setTicketOpen(false);
      await loadPayments();
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleCloseTicket = async (id: string) => {
    await studentService.closeTicket(id);
    await loadPayments();
  };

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

  const [exportingCsv, setExportingCsv] = useState(false);

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      await studentService.downloadPaymentsCsv();
    } finally {
      setExportingCsv(false);
    }
  };

  const handlePrintReceipt = () => {
    if (!receipt) return;
    const total = receipt.payment.amount;
    const taxable = (total / 1.18).toFixed(2);
    const halfTax = ((total - Number(taxable)) / 2).toFixed(2);
    const win = window.open('', '_blank', 'width=720,height=640');
    if (!win) return;
    win.document.write(
      `<html><head><title>${receipt.receiptNumber}</title><style>body{font-family:system-ui,sans-serif;padding:32px;color:#17251D}h1{margin:0}table{width:100%;border-collapse:collapse;margin-top:20px}td,th{border:1px solid #ddd;padding:8px;text-align:left}</style></head><body>` +
        `<h1>${receipt.organization}</h1><p>Tax Invoice / Receipt: <strong>${receipt.receiptNumber}</strong></p>` +
        `<p>Billed To: ${receipt.customer?.fullName || ''} (${receipt.customer?.email || ''})</p>` +
        `<table><tr><th>Item</th><th>Method</th><th>Status</th><th>Taxable</th><th>CGST 9%</th><th>SGST 9%</th><th>Total</th></tr>` +
        `<tr><td>${receipt.payment.item}</td><td>${receipt.payment.method}</td><td>${receipt.payment.status}</td>` +
        `<td>${taxable}</td><td>${halfTax}</td><td>${halfTax}</td><td><strong>${receipt.payment.currency} ${total.toFixed(2)}</strong></td></tr></table>` +
        `<p style="margin-top:16px;font-size:12px;color:#666">Ref: ${receipt.payment.transactionRef || 'N/A'} · Issued: ${new Date(receipt.issuedAt).toLocaleString('en-IN')}</p>` +
        `</body></html>`
    );
    win.document.close();
    win.focus();
    win.print();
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

  const filteredPayments =
    statusFilter === 'ALL' ? payments : payments.filter((p) => p.status === statusFilter);
  const totalPaid = payments
    .filter((p) => p.status === 'PAID')
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl font-bold text-[#17251D]">Payments &amp; Receipts</h3>
            <p className="text-sm text-stone-600">
              View transaction history and download server-generated receipts.
              {totalPaid > 0 ? ` · Total paid: ${formatCurrency(totalPaid)}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {payments.length > 0 && (
              <Button variant="outline" size="sm" isLoading={exportingCsv} onClick={handleExportCsv}>
                <Download className="h-4 w-4" /> Export CSV (GST)
              </Button>
            )}
            <Button size="sm" onClick={() => openSupportForRef()}>
              <LifeBuoy className="h-4 w-4" /> New Support Ticket
            </Button>
            <Link to="/contact">
              <Button variant="outline" size="sm">
                <HelpCircle className="h-4 w-4" /> Contact Page
              </Button>
            </Link>
          </div>
        </div>

        {payments.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No transactions yet"
              description="Your membership and booking payments will appear here."
            />
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-medium">
              {(['ALL', 'PAID', 'PENDING', 'FAILED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full border px-3 py-1 cursor-pointer ${
                    statusFilter === st
                      ? 'border-[#26382B] bg-[#26382B] text-white'
                      : 'border-stone-300 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <div className="mt-4 overflow-x-auto">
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
                  {filteredPayments.map((p) => {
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
                        {p.transactionRef ? (
                          <button
                            type="button"
                            onClick={() => navigator.clipboard?.writeText(p.transactionRef!)}
                            title="Copy transaction reference"
                            className="inline-flex items-center gap-1 hover:text-[#17251D] cursor-pointer"
                          >
                            {p.transactionRef} <Copy className="h-3 w-3" />
                          </button>
                        ) : (
                          '—'
                        )}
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
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openSupportForRef(p.transactionRef)}
                            >
                              Raise Ticket
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>

      {/* Support Tickets */}
      <Card>
        <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-[#17251D]">
          <LifeBuoy className="h-5 w-5 text-[#B89550]" /> My Support Tickets
        </h3>
        {tickets.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500">No support tickets raised.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {tickets.map((t) => (
              <div
                key={t.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 p-4 sm:flex-row sm:items-start"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-stone-500">{t.reference}</span>
                    <Badge variant="neutral">{t.category}</Badge>
                    <Badge
                      variant={
                        t.status === 'RESOLVED'
                          ? 'success'
                          : t.status === 'CLOSED'
                            ? 'neutral'
                            : 'warning'
                      }
                    >
                      {t.status}
                    </Badge>
                  </div>
                  <p className="mt-1 font-semibold text-[#17251D]">{t.subject}</p>
                  <p className="mt-0.5 text-sm text-stone-600">{t.message}</p>
                  {t.paymentRef && (
                    <p className="mt-1 font-mono text-xs text-stone-500">Ref: {t.paymentRef}</p>
                  )}
                </div>
                {t.status !== 'CLOSED' && (
                  <Button variant="outline" size="sm" onClick={() => handleCloseTicket(t.id)}>
                    Close
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        isOpen={ticketOpen}
        onClose={() => setTicketOpen(false)}
        title="Raise Support Ticket"
      >
        <form onSubmit={handleCreateTicket} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#26382B]">
              Category
            </label>
            <select
              value={ticketForm.category}
              onChange={(e) =>
                setTicketForm((p) => ({
                  ...p,
                  category: e.target.value as 'PAYMENT' | 'BOOKING' | 'MEMBERSHIP' | 'FACILITY' | 'OTHER',
                }))
              }
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            >
              <option value="PAYMENT">Payment</option>
              <option value="BOOKING">Booking</option>
              <option value="MEMBERSHIP">Membership</option>
              <option value="FACILITY">Facility</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <Input
            label="Subject"
            value={ticketForm.subject}
            onChange={(e) => setTicketForm((p) => ({ ...p, subject: e.target.value }))}
            required
            minLength={3}
            maxLength={140}
          />
          <Input
            label="Payment Reference (Optional)"
            value={ticketForm.paymentRef}
            onChange={(e) => setTicketForm((p) => ({ ...p, paymentRef: e.target.value }))}
            maxLength={80}
          />
          <textarea
            value={ticketForm.message}
            onChange={(e) => setTicketForm((p) => ({ ...p, message: e.target.value }))}
            rows={3}
            required
            minLength={5}
            maxLength={1500}
            placeholder="Describe your issue..."
            className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" type="button" onClick={() => setTicketOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" isLoading={submittingTicket}>
              Submit Ticket
            </Button>
          </div>
        </form>
      </Modal>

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

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setReceipt(null)}>
                Close
              </Button>
              <Button variant="outline" size="sm" onClick={handlePrintReceipt}>
                <Printer className="h-3.5 w-3.5" /> Print / PDF
              </Button>
              <Button size="sm" isLoading={downloading} onClick={handleDownload}>
                <Download className="h-3.5 w-3.5" /> Download TXT
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
