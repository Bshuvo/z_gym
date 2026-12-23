import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, ErrorMessage, LoadingState, PageHeader, StatusBadge } from '../components/ui';
import { api } from '../services/api';
import type { Receipt } from '../types';
import { formatDate, formatDateTime, formatMoney, humanize } from '../utils/format';

export default function ReceiptPage() {
  const { id } = useParams();
  const receipt = useQuery({ queryKey: ['receipt', Number(id)], queryFn: () => api.get<Receipt>(`/payments/${id}/receipt`) });

  if (receipt.isLoading) return <LoadingState />;
  if (receipt.error) return <ErrorMessage error={receipt.error} onRetry={() => receipt.refetch()} />;
  const r = receipt.data!;

  return (
    <>
      <div className="print:hidden">
        <PageHeader title="Payment receipt" actions={<Button onClick={() => window.print()}>Print receipt</Button>} />
      </div>
      <article className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-8 print:border-0">
        <header className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-semibold text-iron-900">{r.gymName}</h2>
            <p className="text-sm text-slate-600">Payment receipt</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-mono font-medium">{r.receiptReference}</p>
            <p className="text-slate-600">{formatDateTime(r.paidAt)}</p>
          </div>
        </header>
        <dl className="mt-4 grid grid-cols-3 gap-y-3 text-sm">
          <dt className="text-slate-500">Received from</dt><dd className="col-span-2">{r.member.name} ({r.member.email})</dd>
          {r.membership && (<>
            <dt className="text-slate-500">Membership</dt><dd className="col-span-2">{r.membership.planName}, {formatDate(r.membership.startDate)} to {formatDate(r.membership.endDate)}</dd>
            <dt className="text-slate-500">Plan price</dt><dd className="col-span-2">{formatMoney(r.membership.price)}</dd>
          </>)}
          <dt className="text-slate-500">Method</dt><dd className="col-span-2">{humanize(r.method)}</dd>
          <dt className="text-slate-500">Status</dt><dd className="col-span-2"><StatusBadge status={r.status} /></dd>
          {r.notes && (<><dt className="text-slate-500">Notes</dt><dd className="col-span-2">{r.notes}</dd></>)}
          {r.receivedBy && (<><dt className="text-slate-500">Received by</dt><dd className="col-span-2">{r.receivedBy}</dd></>)}
        </dl>
        <p className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 text-lg font-semibold">
          <span>Amount</span><span>{formatMoney(r.amount)}</span>
        </p>
      </article>
    </>
  );
}
