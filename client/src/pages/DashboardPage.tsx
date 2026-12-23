import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, EmptyState, ErrorMessage, LoadingState, PageHeader, StatCard, StatusBadge } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';
import { api } from '../services/api';
import type { DashboardCharts, DashboardSummary } from '../types';
import { formatDate, formatDateTime, formatMoney, fullName, todayInputValue } from '../utils/format';

const PIE_COLORS: Record<string, string> = { ACTIVE: '#0e7c86', PENDING: '#d4a017', EXPIRED: '#c0392b', CANCELLED: '#8a96a3' };

function daysAgoInput(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

export default function DashboardPage() {
  const user = useCurrentUser();
  const [from, setFrom] = useState(daysAgoInput(29));
  const [to, setTo] = useState(todayInputValue());

  // Both queries re-run whenever from/to change because they are part of the query key.
  const summary = useQuery({ queryKey: ['dashboard', 'summary', from, to], queryFn: () => api.get<DashboardSummary>('/dashboard/summary', { from, to }) });
  const charts = useQuery({ queryKey: ['dashboard', 'charts', from, to], queryFn: () => api.get<DashboardCharts>('/dashboard/charts', { from, to }) });

  const data = summary.data;
  const chartData = charts.data;

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user.firstName}`}
        subtitle="Live numbers from your gym database."
        actions={
          <div className="flex flex-wrap items-end gap-2 text-sm">
            <label className="flex flex-col text-slate-600">From
              <input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900" />
            </label>
            <label className="flex flex-col text-slate-600">To
              <input type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900" />
            </label>
          </div>
        }
      />

      {summary.isLoading && <LoadingState />}
      {summary.error && <ErrorMessage error={summary.error} onRetry={() => summary.refetch()} />}

      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Active members" value={data.activeMembers} />
            <StatCard label="New members" value={data.newMembers} hint="in the selected period" />
            <StatCard label="Today's attendance" value={data.todayAttendance} />
            {data.revenue ? (
              <StatCard label="Revenue collected" value={formatMoney(data.revenue.total)} hint={`${data.revenue.paymentCount} paid payments in period`} />
            ) : (
              <StatCard label="Unresolved alerts" value={data.unresolvedAlerts} />
            )}
            <StatCard label="Active memberships" value={data.activeMemberships} />
            <StatCard label="Expired memberships" value={data.expiredMemberships} />
            <StatCard label="Expiring soon" value={data.expiringSoonCount} hint="within the warning window" />
            {data.revenue && <StatCard label="Unresolved alerts" value={data.unresolvedAlerts} />}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {chartData?.revenueByDay && (
              <Card title="Revenue per day">
                <div className="h-64" role="img" aria-label="Line chart of revenue per day">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData.revenueByDay}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="day" tickFormatter={(day: string) => day.slice(5)} fontSize={12} />
                      <YAxis fontSize={12} />
                      <Tooltip formatter={(value) => formatMoney(Number(value))} />
                      <Line type="monotone" dataKey="total" name="Revenue" stroke="#0e7c86" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}
            {chartData && (
              <Card title="Attendance per day">
                <div className="h-64" role="img" aria-label="Bar chart of check-ins per day">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData.attendanceByDay}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="day" tickFormatter={(day: string) => day.slice(5)} fontSize={12} />
                      <YAxis allowDecimals={false} fontSize={12} />
                      <Tooltip />
                      <Bar dataKey="count" name="Check-ins" fill="#2d3d4d" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}
            {chartData && (
              <Card title="New members per day">
                <div className="h-64" role="img" aria-label="Bar chart of new members per day">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData.registrationsByDay}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="day" tickFormatter={(day: string) => day.slice(5)} fontSize={12} />
                      <YAxis allowDecimals={false} fontSize={12} />
                      <Tooltip />
                      <Bar dataKey="count" name="New members" fill="#13959f" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}
            {chartData && (
              <Card title="Memberships by status">
                {chartData.membershipsByStatus.length === 0 ? (
                  <EmptyState title="No memberships yet" />
                ) : (
                  <div className="h-64" role="img" aria-label="Pie chart of memberships by status">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={chartData.membershipsByStatus} dataKey="count" nameKey="status" outerRadius={90}>
                          {chartData.membershipsByStatus.map((entry) => (
                            <Cell key={entry.status} fill={PIE_COLORS[entry.status] ?? '#8a96a3'} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Memberships expiring soon" actions={<Link className="text-sm text-brand-700 underline" to="/members">All members</Link>}>
              {data.expiringSoon.length === 0 ? <p className="text-sm text-slate-600">Nothing expiring soon.</p> : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {data.expiringSoon.map((item) => (
                    <li key={item.id} className="flex items-center justify-between py-2">
                      <Link to={`/members/${item.member.id}`} className="font-medium text-brand-700 hover:underline">{fullName(item.member.user)}</Link>
                      <span className="text-slate-600">{item.plan.name} · ends {formatDate(item.endDate)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Recent attendance" actions={<Link className="text-sm text-brand-700 underline" to="/attendance">Open attendance</Link>}>
              {data.recentAttendance.length === 0 ? <p className="text-sm text-slate-600">No check-ins yet.</p> : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {data.recentAttendance.map((item) => (
                    <li key={item.id} className="flex items-center justify-between py-2">
                      <span className="font-medium">{fullName(item.member.user)}</span>
                      <span className="text-slate-600">{formatDateTime(item.checkInAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            {data.recentPayments && (
              <Card title="Recent payments" actions={<Link className="text-sm text-brand-700 underline" to="/payments">All payments</Link>}>
                {data.recentPayments.length === 0 ? <p className="text-sm text-slate-600">No payments yet.</p> : (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {data.recentPayments.map((payment) => (
                      <li key={payment.id} className="flex items-center justify-between gap-2 py-2">
                        <span>{fullName(payment.member.user)} <span className="text-slate-500">· {payment.receiptReference}</span></span>
                        <span className="flex items-center gap-2"><StatusBadge status={payment.status} /> {formatMoney(payment.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}
            <Card title="Upcoming trainer bookings">
              {data.upcomingBookings.length === 0 ? <p className="text-sm text-slate-600">No upcoming bookings.</p> : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {data.upcomingBookings.map((booking) => (
                    <li key={booking.id} className="py-2">
                      <p className="font-medium">{fullName(booking.member.user)} with {fullName(booking.trainer.user)}</p>
                      <p className="text-slate-600">{formatDateTime(booking.startTime)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {data.unresolvedAlerts > 0 && (
            <p className="text-sm">
              <Link to="/alerts" className="font-medium text-brand-700 underline">{data.unresolvedAlerts} unresolved retention alert(s)</Link> need attention.
            </p>
          )}
        </div>
      )}
    </>
  );
}
