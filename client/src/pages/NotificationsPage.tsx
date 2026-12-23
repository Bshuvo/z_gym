import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, EmptyState, ErrorMessage, FilterSelect, LoadingState, PageHeader, Pagination } from '../components/ui';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { NotificationItem } from '../types';
import { formatDateTime } from '../utils/format';

export default function NotificationsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [unread, setUnread] = useState('');
  const [page, setPage] = useState(1);

  const notifications = useQuery({ queryKey: ['notifications', 'list', { unread, page }], queryFn: () => api.getPage<NotificationItem>('/notifications', { unread, page, pageSize: 10 }), placeholderData: (p) => p });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });
  const markRead = useMutation({ mutationFn: (id: number) => api.patch(`/notifications/${id}/read`), onSuccess: refresh, onError: (e) => toast.error(errorMessage(e)) });
  const markAll = useMutation({ mutationFn: () => api.patch('/notifications/read-all'), onSuccess: () => { toast.success('All notifications marked as read.'); refresh(); }, onError: (e) => toast.error(errorMessage(e)) });

  return (
    <>
      <PageHeader title="Notifications" subtitle="Messages meant for you." actions={<Button variant="secondary" loading={markAll.isPending} onClick={() => markAll.mutate()}>Mark all as read</Button>} />
      <div className="mb-4"><FilterSelect label="Show" value={unread} onChange={(v) => { setUnread(v); setPage(1); }} options={[{ value: '', label: 'All' }, { value: 'true', label: 'Unread only' }]} /></div>
      {notifications.isLoading && <LoadingState />}
      {notifications.error && <ErrorMessage error={notifications.error} onRetry={() => notifications.refetch()} />}
      {notifications.data && notifications.data.items.length === 0 && <EmptyState title="You are all caught up" hint="New notifications will show up here." />}
      {notifications.data && notifications.data.items.length > 0 && (
        <>
          <ul className="space-y-3">
            {notifications.data.items.map((n) => (
              <li key={n.id} className={`rounded-xl border p-4 ${n.isRead ? 'border-slate-200 bg-white' : 'border-brand-100 bg-brand-50'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-iron-900">{n.title} {!n.isRead && <Badge tone="blue">New</Badge>}</p>
                    <p className="mt-1 text-sm text-slate-700">{n.message}</p>
                    <p className="mt-1 text-xs text-slate-500">{formatDateTime(n.createdAt)}</p>
                  </div>
                  {!n.isRead && <Button variant="ghost" small onClick={() => markRead.mutate(n.id)}>Mark as read</Button>}
                </div>
              </li>
            ))}
          </ul>
          <Pagination meta={notifications.data.meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
