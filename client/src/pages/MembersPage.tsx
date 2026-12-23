import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { DataTable, EmptyState, ErrorMessage, FilterSelect, LoadingState, PageHeader, Pagination, SearchInput, StatusBadge } from '../components/ui';
import { useDebounce } from '../hooks/useDebounce';
import { api } from '../services/api';
import type { Member } from '../types';
import { formatDate, fullName } from '../utils/format';

export default function MembersPage() {
  const [search, setSearch] = useState('');
  const [membershipStatus, setMembershipStatus] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search);

  // Every filter is part of the query key, so changing a filter automatically fetches fresh data.
  const members = useQuery({
    queryKey: ['members', { debouncedSearch, membershipStatus, status, page }],
    queryFn: () => api.getPage<Member>('/members', { search: debouncedSearch, membershipStatus, status, page, pageSize: 10 }),
    placeholderData: (previous) => previous, // keep showing old rows while the next page loads
  });

  const resetPage = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title="Members"
        subtitle="Register, search and manage gym members."
        actions={<Link to="/members/new" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Register member</Link>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={resetPage(setSearch)} placeholder="Search name or email" label="Search members" />
        <FilterSelect label="Membership" value={membershipStatus} onChange={resetPage(setMembershipStatus)} options={[{ value: '', label: 'All' }, { value: 'ACTIVE', label: 'Active' }, { value: 'EXPIRED', label: 'Expired' }, { value: 'NONE', label: 'No membership' }]} />
        <FilterSelect label="Account" value={status} onChange={resetPage(setStatus)} options={[{ value: '', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Deactivated' }]} />
      </div>

      {members.isLoading && <LoadingState />}
      {members.error && <ErrorMessage error={members.error} onRetry={() => members.refetch()} />}
      {members.data && members.data.items.length === 0 && (
        <EmptyState title="No members found" hint="Try a different search or filter, or register a new member." />
      )}
      {members.data && members.data.items.length > 0 && (
        <>
          <DataTable
            rows={members.data.items}
            rowKey={(member) => member.id}
            columns={[
              { header: 'Name', cell: (m) => <Link to={`/members/${m.id}`} className="font-medium text-brand-700 hover:underline">{fullName(m.user)}</Link> },
              { header: 'Email', cell: (m) => m.user.email },
              { header: 'Membership', cell: (m) => (m.memberships[0] ? <span className="flex items-center gap-2"><StatusBadge status={m.memberships[0].status} /> {m.memberships[0].plan.name}</span> : <span className="text-slate-500">None</span>) },
              { header: 'Ends', cell: (m) => formatDate(m.memberships[0]?.endDate) },
              { header: 'Account', cell: (m) => (m.user.isActive ? <StatusBadge status="ACTIVE" /> : <StatusBadge status="CANCELLED" />) },
            ]}
          />
          <Pagination meta={members.data.meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
