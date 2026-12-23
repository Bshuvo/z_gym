import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { SelectField, TextAreaField, TextField } from '../components/forms';
import MemberPicker from '../components/MemberPicker';
import { Badge, Button, DataTable, EmptyState, ErrorMessage, LoadingState, Modal, PageHeader, Pagination } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { Trainer, WorkoutPlan } from '../types';
import { formatDate, fullName, todayInputValue } from '../utils/format';

const planSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  description: z.string().max(1000),
  startDate: z.string().min(1, 'Choose a start date'),
  endDate: z.string(),
  trainerId: z.string(),
  memberChoice: z.string(), // trainers choose from their own members
}).refine((v) => !v.endDate || v.endDate >= v.startDate, { message: 'End date cannot be before the start date', path: ['endDate'] });
type PlanForm = z.infer<typeof planSchema>;

interface MyMember { id: number; user: { firstName: string; lastName: string } }

export default function WorkoutsPage() {
  const user = useCurrentUser();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const canCreate = user.role === 'ADMIN' || user.role === 'TRAINER';
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [pickedMember, setPickedMember] = useState<number | null>(null);
  const [memberError, setMemberError] = useState<string>();

  const plans = useQuery({ queryKey: ['workouts', page], queryFn: () => api.getPage<WorkoutPlan>('/workout-plans', { page, pageSize: 10 }), placeholderData: (p) => p });
  const myMembers = useQuery({ queryKey: ['trainer', 'me', 'members'], queryFn: () => api.get<MyMember[]>('/trainers/me/members'), enabled: creating && user.role === 'TRAINER' });
  const trainers = useQuery({ queryKey: ['trainers'], queryFn: () => api.get<Trainer[]>('/trainers'), enabled: creating && user.role === 'ADMIN' });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<PlanForm>({
    resolver: zodResolver(planSchema),
    defaultValues: { name: '', description: '', startDate: todayInputValue(), endDate: '', trainerId: '', memberChoice: '' },
  });

  const create = useMutation({
    mutationFn: (body: object) => api.post<WorkoutPlan>('/workout-plans', body),
    onSuccess: (plan) => { toast.success('Workout plan created. Add exercises next.'); queryClient.invalidateQueries(); reset(); setCreating(false); navigate(`/workouts/${plan.id}`); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const onSubmit = (values: PlanForm) => {
    const memberId = user.role === 'TRAINER' ? Number(values.memberChoice) || null : pickedMember;
    if (!memberId) { setMemberError('Choose a member'); return; }
    setMemberError(undefined);
    create.mutate({
      memberId, name: values.name, description: values.description || undefined,
      startDate: values.startDate, endDate: values.endDate || undefined,
      trainerId: user.role === 'ADMIN' && values.trainerId ? Number(values.trainerId) : undefined,
    });
  };

  return (
    <>
      <PageHeader title="Workout plans" subtitle={user.role === 'MEMBER' ? 'Plans your trainer made for you.' : 'Plans and exercises for members.'} actions={canCreate && <Button onClick={() => setCreating(true)}>New workout plan</Button>} />
      {plans.isLoading && <LoadingState />}
      {plans.error && <ErrorMessage error={plans.error} onRetry={() => plans.refetch()} />}
      {plans.data && plans.data.items.length === 0 && <EmptyState title="No workout plans yet" hint={user.role === 'MEMBER' ? 'Ask a trainer to create one for you.' : 'Create a plan for a member you train.'} />}
      {plans.data && plans.data.items.length > 0 && (
        <>
          <DataTable
            rows={plans.data.items}
            rowKey={(p) => p.id}
            columns={[
              { header: 'Plan', cell: (p) => <Link to={`/workouts/${p.id}`} className="font-medium text-brand-700 hover:underline">{p.name}</Link> },
              ...(user.role !== 'MEMBER' ? [{ header: 'Member', cell: (p: WorkoutPlan) => fullName(p.member.user) }] : []),
              { header: 'Trainer', cell: (p) => (p.trainer ? fullName(p.trainer.user) : '-') },
              { header: 'Dates', cell: (p) => `${formatDate(p.startDate)}${p.endDate ? ` - ${formatDate(p.endDate)}` : ''}` },
              { header: 'Exercises', cell: (p) => p.exercises.length },
              { header: 'Status', cell: (p) => (p.isActive ? <Badge tone="green">Active</Badge> : <Badge>Inactive</Badge>) },
            ]}
          />
          <Pagination meta={plans.data.meta} onPageChange={setPage} />
        </>
      )}

      <Modal open={creating} title="New workout plan" onClose={() => setCreating(false)}>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {user.role === 'ADMIN' ? (
            <>
              <MemberPicker value={pickedMember} onChange={setPickedMember} error={memberError} />
              <SelectField label="Trainer (optional)" {...register('trainerId')}>
                <option value="">No trainer</option>
                {trainers.data?.filter((t) => t.isActive).map((t) => <option key={t.id} value={t.id}>{fullName(t.user)}</option>)}
              </SelectField>
            </>
          ) : (
            <SelectField label="Member" hint="Only members who have booked you are listed." error={memberError} {...register('memberChoice')}>
              <option value="">Choose a member</option>
              {myMembers.data?.map((m) => <option key={m.id} value={m.id}>{fullName(m.user)}</option>)}
            </SelectField>
          )}
          <TextField label="Plan name" error={errors.name?.message} {...register('name')} />
          <TextAreaField label="Description (optional)" error={errors.description?.message} {...register('description')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Start date" type="date" error={errors.startDate?.message} {...register('startDate')} />
            <TextField label="End date (optional)" type="date" error={errors.endDate?.message} {...register('endDate')} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>
            <Button type="submit" loading={create.isPending}>Create plan</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
