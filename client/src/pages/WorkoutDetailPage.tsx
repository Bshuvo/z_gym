import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { SelectField, TextAreaField, TextField } from '../components/forms';
import { Badge, Button, Card, ConfirmDialog, DataTable, EmptyState, ErrorMessage, LoadingState, Modal, PageHeader } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { Exercise, WorkoutPlan, WorkoutProgress } from '../types';
import { formatDate, formatDateTime, fullName } from '../utils/format';

const exerciseSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  instructions: z.string().max(1000),
  sets: z.number({ invalid_type_error: 'Enter the number of sets' }).int('Use a whole number').min(1, 'At least 1 set').max(20),
  reps: z.number({ invalid_type_error: 'Enter the reps per set' }).int('Use a whole number').min(1, 'At least 1 rep').max(200),
  durationMinutes: z.string(),
  restSeconds: z.string(),
});
type ExerciseForm = z.infer<typeof exerciseSchema>;

const progressSchema = z.object({ exerciseId: z.string(), setsCompleted: z.string(), repsCompleted: z.string(), weightKg: z.string(), notes: z.string().max(500) });
type ProgressForm = z.infer<typeof progressSchema>;

const optionalInt = (value: string) => (value.trim() === '' ? undefined : Number(value));

export default function WorkoutDetailPage() {
  const { id } = useParams();
  const planId = Number(id);
  const user = useCurrentUser();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Exercise | null>(null);

  const plan = useQuery({ queryKey: ['workout', planId], queryFn: () => api.get<WorkoutPlan>(`/workout-plans/${planId}`) });
  const progress = useQuery({ queryKey: ['workout', planId, 'progress'], queryFn: () => api.get<WorkoutProgress[]>(`/workout-plans/${planId}/progress`) });

  const canEdit = user.role === 'ADMIN' || (user.role === 'TRAINER' && plan.data?.trainer?.id === user.trainer?.id);
  const isMember = user.role === 'MEMBER';
  const refresh = () => { queryClient.invalidateQueries({ queryKey: ['workout', planId] }); queryClient.invalidateQueries({ queryKey: ['workouts'] }); };

  const exerciseForm = useForm<ExerciseForm>({
    resolver: zodResolver(exerciseSchema),
    values: editing && editing !== 'new'
      ? { name: editing.name, instructions: editing.instructions ?? '', sets: editing.sets, reps: editing.reps, durationMinutes: editing.durationMinutes?.toString() ?? '', restSeconds: editing.restSeconds?.toString() ?? '' }
      : { name: '', instructions: '', sets: 3, reps: 10, durationMinutes: '', restSeconds: '' },
  });

  const saveExercise = useMutation({
    mutationFn: (values: ExerciseForm) => {
      const body = { name: values.name, instructions: values.instructions || undefined, sets: values.sets, reps: values.reps, durationMinutes: optionalInt(values.durationMinutes) ?? null, restSeconds: optionalInt(values.restSeconds) ?? null };
      return editing && editing !== 'new' ? api.patch(`/workout-plans/exercises/${editing.id}`, body) : api.post(`/workout-plans/${planId}/exercises`, body);
    },
    onSuccess: () => { toast.success('Exercise saved.'); refresh(); setEditing(null); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const removeExercise = useMutation({
    mutationFn: (exerciseId: number) => api.delete(`/workout-plans/exercises/${exerciseId}`),
    onSuccess: () => { toast.success('Exercise removed.'); refresh(); setDeleteTarget(null); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const togglePlan = useMutation({
    mutationFn: (isActive: boolean) => api.patch(`/workout-plans/${planId}`, { isActive }),
    onSuccess: () => { toast.success('Plan updated.'); refresh(); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const progressForm = useForm<ProgressForm>({ resolver: zodResolver(progressSchema), defaultValues: { exerciseId: '', setsCompleted: '', repsCompleted: '', weightKg: '', notes: '' } });
  const logProgress = useMutation({
    mutationFn: (values: ProgressForm) => api.post(`/workout-plans/${planId}/progress`, {
      exerciseId: values.exerciseId ? Number(values.exerciseId) : undefined,
      setsCompleted: optionalInt(values.setsCompleted), repsCompleted: optionalInt(values.repsCompleted),
      weightKg: values.weightKg.trim() === '' ? undefined : Number(values.weightKg), notes: values.notes || undefined,
    }),
    onSuccess: () => { toast.success('Workout logged. Nice work!'); progressForm.reset(); queryClient.invalidateQueries({ queryKey: ['workout', planId, 'progress'] }); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (plan.isLoading) return <LoadingState />;
  if (plan.error) return <ErrorMessage error={plan.error} onRetry={() => plan.refetch()} />;
  const p = plan.data!;
  const { register, handleSubmit, formState: { errors } } = exerciseForm;

  return (
    <>
      <PageHeader
        title={p.name}
        subtitle={`For ${fullName(p.member.user)}${p.trainer ? ` · Trainer ${fullName(p.trainer.user)}` : ''} · ${formatDate(p.startDate)}${p.endDate ? ` to ${formatDate(p.endDate)}` : ''}`}
        actions={<>
          {p.isActive ? <Badge tone="green">Active</Badge> : <Badge>Inactive</Badge>}
          {canEdit && <Button variant="secondary" onClick={() => togglePlan.mutate(!p.isActive)}>{p.isActive ? 'Deactivate plan' : 'Reactivate plan'}</Button>}
          {canEdit && <Button onClick={() => setEditing('new')}>Add exercise</Button>}
        </>}
      />
      {p.description && <p className="mb-6 max-w-2xl text-sm text-slate-700">{p.description}</p>}

      <div className="space-y-6">
        {p.exercises.length === 0 ? <EmptyState title="No exercises yet" hint={canEdit ? 'Add the first exercise to this plan.' : 'Your trainer has not added exercises yet.'} /> : (
          <DataTable
            rows={p.exercises}
            rowKey={(e) => e.id}
            columns={[
              { header: '#', cell: (e) => e.orderIndex },
              { header: 'Exercise', cell: (e) => <div><p className="font-medium">{e.name}</p>{e.instructions && <p className="text-xs text-slate-500">{e.instructions}</p>}</div> },
              { header: 'Sets × reps', cell: (e) => `${e.sets} × ${e.reps}` },
              { header: 'Duration', cell: (e) => (e.durationMinutes ? `${e.durationMinutes} min` : '-') },
              { header: 'Rest', cell: (e) => (e.restSeconds !== null ? `${e.restSeconds} s` : '-') },
              ...(canEdit ? [{ header: 'Actions', cell: (e: Exercise) => (
                <div className="flex gap-1"><Button variant="ghost" small onClick={() => setEditing(e)}>Edit</Button><Button variant="ghost" small onClick={() => setDeleteTarget(e)}>Remove</Button></div>
              ) }] : []),
            ]}
          />
        )}

        {isMember && (
          <Card title="Log a workout">
            <form onSubmit={progressForm.handleSubmit((values) => logProgress.mutate(values))} noValidate className="grid gap-4 sm:grid-cols-2">
              <SelectField label="Exercise (optional)" {...progressForm.register('exerciseId')}>
                <option value="">Whole session</option>
                {p.exercises.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </SelectField>
              <TextField label="Sets completed" type="number" min="0" {...progressForm.register('setsCompleted')} />
              <TextField label="Reps per set" type="number" min="0" {...progressForm.register('repsCompleted')} />
              <TextField label="Weight (kg)" type="number" step="0.5" min="0" {...progressForm.register('weightKg')} />
              <div className="sm:col-span-2"><TextAreaField label="Notes (optional)" {...progressForm.register('notes')} /></div>
              <div className="sm:col-span-2"><Button type="submit" loading={logProgress.isPending}>Save workout</Button></div>
            </form>
          </Card>
        )}

        <Card title="Progress history">
          {progress.isLoading && <LoadingState />}
          {progress.error && <ErrorMessage error={progress.error} />}
          {progress.data && progress.data.length === 0 && <p className="text-sm text-slate-600">No workouts logged yet.</p>}
          {progress.data && progress.data.length > 0 && (
            <DataTable
              rows={progress.data}
              rowKey={(r) => r.id}
              columns={[
                { header: 'Date', cell: (r) => formatDateTime(r.completedAt) },
                { header: 'Exercise', cell: (r) => r.exercise?.name ?? 'Whole session' },
                { header: 'Sets', cell: (r) => r.setsCompleted ?? '-' },
                { header: 'Reps', cell: (r) => r.repsCompleted ?? '-' },
                { header: 'Weight', cell: (r) => (r.weightKg !== null ? `${r.weightKg} kg` : '-') },
                { header: 'Notes', cell: (r) => r.notes ?? '-' },
              ]}
            />
          )}
        </Card>
      </div>

      <Modal open={editing !== null} title={editing === 'new' ? 'Add exercise' : 'Edit exercise'} onClose={() => setEditing(null)}>
        <form onSubmit={handleSubmit((values) => saveExercise.mutate(values))} noValidate className="space-y-4">
          <TextField label="Exercise name" error={errors.name?.message} {...register('name')} />
          <TextAreaField label="Instructions (optional)" error={errors.instructions?.message} {...register('instructions')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Sets" type="number" min="1" error={errors.sets?.message} {...register('sets', { valueAsNumber: true })} />
            <TextField label="Reps" type="number" min="1" error={errors.reps?.message} {...register('reps', { valueAsNumber: true })} />
            <TextField label="Duration in minutes (optional)" type="number" min="1" {...register('durationMinutes')} />
            <TextField label="Rest in seconds (optional)" type="number" min="0" {...register('restSeconds')} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" loading={saveExercise.isPending}>Save exercise</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog open={deleteTarget !== null} danger title="Remove this exercise?" message="Logged progress keeps its date and notes but is no longer linked to this exercise." confirmLabel="Remove" loading={removeExercise.isPending} onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteTarget && removeExercise.mutate(deleteTarget.id)} />
    </>
  );
}
