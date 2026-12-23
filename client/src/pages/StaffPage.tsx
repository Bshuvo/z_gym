// Admin-only: staff accounts, role changes and account activation.
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { SelectField, TextField } from '../components/forms';
import { Button, ConfirmDialog, DataTable, EmptyState, ErrorMessage, FilterSelect, LoadingState, Modal, PageHeader, Pagination, SearchInput, StatusBadge } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';
import { useDebounce } from '../hooks/useDebounce';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { Role, UserBasic } from '../types';
import { fullName, humanize } from '../utils/format';

const staffSchema = z.object({
  firstName: z.string().trim().min(1, 'Required').max(60),
  lastName: z.string().trim().min(1, 'Required').max(60),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/[0-9]/, 'Include a number'),
  role: z.enum(['ADMIN', 'RECEPTIONIST']),
});
type StaffForm = z.infer<typeof staffSchema>;

export default function StaffPage() {
  const me = useCurrentUser();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [statusTarget, setStatusTarget] = useState<UserBasic | null>(null);
  const debounced = useDebounce(search);

  const users = useQuery({ queryKey: ['users', { debounced, role, page }], queryFn: () => api.getPage<UserBasic>('/users', { search: debounced, role, page, pageSize: 10 }), placeholderData: (p) => p });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<StaffForm>({ resolver: zodResolver(staffSchema), defaultValues: { firstName: '', lastName: '', email: '', password: '', role: 'RECEPTIONIST' } });

  const create = useMutation({
    mutationFn: (v: StaffForm) => api.post('/users', v),
    onSuccess: () => { toast.success('Staff account created.'); queryClient.invalidateQueries({ queryKey: ['users'] }); reset(); setCreating(false); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const changeRole = useMutation({
    mutationFn: ({ id, next }: { id: number; next: Role }) => api.patch(`/users/${id}/role`, { role: next }),
    onSuccess: () => { toast.success('Role updated.'); queryClient.invalidateQueries({ queryKey: ['users'] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const setActive = useMutation({
    mutationFn: (u: UserBasic) => api.patch(`/users/${u.id}/status`, { isActive: !u.isActive }),
    onSuccess: () => { toast.success('Account updated.'); queryClient.invalidateQueries({ queryKey: ['users'] }); setStatusTarget(null); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <PageHeader title="Staff and accounts" subtitle="Create admin and receptionist accounts, change staff roles, and deactivate accounts." actions={<Button onClick={() => setCreating(true)}>New staff account</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name or email" label="Search accounts" />
        <FilterSelect label="Role" value={role} onChange={(v) => { setRole(v); setPage(1); }} options={[{ value: '', label: 'All' }, { value: 'ADMIN', label: 'Admin' }, { value: 'RECEPTIONIST', label: 'Receptionist' }, { value: 'TRAINER', label: 'Trainer' }, { value: 'MEMBER', label: 'Member' }]} />
      </div>
      {users.isLoading && <LoadingState />}
      {users.error && <ErrorMessage error={users.error} onRetry={() => users.refetch()} />}
      {users.data && users.data.items.length === 0 && <EmptyState title="No accounts found" />}
      {users.data && users.data.items.length > 0 && (
        <>
          <DataTable
            rows={users.data.items}
            rowKey={(u) => u.id}
            columns={[
              { header: 'Name', cell: (u) => <span className="font-medium">{fullName(u)}</span> },
              { header: 'Email', cell: (u) => u.email },
              {
                header: 'Role',
                cell: (u) => (u.role === 'ADMIN' || u.role === 'RECEPTIONIST') && u.id !== me.id ? (
                  <select aria-label={`Role for ${fullName(u)}`} value={u.role} onChange={(e) => changeRole.mutate({ id: u.id, next: e.target.value as Role })} className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm">
                    <option value="ADMIN">Admin</option>
                    <option value="RECEPTIONIST">Receptionist</option>
                  </select>
                ) : humanize(u.role),
              },
              { header: 'Status', cell: (u) => (u.isActive ? <StatusBadge status="ACTIVE" /> : <StatusBadge status="CANCELLED" />) },
              { header: 'Actions', cell: (u) => (u.id !== me.id ? <Button variant="ghost" small onClick={() => setStatusTarget(u)}>{u.isActive ? 'Deactivate' : 'Reactivate'}</Button> : <span className="text-xs text-slate-500">You</span>) },
            ]}
          />
          <Pagination meta={users.data.meta} onPageChange={setPage} />
        </>
      )}

      <Modal open={creating} title="New staff account" onClose={() => setCreating(false)}>
        <form onSubmit={handleSubmit((v) => create.mutate(v))} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="First name" error={errors.firstName?.message} {...register('firstName')} />
            <TextField label="Last name" error={errors.lastName?.message} {...register('lastName')} />
          </div>
          <TextField label="Email" type="email" error={errors.email?.message} {...register('email')} />
          <TextField label="Temporary password" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
          <SelectField label="Role" error={errors.role?.message} {...register('role')}>
            <option value="RECEPTIONIST">Receptionist</option>
            <option value="ADMIN">Admin</option>
          </SelectField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>
            <Button type="submit" loading={create.isPending}>Create account</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog open={statusTarget !== null} danger={statusTarget?.isActive} title={statusTarget?.isActive ? 'Deactivate this account?' : 'Reactivate this account?'} message={statusTarget?.isActive ? 'They will be logged out on their next request and cannot log in. History is kept.' : 'They will be able to log in again.'} confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Reactivate'} loading={setActive.isPending} onCancel={() => setStatusTarget(null)} onConfirm={() => statusTarget && setActive.mutate(statusTarget)} />
    </>
  );
}
