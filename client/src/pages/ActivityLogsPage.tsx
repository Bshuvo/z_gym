import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DataTable, EmptyState, ErrorMessage, FilterSelect, LoadingState, PageHeader, Pagination } from '../components/ui';
import { api } from '../services/api';
import type { ActivityLogItem } from '../types';
import { formatDateTime, fullName, humanize } from '../utils/format';

const ENTITIES = ['', 'Member', 'Membership', 'MembershipPlan', 'Payment', 'TrainerBooking', 'WorkoutPlan', 'RetentionAlert', 'User', 'Trainer'];

export default function ActivityLogsPage() {
  const [entity, setEntity] = useState('');
  const [page, setPage] = useState(1);
  const logs = useQuery({ queryKey: ['activity-logs', { entity, page }], queryFn: () => api.getPage<ActivityLogItem>('/activity-logs', { entity, page, pageSize: 20 }), placeholderData: (p) => p });

  return (
    <>
      <PageHeader title="Activity log" subtitle="Who did what. Passwords and tokens are never recorded." />
      <div className="mb-4"><FilterSelect label="Entity" value={entity} onChange={(v) => { setEntity(v); setPage(1); }} options={ENTITIES.map((e) => ({ value: e, label: e || 'All' }))} /></div>
      {logs.isLoading && <LoadingState />}
      {logs.error && <ErrorMessage error={logs.error} onRetry={() => logs.refetch()} />}
      {logs.data && logs.data.items.length === 0 && <EmptyState title="No activity recorded yet" />}
      {logs.data && logs.data.items.length > 0 && (
        <>
          <DataTable
            rows={logs.data.items}
            rowKey={(l) => l.id}
            columns={[
              { header: 'When', cell: (l) => formatDateTime(l.createdAt) },
              { header: 'Actor', cell: (l) => (l.actor ? `${fullName(l.actor)} (${humanize(l.actor.role)})` : 'System') },
              { header: 'Action', cell: (l) => <span className="font-mono text-xs">{l.action}</span> },
              { header: 'Entity', cell: (l) => `${l.entity}${l.entityId ? ` #${l.entityId}` : ''}` },
              { header: 'Details', cell: (l) => l.details ?? '-' },
            ]}
          />
          <Pagination meta={logs.data.meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
