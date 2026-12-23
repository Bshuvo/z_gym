import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, ConfirmDialog, DataTable, EmptyState, ErrorMessage, FilterSelect, LoadingState, PageHeader, Pagination, StatusBadge } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { Booking, BookingStatus } from '../types';
import { formatDateTime, fullName } from '../utils/format';

export default function BookingsPage() {
  const user = useCurrentUser();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [when, setWhen] = useState('upcoming');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);

  // The server decides which bookings this role may see; we only add filters.
  const bookings = useQuery({
    queryKey: ['bookings', { when, status, page }],
    queryFn: () => api.getPage<Booking>('/bookings', { when, status, page, pageSize: 10 }),
    placeholderData: (p) => p,
  });

  const changeStatus = useMutation({
    mutationFn: ({ id, next }: { id: number; next: BookingStatus }) => api.patch(`/bookings/${id}/status`, { status: next }),
    onSuccess: () => { toast.success('Booking updated.'); queryClient.invalidateQueries(); setCancelTarget(null); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const canManage = user.role === 'ADMIN' || user.role === 'TRAINER';

  return (
    <>
      <PageHeader title="Bookings" subtitle={user.role === 'MEMBER' ? 'Your trainer sessions.' : user.role === 'TRAINER' ? 'Your schedule.' : 'All trainer sessions.'} actions={user.role !== 'TRAINER' && <Link to="/trainers" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Book a session</Link>} />
      <div className="mb-4 flex flex-wrap gap-3">
        <FilterSelect label="Show" value={when} onChange={(v) => { setWhen(v); setPage(1); }} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }, { value: 'all', label: 'All' }]} />
        <FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: '', label: 'Any' }, { value: 'CONFIRMED', label: 'Confirmed' }, { value: 'PENDING', label: 'Pending' }, { value: 'COMPLETED', label: 'Completed' }, { value: 'CANCELLED', label: 'Cancelled' }]} />
      </div>
      {bookings.isLoading && <LoadingState />}
      {bookings.error && <ErrorMessage error={bookings.error} onRetry={() => bookings.refetch()} />}
      {bookings.data && bookings.data.items.length === 0 && <EmptyState title="No bookings found" hint="Booked sessions will appear here." />}
      {bookings.data && bookings.data.items.length > 0 && (
        <>
          <DataTable
            rows={bookings.data.items}
            rowKey={(b) => b.id}
            columns={[
              { header: 'When', cell: (b) => <div><p className="font-medium">{formatDateTime(b.startTime)}</p><p className="text-xs text-slate-500">until {formatDateTime(b.endTime)}</p></div> },
              { header: 'Member', cell: (b) => (user.role === 'MEMBER' ? fullName(b.member.user) : <Link to={`/members/${b.member.id}`} className="hover:underline">{fullName(b.member.user)}</Link>) },
              { header: 'Trainer', cell: (b) => <Link to={`/trainers/${b.trainer.id}`} className="hover:underline">{fullName(b.trainer.user)}</Link> },
              { header: 'Status', cell: (b) => <StatusBadge status={b.status} /> },
              { header: 'Notes', cell: (b) => b.notes ?? '-' },
              {
                header: 'Actions',
                cell: (b) => {
                  const started = new Date(b.startTime) <= new Date();
                  return (
                    <div className="flex flex-wrap gap-1">
                      {canManage && b.status === 'PENDING' && <Button variant="ghost" small onClick={() => changeStatus.mutate({ id: b.id, next: 'CONFIRMED' })}>Confirm</Button>}
                      {canManage && b.status === 'CONFIRMED' && started && <Button variant="ghost" small onClick={() => changeStatus.mutate({ id: b.id, next: 'COMPLETED' })}>Mark completed</Button>}
                      {(b.status === 'PENDING' || b.status === 'CONFIRMED') && (user.role !== 'MEMBER' || !started) && <Button variant="ghost" small onClick={() => setCancelTarget(b)}>Cancel</Button>}
                    </div>
                  );
                },
              },
            ]}
          />
          <Pagination meta={bookings.data.meta} onPageChange={setPage} />
        </>
      )}
      <ConfirmDialog open={cancelTarget !== null} danger title="Cancel this session?" message="The time slot becomes free for other bookings. A cancelled session cannot be restored." confirmLabel="Cancel session" loading={changeStatus.isPending} onCancel={() => setCancelTarget(null)} onConfirm={() => cancelTarget && changeStatus.mutate({ id: cancelTarget.id, next: 'CANCELLED' })} />
    </>
  );
}
