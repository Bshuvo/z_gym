import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { TextAreaField, TextField } from '../components/forms';
import { Badge, Button, ConfirmDialog, DataTable, EmptyState, ErrorMessage, LoadingState, Modal, PageHeader } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { Plan } from '../types';
import { formatMoney } from '../utils/format';

const planSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  description: z.string().trim().max(500),
  durationDays: z.number({ invalid_type_error: 'Enter the number of days' }).int('Use a whole number').min(1, 'At least 1 day').max(3650),
  price: z.number({ invalid_type_error: 'Enter a price' }).positive('Price must be greater than zero').multipleOf(0.01, 'Use at most 2 decimals'),
});
type PlanForm = z.infer<typeof planSchema>;

export default function PlansPage() {
  const user = useCurrentUser();
  const isAdmin = user.role === 'ADMIN';
  const toast = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Plan | 'new' | null>(null);
  const [toggleTarget, setToggleTarget] = useState<Plan | null>(null);

  const plans = useQuery({ queryKey: ['plans'], queryFn: () => api.get<Plan[]>('/plans') });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<PlanForm>({
    resolver: zodResolver(planSchema),
    values: editing && editing !== 'new'
      ? { name: editing.name, description: editing.description ?? '', durationDays: editing.durationDays, price: Number(editing.price) }
      : { name: '', description: '', durationDays: 30, price: undefined as unknown as number },
  });

  const save = useMutation({
    mutationFn: (values: PlanForm) => {
      const body = { name: values.name, description: values.description || undefined, durationDays: values.durationDays, price: values.price };
      return editing && editing !== 'new' ? api.patch(`/plans/${editing.id}`, body) : api.post('/plans', body);
    },
    onSuccess: () => {
      toast.success('Plan saved.');
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      setEditing(null);
      reset();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const toggle = useMutation({
    mutationFn: (plan: Plan) => api.patch(`/plans/${plan.id}`, { isActive: !plan.isActive }),
    onSuccess: () => {
      toast.success('Plan updated.');
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      setToggleTarget(null);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <>
      <PageHeader title="Membership plans" subtitle="What the gym sells. Changing a price never changes memberships that were already sold." actions={isAdmin && <Button onClick={() => setEditing('new')}>New plan</Button>} />
      {plans.isLoading && <LoadingState />}
      {plans.error && <ErrorMessage error={plans.error} onRetry={() => plans.refetch()} />}
      {plans.data && plans.data.length === 0 && <EmptyState title="No plans yet" hint={isAdmin ? 'Create the first plan to start selling memberships.' : undefined} />}
      {plans.data && plans.data.length > 0 && (
        <DataTable
          rows={plans.data}
          rowKey={(p) => p.id}
          columns={[
            { header: 'Plan', cell: (p) => <div><p className="font-medium">{p.name}</p><p className="text-xs text-slate-500">{p.description}</p></div> },
            { header: 'Duration', cell: (p) => `${p.durationDays} days` },
            { header: 'Price', cell: (p) => formatMoney(p.price) },
            { header: 'Status', cell: (p) => (p.isActive ? <Badge tone="green">On sale</Badge> : <Badge>Inactive</Badge>) },
            ...(isAdmin ? [{ header: 'Actions', cell: (p: Plan) => (
              <div className="flex gap-1">
                <Button variant="ghost" small onClick={() => setEditing(p)}>Edit</Button>
                <Button variant="ghost" small onClick={() => setToggleTarget(p)}>{p.isActive ? 'Deactivate' : 'Activate'}</Button>
              </div>
            ) }] : []),
          ]}
        />
      )}

      <Modal open={editing !== null} title={editing === 'new' ? 'New plan' : 'Edit plan'} onClose={() => setEditing(null)}>
        <form onSubmit={handleSubmit((values) => save.mutate(values))} noValidate className="space-y-4">
          <TextField label="Name" error={errors.name?.message} {...register('name')} />
          <TextAreaField label="Description" error={errors.description?.message} {...register('description')} />
          <TextField label="Duration (days)" type="number" min="1" error={errors.durationDays?.message} {...register('durationDays', { valueAsNumber: true })} />
          <TextField label="Price" type="number" step="0.01" min="0" error={errors.price?.message} {...register('price', { valueAsNumber: true })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>Save plan</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog open={toggleTarget !== null} title={toggleTarget?.isActive ? 'Deactivate this plan?' : 'Activate this plan?'} message={toggleTarget?.isActive ? 'It can no longer be assigned to members. Existing memberships are not affected.' : 'It will be available to assign again.'} confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'} danger={toggleTarget?.isActive} loading={toggle.isPending} onCancel={() => setToggleTarget(null)} onConfirm={() => toggleTarget && toggle.mutate(toggleTarget)} />
    </>
  );
}
