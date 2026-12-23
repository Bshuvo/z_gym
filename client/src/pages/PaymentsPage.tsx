import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import PaymentModal from '../components/PaymentModal';
import { Button, ConfirmDialog, DataTable, EmptyState, ErrorMessage, FilterSelect, LoadingState, PageHeader, Pagination, SearchInput, StatCard, StatusBadge } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';
import { useDebounce } from '../hooks/useDebounce';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { Payment, PaymentStatus } from '../types';
import { formatDateTime, formatMoney, fullName, humanize } from '../utils/format';

export default function PaymentsPage() {
  const user = useCurrentUser();
  const isAdmin = user.role === 'ADMIN';
  const toast = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [method, setMethod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [recording, setRecording] = useState(false);
  const [change, setChange] = useState<{ payment: Payment; status: PaymentStatus } | null>(null);
  const debouncedSearch = useDebounce(search);

  const filterSetter = <T,>(setter: (value: T) => void) => (value: T) => { setter(value); setPage(1); };

  const payments = useQuery({
    queryKey: ['payments', { debouncedSearch, status, method, from, to, page }],
    queryFn: () => api.getPage<Payment>('/payments', { search: debouncedSearch, status, method, from, to, page, pageSize: 10 }),
    placeholderData: (p) => p,
  });

  const updateStatus = useMutation({
    mutationFn: ({ payment, status: next }: { payment: Payment; status: PaymentStatus }) => api.patch(`/payments/${payment.id}/status`, { status: next }),
    onSuccess: () => { toast.success('Payment status updated.'); queryClient.invalidateQueries(); setChange(null); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <>
      <PageHeader title="Payments" subtitle="Offline payments recorded by the front desk (cash, card machine, bank transfer)." actions={<Button onClick={() => setRecording(true)}>Record payment</Button>} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchInput value={search} onChange={filterSetter(setSearch)} placeholder="Receipt reference" label="Search by receipt reference" />
        <FilterSelect label="Status" value={status} onChange={filterSetter(setStatus)} options={[{ value: '', label: 'All' }, { value: 'PAID', label: 'Paid' }, { value: 'PENDING', label: 'Pending' }, { value: 'FAILED', label: 'Failed' }, { value: 'CANCELLED', label: 'Cancelled' }]} />
        <FilterSelect label="Method" value={method} onChange={filterSetter(setMethod)} options={[{ value: '', label: 'All' }, { value: 'CASH', label: 'Cash' }, { value: 'CARD', label: 'Card' }, { value: 'BANK_TRANSFER', label: 'Bank transfer' }]} />
        <label className="flex flex-col text-sm text-slate-600">From<input type="date" value={from} onChange={(e) => filterSetter(setFrom)(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900" /></label>
        <label className="flex flex-col text-sm text-slate-600">To<input type="date" value={to} onChange={(e) => filterSetter(setTo)(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900" /></label>
      </div>

      {payments.data?.meta.collected !== undefined && (
        <div className="mb-4 max-w-xs"><StatCard label="Collected (paid only)" value={formatMoney(payments.data.meta.collected)} hint="For the current filters" /></div>
      )}

      {payments.isLoading && <LoadingState />}
      {payments.error && <ErrorMessage error={payments.error} onRetry={() => payments.refetch()} />}
      {payments.data && payments.data.items.length === 0 && <EmptyState title="No payments found" hint="Try different filters, or record a payment." />}
      {payments.data && payments.data.items.length > 0 && (
        <>
          <DataTable
            rows={payments.data.items}
            rowKey={(p) => p.id}
            columns={[
              { header: 'Date', cell: (p) => formatDateTime(p.paidAt) },
              { header: 'Receipt', cell: (p) => <Link to={`/payments/${p.id}/receipt`} className="font-mono text-brand-700 hover:underline">{p.receiptReference}</Link> },
              { header: 'Member', cell: (p) => <Link to={`/members/${p.member.id}`} className="hover:underline">{fullName(p.member.user)}</Link> },
              { header: 'Plan', cell: (p) => p.membership?.plan.name ?? '-' },
              { header: 'Method', cell: (p) => humanize(p.method) },
              { header: 'Amount', cell: (p) => formatMoney(p.amount) },
              { header: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
              ...(isAdmin ? [{ header: 'Actions', cell: (p: Payment) => (
                <div className="flex gap-1">
                  {p.status === 'PENDING' && <Button variant="ghost" small onClick={() => setChange({ payment: p, status: 'PAID' })}>Mark paid</Button>}
                  {(p.status === 'PAID' || p.status === 'PENDING') && <Button variant="ghost" small onClick={() => setChange({ payment: p, status: 'CANCELLED' })}>Cancel</Button>}
                </div>
              ) }] : []),
            ]}
          />
          <Pagination meta={payments.data.meta} onPageChange={setPage} />
        </>
      )}

      <PaymentModal open={recording} onClose={() => setRecording(false)} />
      <ConfirmDialog open={change !== null} danger={change?.status === 'CANCELLED'} title={change?.status === 'PAID' ? 'Mark payment as paid?' : 'Cancel this payment?'} message={change?.status === 'PAID' ? 'It will count as collected revenue.' : 'A cancelled payment is no longer counted as revenue.'} confirmLabel={change?.status === 'PAID' ? 'Mark paid' : 'Cancel payment'} loading={updateStatus.isPending} onCancel={() => setChange(null)} onConfirm={() => change && updateStatus.mutate(change)} />
    </>
  );
}
