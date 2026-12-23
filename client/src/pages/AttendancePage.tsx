// Front-desk check-in. The browser only sends the QR value; the SERVER decides if the member may enter.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { TextField } from '../components/forms';
import { Badge, Button, Card, DataTable, EmptyState, ErrorMessage, LoadingState, PageHeader, Pagination, SearchInput } from '../components/ui';
import { useDebounce } from '../hooks/useDebounce';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { Attendance, EligibilityResult } from '../types';
import { formatDate, formatTime, fullName, todayInputValue } from '../utils/format';

const qrSchema = z.object({ qrCode: z.string().trim().min(3, 'Enter the member QR value') });
type QrForm = z.infer<typeof qrSchema>;

export default function AttendancePage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [result, setResult] = useState<EligibilityResult | null>(null);
  const [date, setDate] = useState(todayInputValue());
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<QrForm>({ resolver: zodResolver(qrSchema), defaultValues: { qrCode: '' } });

  const validate = useMutation({
    mutationFn: (values: QrForm) => api.post<EligibilityResult>('/attendance/validate', values),
    onSuccess: setResult,
    onError: (error) => { setResult(null); toast.error(errorMessage(error)); },
  });

  const checkIn = useMutation({
    mutationFn: (values: QrForm) => api.post<Attendance>('/attendance/check-in', values),
    onSuccess: (attendance) => {
      toast.success(`${fullName(attendance.member.user)} checked in.`);
      setResult(null);
      reset();
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => toast.error(errorMessage(error)), // e.g. expired membership or already checked in
  });

  const checkOut = useMutation({
    mutationFn: (id: number) => api.post(`/attendance/${id}/check-out`),
    onSuccess: () => { toast.success('Checked out.'); queryClient.invalidateQueries({ queryKey: ['attendance'] }); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const list = useQuery({
    queryKey: ['attendance', { date, debouncedSearch, page }],
    queryFn: () => api.getPage<Attendance>('/attendance', { date, search: debouncedSearch, page, pageSize: 15 }),
    placeholderData: (p) => p,
  });

  return (
    <>
      <PageHeader title="Attendance" subtitle="Check members in with the QR value from their member page." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Check in a member" className="lg:col-span-1">
          <form onSubmit={handleSubmit((values) => checkIn.mutate(values))} noValidate className="space-y-3">
            <TextField label="Member QR value" placeholder="ZG-..." autoComplete="off" autoFocus hint="Type or paste the value (a USB barcode scanner also types it for you)." error={errors.qrCode?.message} {...register('qrCode')} />
            <div className="flex gap-2">
              <Button type="submit" loading={checkIn.isPending}>Check in</Button>
              <Button variant="secondary" loading={validate.isPending} onClick={handleSubmit((values) => validate.mutate(values))}>Check eligibility only</Button>
            </div>
          </form>
          {result && (
            <div role="status" className={`mt-4 rounded-lg border p-3 text-sm ${result.eligible ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-900'}`}>
              <p className="font-medium">{fullName(result.member)} {result.eligible ? <Badge tone="green">Eligible</Badge> : <Badge tone="red">Not allowed</Badge>}</p>
              {result.eligible && result.membership && <p>{result.membership.planName}, valid until {formatDate(result.membership.endDate)}</p>}
              {result.reason && <p>{result.reason}</p>}
              <Link to={`/members/${result.member.id}`} className="mt-1 inline-block underline">Open member</Link>
            </div>
          )}
        </Card>

        <div className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <label className="flex flex-col text-sm text-slate-600">Date
              <input type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1); }} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900" />
            </label>
            <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search member" label="Search attendance" />
            <Button variant="ghost" small onClick={() => { setDate(''); setPage(1); }}>All dates</Button>
          </div>
          {list.isLoading && <LoadingState />}
          {list.error && <ErrorMessage error={list.error} onRetry={() => list.refetch()} />}
          {list.data && list.data.items.length === 0 && <EmptyState title="No check-ins found" hint="Nobody has checked in for this filter yet." />}
          {list.data && list.data.items.length > 0 && (
            <>
              <DataTable
                rows={list.data.items}
                rowKey={(a) => a.id}
                columns={[
                  { header: 'Member', cell: (a) => <Link to={`/members/${a.member.id}`} className="font-medium text-brand-700 hover:underline">{fullName(a.member.user)}</Link> },
                  { header: 'Date', cell: (a) => formatDate(a.checkInAt) },
                  { header: 'In', cell: (a) => formatTime(a.checkInAt) },
                  { header: 'Out', cell: (a) => (a.checkOutAt ? formatTime(a.checkOutAt) : <Button variant="ghost" small loading={checkOut.isPending} onClick={() => checkOut.mutate(a.id)}>Check out</Button>) },
                ]}
              />
              <Pagination meta={list.data.meta} onPageChange={setPage} />
            </>
          )}
        </div>
      </div>
    </>
  );
}
