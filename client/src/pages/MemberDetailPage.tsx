import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import MembershipModal from '../components/MembershipModal';
import PaymentModal from '../components/PaymentModal';
import { Badge, Button, Card, ConfirmDialog, DataTable, EmptyState, ErrorMessage, LoadingState, PageHeader, Pagination, StatusBadge } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { Attendance, Member, Membership, Payment } from '../types';
import { formatDate, formatDateTime, formatMoney, fullName, humanize } from '../utils/format';

type Tab = 'overview' | 'memberships' | 'payments' | 'attendance';

export default function MemberDetailPage() {
  const { id } = useParams();
  const memberId = Number(id);
  const user = useCurrentUser();
  const toast = useToast();
  const queryClient = useQueryClient();

  const isStaff = user.role === 'ADMIN' || user.role === 'RECEPTIONIST';
  const isAdmin = user.role === 'ADMIN';
  const isSelf = user.role === 'MEMBER' && user.member?.id === memberId;
  const canSeePrivate = isStaff || isSelf; // trainers only see the basic profile

  const [tab, setTab] = useState<Tab>('overview');
  const [assignOpen, setAssignOpen] = useState(false);
  const [renewTarget, setRenewTarget] = useState<Membership | null>(null);
  const [payTarget, setPayTarget] = useState<{ membershipId?: number; amount?: number } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Membership | null>(null);
  const [toggleOpen, setToggleOpen] = useState(false);

  const member = useQuery({ queryKey: ['member', memberId], queryFn: () => api.get<Member>(`/members/${memberId}`) });

  const toggleActive = useMutation({
    mutationFn: (isActive: boolean) => api.patch(`/members/${memberId}/status`, { isActive }),
    onSuccess: () => {
      toast.success('Member account updated.');
      queryClient.invalidateQueries();
      setToggleOpen(false);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const cancelMembership = useMutation({
    mutationFn: (membershipId: number) => api.patch(`/memberships/${membershipId}/cancel`),
    onSuccess: () => {
      toast.success('Membership cancelled.');
      queryClient.invalidateQueries();
      setCancelTarget(null);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (member.isLoading) return <LoadingState />;
  if (member.error) return <ErrorMessage error={member.error} onRetry={() => member.refetch()} />;
  const data = member.data!;
  const tabs: Tab[] = canSeePrivate ? ['overview', 'memberships', 'payments', 'attendance'] : ['overview'];

  return (
    <>
      <PageHeader
        title={fullName(data.user)}
        subtitle={data.user.email}
        actions={
          isStaff && (
            <>
              <Link to={`/members/${memberId}/edit`} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50">Edit</Link>
              <Button onClick={() => setAssignOpen(true)}>Assign membership</Button>
              <Button variant="secondary" onClick={() => setPayTarget({})}>Record payment</Button>
              {isAdmin && (
                <Button variant={data.user.isActive ? 'danger' : 'secondary'} onClick={() => setToggleOpen(true)}>
                  {data.user.isActive ? 'Deactivate' : 'Reactivate'}
                </Button>
              )}
            </>
          )
        }
      />

      <div role="tablist" aria-label="Member sections" className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map((name) => (
          <button key={name} role="tab" type="button" aria-selected={tab === name} onClick={() => setTab(name)} className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium ${tab === name ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-600 hover:text-slate-900'}`}>
            {humanize(name)}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Profile">
            <dl className="grid grid-cols-3 gap-y-3 text-sm">
              <dt className="text-slate-500">Account</dt><dd className="col-span-2">{data.user.isActive ? <StatusBadge status="ACTIVE" /> : <Badge tone="red">Deactivated</Badge>}</dd>
              <dt className="text-slate-500">Phone</dt><dd className="col-span-2">{data.user.phone ?? '-'}</dd>
              <dt className="text-slate-500">Date of birth</dt><dd className="col-span-2">{formatDate(data.dateOfBirth)}</dd>
              <dt className="text-slate-500">Gender</dt><dd className="col-span-2">{data.gender ?? '-'}</dd>
              <dt className="text-slate-500">Address</dt><dd className="col-span-2">{data.address ?? '-'}</dd>
              <dt className="text-slate-500">Emergency contact</dt><dd className="col-span-2">{data.emergencyContact ?? '-'}</dd>
              <dt className="text-slate-500">Joined</dt><dd className="col-span-2">{formatDate(data.joinedAt)}</dd>
            </dl>
          </Card>
          <div className="space-y-6">
            <Card title="Current membership">
              {data.memberships[0] ? (
                <div className="space-y-1 text-sm">
                  <p className="flex items-center gap-2"><StatusBadge status={data.memberships[0].status} /> <span className="font-medium">{data.memberships[0].plan.name}</span></p>
                  <p className="text-slate-600">{formatDate(data.memberships[0].startDate)} to {formatDate(data.memberships[0].endDate)}</p>
                </div>
              ) : (
                <p className="text-sm text-slate-600">No current membership.</p>
              )}
            </Card>
            {canSeePrivate && data.qrCode && (
              <Card title="Attendance QR value">
                <p className="break-all rounded-lg bg-slate-50 p-3 font-mono text-sm" data-testid="qr-value">{data.qrCode}</p>
                <p className="mt-2 text-xs text-slate-600">Show or read this value at the front desk. Staff enter it on the Attendance page to check the member in.</p>
                <Button className="mt-3" variant="secondary" small onClick={() => navigator.clipboard?.writeText(data.qrCode ?? '').then(() => toast.success('QR value copied.'))}>Copy value</Button>
              </Card>
            )}
          </div>
        </div>
      )}

      {tab === 'memberships' && canSeePrivate && (
        <MembershipsTab memberId={memberId} isStaff={isStaff} isAdmin={isAdmin} onRenew={setRenewTarget} onPay={(m) => setPayTarget({ membershipId: m.id, amount: m.outstanding })} onCancel={setCancelTarget} />
      )}
      {tab === 'payments' && canSeePrivate && <PaymentsTab memberId={memberId} />}
      {tab === 'attendance' && canSeePrivate && <AttendanceTab memberId={memberId} />}

      <MembershipModal open={assignOpen || renewTarget !== null} memberId={memberId} renewFrom={renewTarget ?? undefined} onClose={() => { setAssignOpen(false); setRenewTarget(null); }} />
      <PaymentModal open={payTarget !== null} memberId={memberId} membershipId={payTarget?.membershipId} defaultAmount={payTarget?.amount} onClose={() => setPayTarget(null)} />
      <ConfirmDialog open={cancelTarget !== null} danger title="Cancel this membership?" message="The membership stays in the history but the member can no longer use it. Payments are not refunded automatically." confirmLabel="Cancel membership" loading={cancelMembership.isPending} onCancel={() => setCancelTarget(null)} onConfirm={() => cancelTarget && cancelMembership.mutate(cancelTarget.id)} />
      <ConfirmDialog open={toggleOpen} danger={data.user.isActive} title={data.user.isActive ? 'Deactivate this member?' : 'Reactivate this member?'} message={data.user.isActive ? 'They will not be able to log in or check in. Their payments, memberships and attendance history are kept.' : 'The member will be able to log in and check in again.'} confirmLabel={data.user.isActive ? 'Deactivate' : 'Reactivate'} loading={toggleActive.isPending} onCancel={() => setToggleOpen(false)} onConfirm={() => toggleActive.mutate(!data.user.isActive)} />
    </>
  );
}

function MembershipsTab({ memberId, isStaff, isAdmin, onRenew, onPay, onCancel }: { memberId: number; isStaff: boolean; isAdmin: boolean; onRenew: (m: Membership) => void; onPay: (m: Membership) => void; onCancel: (m: Membership) => void }) {
  const query = useQuery({ queryKey: ['member', memberId, 'memberships'], queryFn: () => api.get<Membership[]>(`/members/${memberId}/memberships`) });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorMessage error={query.error} onRetry={() => query.refetch()} />;
  if (!query.data?.length) return <EmptyState title="No memberships yet" hint="Assign a plan to get this member started." />;
  return (
    <DataTable
      rows={query.data}
      rowKey={(m) => m.id}
      columns={[
        { header: 'Plan', cell: (m) => <span className="font-medium">{m.plan.name}</span> },
        { header: 'Period', cell: (m) => `${formatDate(m.startDate)} - ${formatDate(m.endDate)}` },
        { header: 'Status', cell: (m) => <StatusBadge status={m.status} /> },
        { header: 'Price', cell: (m) => formatMoney(m.price) },
        { header: 'Paid', cell: (m) => formatMoney(m.amountPaid) },
        { header: 'Outstanding', cell: (m) => (m.outstanding > 0 ? <span className="font-medium text-amber-700">{formatMoney(m.outstanding)}</span> : '-') },
        {
          header: 'Actions',
          cell: (m) => (
            <div className="flex flex-wrap gap-1">
              {isStaff && m.status !== 'CANCELLED' && <Button variant="ghost" small onClick={() => onRenew(m)}>Renew</Button>}
              {isStaff && m.outstanding > 0 && m.status !== 'CANCELLED' && <Button variant="ghost" small onClick={() => onPay(m)}>Record payment</Button>}
              {isAdmin && (m.status === 'ACTIVE' || m.status === 'PENDING') && <Button variant="ghost" small onClick={() => onCancel(m)}>Cancel</Button>}
            </div>
          ),
        },
      ]}
    />
  );
}

function PaymentsTab({ memberId }: { memberId: number }) {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ['member', memberId, 'payments', page], queryFn: () => api.getPage<Payment>(`/members/${memberId}/payments`, { page, pageSize: 10 }), placeholderData: (p) => p });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorMessage error={query.error} onRetry={() => query.refetch()} />;
  if (!query.data?.items.length) return <EmptyState title="No payments recorded" />;
  return (
    <>
      <DataTable
        rows={query.data.items}
        rowKey={(p) => p.id}
        columns={[
          { header: 'Date', cell: (p) => formatDateTime(p.paidAt) },
          { header: 'Receipt', cell: (p) => <Link className="font-mono text-brand-700 hover:underline" to={`/payments/${p.id}/receipt`}>{p.receiptReference}</Link> },
          { header: 'Plan', cell: (p) => p.membership?.plan.name ?? '-' },
          { header: 'Method', cell: (p) => humanize(p.method) },
          { header: 'Amount', cell: (p) => formatMoney(p.amount) },
          { header: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
        ]}
      />
      <Pagination meta={query.data.meta} onPageChange={setPage} />
    </>
  );
}

function AttendanceTab({ memberId }: { memberId: number }) {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ['member', memberId, 'attendance', page], queryFn: () => api.getPage<Attendance>(`/members/${memberId}/attendance`, { page, pageSize: 10 }), placeholderData: (p) => p });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorMessage error={query.error} onRetry={() => query.refetch()} />;
  if (!query.data?.items.length) return <EmptyState title="No visits yet" />;
  return (
    <>
      <DataTable
        rows={query.data.items}
        rowKey={(a) => a.id}
        columns={[
          { header: 'Check-in', cell: (a) => formatDateTime(a.checkInAt) },
          { header: 'Check-out', cell: (a) => (a.checkOutAt ? formatDateTime(a.checkOutAt) : <span className="text-slate-500">Not recorded</span>) },
        ]}
      />
      <Pagination meta={query.data.meta} onPageChange={setPage} />
    </>
  );
}
