import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { TextAreaField, TextField } from '../components/forms';
import { Badge, Button, EmptyState, ErrorMessage, LoadingState, Modal, PageHeader } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { Trainer } from '../types';
import { fullName } from '../utils/format';

const trainerSchema = z.object({
  firstName: z.string().trim().min(1, 'Required').max(60),
  lastName: z.string().trim().min(1, 'Required').max(60),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/[0-9]/, 'Include a number'),
  specialization: z.string().trim().min(2, 'Enter a specialization').max(100),
  experienceYears: z.number({ invalid_type_error: 'Enter the years of experience' }).int('Use a whole number').min(0).max(60),
  bio: z.string().max(1000),
});
type TrainerForm = z.infer<typeof trainerSchema>;

export default function TrainersPage() {
  const user = useCurrentUser();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const trainers = useQuery({ queryKey: ['trainers'], queryFn: () => api.get<Trainer[]>('/trainers') });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<TrainerForm>({
    resolver: zodResolver(trainerSchema),
    defaultValues: { firstName: '', lastName: '', email: '', password: '', specialization: '', experienceYears: 0, bio: '' },
  });

  const create = useMutation({
    mutationFn: (values: TrainerForm) => api.post('/trainers', { ...values, bio: values.bio || undefined }),
    onSuccess: () => { toast.success('Trainer created.'); queryClient.invalidateQueries({ queryKey: ['trainers'] }); reset(); setCreating(false); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <>
      <PageHeader title="Trainers" subtitle="Browse trainers and book a session." actions={user.role === 'ADMIN' && <Button onClick={() => setCreating(true)}>Add trainer</Button>} />
      {trainers.isLoading && <LoadingState />}
      {trainers.error && <ErrorMessage error={trainers.error} onRetry={() => trainers.refetch()} />}
      {trainers.data && trainers.data.length === 0 && <EmptyState title="No trainers yet" />}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {trainers.data?.map((trainer) => (
          <li key={trainer.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold text-iron-900">{fullName(trainer.user)}</h2>
                <p className="text-sm text-slate-600">{trainer.specialization}</p>
              </div>
              {!trainer.isActive ? <Badge tone="red">Inactive</Badge> : trainer.isAvailable ? <Badge tone="green">Taking bookings</Badge> : <Badge>Not booking</Badge>}
            </div>
            <p className="mt-2 text-sm text-slate-600">{trainer.experienceYears} years of experience</p>
            {trainer.bio && <p className="mt-2 line-clamp-3 text-sm text-slate-700">{trainer.bio}</p>}
            <Link to={`/trainers/${trainer.id}`} className="mt-4 inline-block text-sm font-medium text-brand-700 hover:underline">View profile and availability</Link>
          </li>
        ))}
      </ul>

      <Modal open={creating} title="Add trainer" onClose={() => setCreating(false)}>
        <form onSubmit={handleSubmit((values) => create.mutate(values))} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="First name" error={errors.firstName?.message} {...register('firstName')} />
            <TextField label="Last name" error={errors.lastName?.message} {...register('lastName')} />
          </div>
          <TextField label="Email" type="email" error={errors.email?.message} {...register('email')} />
          <TextField label="Temporary password" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
          <TextField label="Specialization" error={errors.specialization?.message} {...register('specialization')} />
          <TextField label="Years of experience" type="number" min="0" error={errors.experienceYears?.message} {...register('experienceYears', { valueAsNumber: true })} />
          <TextAreaField label="Bio (optional)" error={errors.bio?.message} {...register('bio')} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>
            <Button type="submit" loading={create.isPending}>Create trainer</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
