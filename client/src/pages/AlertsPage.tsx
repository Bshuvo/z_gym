import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, DataTable, EmptyState, ErrorMessage, FilterSelect, LoadingState, PageHeader, Pagination, StatusBadge } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { RetentionAlert } from '../types';
import { formatDateTime, fullName } from '../utils/format';

export default function AlertsPage() {
  const user = useCurrentUser();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('OPEN');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);

  const alerts = useQuery({ queryKey: ['alerts', { status, type, page }], queryFn: () => api.getPage<RetentionAlert>('/alerts', { status, type, page, pageSize: 10 }), placeholderData: (p) => p });

  const resolve = useMutation({
    mutationFn: (id: number) => api.patch(`/alerts/${id}/resolve`),
    onSuccess: () => { toast.success('Alert resolved.'); queryClient.invalidateQueries(); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  // Runs the same code as the nightly cron job - handy for testing.
  const runNow = useMutation({
    mutationFn: () => api.post<{ inactivity: number; expiringSoon: number; attendanceDrop: number }>('/alerts/run'),
    onSuccess: (r) => { toast.success(`Check finished: ${r.inactivity} inactivity, ${r.expiringSoon} expiring, ${r.attendanceDrop} attendance-drop alert(s) created.`); queryClient.invalidateQueries(); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <>
      <PageHeader title="Retention alerts" subtitle="Rule-based reminders: members who stopped visiting, memberships about to end, and drops in attendance." actions={user.role === 'ADMIN' && <Button loading={runNow.isPending} onClick={() => runNow.mutate()}>Run retention check</Button>} />
      <div className="mb-4 flex flex-wrap gap-3">
        <FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: 'OPEN', label: 'Open' }, { value: 'RESOLVED', label: 'Resolved' }, { value: '', label: 'All' }]} />
        <FilterSelect label="Type" value={type} onChange={(v) => { setType(v); setPage(1); }} options={[{ value: '', label: 'All' }, { value: 'INACTIVITY', label: 'Inactivity' }, { value: 'EXPIRING_SOON', label: 'Expiring soon' }, { value: 'ATTENDANCE_DROP', label: 'Attendance drop' }]} />
      </div>
      {alerts.isLoading && <LoadingState />}
      {alerts.error && <ErrorMessage error={alerts.error} onRetry={() => alerts.refetch()} />}
      {alerts.data && alerts.data.items.length === 0 && <EmptyState title="No alerts" hint="Everything looks fine for this filter." />}
      {alerts.data && alerts.data.items.length > 0 && (
        <>
          <DataTable
            rows={alerts.data.items}
            rowKey={(a) => a.id}
            columns={[
              { header: 'Type', cell: (a) => <StatusBadge status={a.type} /> },
              { header: 'Member', cell: (a) => <Link to={`/members/${a.member.id}`} className="font-medium text-brand-700 hover:underline">{fullName(a.member.user)}</Link> },
              { header: 'Details', cell: (a) => a.message },
              { header: 'Created', cell: (a) => formatDateTime(a.createdAt) },
              { header: 'Status', cell: (a) => <StatusBadge status={a.status} /> },
              { header: 'Actions', cell: (a) => (a.status === 'OPEN' ? <Button variant="ghost" small loading={resolve.isPending} onClick={() => resolve.mutate(a.id)}>Mark resolved</Button> : null) },
            ]}
          />
          <Pagination meta={alerts.data.meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
