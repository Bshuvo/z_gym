import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { SelectField, TextAreaField, TextField } from '../components/forms';
import MemberPicker from '../components/MemberPicker';
import { Badge, Button, Card, ErrorMessage, LoadingState, PageHeader } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { AvailabilitySlot, Booking, Trainer } from '../types';
import { WEEKDAYS, formatDateTime, fullName } from '../utils/format';

const bookingSchema = z.object({
  startTime: z.string().min(1, 'Choose a start time'),
  duration: z.string(),
  notes: z.string().max(500),
});
type BookingForm = z.infer<typeof bookingSchema>;

export default function TrainerDetailPage() {
  const { id } = useParams();
  const trainerId = Number(id);
  const user = useCurrentUser();
  const toast = useToast();
  const queryClient = useQueryClient();
  const isAdmin = user.role === 'ADMIN';
  const isSelf = user.role === 'TRAINER' && user.trainer?.id === trainerId;
  const canBook = user.role === 'MEMBER' || isAdmin;

  const [pickedMember, setPickedMember] = useState<number | null>(null);
  const [memberError, setMemberError] = useState<string>();
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);

  const trainer = useQuery({ queryKey: ['trainer', trainerId], queryFn: () => api.get<Trainer>(`/trainers/${trainerId}`) });
  const busy = useQuery({ queryKey: ['trainer', trainerId, 'slots'], queryFn: () => api.get<{ startTime: string; endTime: string }[]>(`/trainers/${trainerId}/slots`) });

  useEffect(() => {
    if (trainer.data) setSlots(trainer.data.availability.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })));
  }, [trainer.data]);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<BookingForm>({ resolver: zodResolver(bookingSchema), defaultValues: { startTime: '', duration: '60', notes: '' } });

  const book = useMutation({
    mutationFn: (values: BookingForm) => {
      const start = new Date(values.startTime);
      const end = new Date(start.getTime() + Number(values.duration) * 60_000);
      return api.post<Booking>('/bookings', {
        trainerId, startTime: start.toISOString(), endTime: end.toISOString(),
        notes: values.notes || undefined, memberId: isAdmin ? pickedMember : undefined,
      });
    },
    onSuccess: () => { toast.success('Session booked.'); reset(); queryClient.invalidateQueries(); },
    onError: (error) => toast.error(errorMessage(error)), // e.g. 409 "trainer already booked"
  });

  const saveSlots = useMutation({
    mutationFn: () => api.put(`/trainers/${trainerId}/availability`, { slots }),
    onSuccess: () => { toast.success('Availability saved.'); queryClient.invalidateQueries({ queryKey: ['trainer', trainerId] }); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const updateTrainer = useMutation({
    mutationFn: (body: object) => api.patch(`/trainers/${trainerId}`, body),
    onSuccess: () => { toast.success('Trainer updated.'); queryClient.invalidateQueries(); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (trainer.isLoading) return <LoadingState />;
  if (trainer.error) return <ErrorMessage error={trainer.error} onRetry={() => trainer.refetch()} />;
  const t = trainer.data!;

  const onBook = (values: BookingForm) => {
    if (isAdmin && !pickedMember) { setMemberError('Choose the member this session is for'); return; }
    setMemberError(undefined);
    book.mutate(values);
  };

  const updateSlot = (index: number, change: Partial<AvailabilitySlot>) => setSlots((current) => current.map((slot, i) => (i === index ? { ...slot, ...change } : slot)));

  return (
    <>
      <PageHeader title={fullName(t.user)} subtitle={`${t.specialization} · ${t.experienceYears} years of experience`} actions={
        <>
          {!t.isActive && <Badge tone="red">Inactive</Badge>}
          {(isAdmin || isSelf) && <Button variant="secondary" onClick={() => updateTrainer.mutate({ isAvailable: !t.isAvailable })}>{t.isAvailable ? 'Pause new bookings' : 'Accept bookings'}</Button>}
          {isAdmin && <Button variant={t.isActive ? 'danger' : 'secondary'} onClick={() => updateTrainer.mutate({ isActive: !t.isActive })}>{t.isActive ? 'Deactivate trainer' : 'Reactivate trainer'}</Button>}
        </>
      } />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card title="About">
            <p className="text-sm text-slate-700">{t.bio ?? 'No bio yet.'}</p>
          </Card>
          <Card title="Weekly availability" actions={(isAdmin || isSelf) && <Button small loading={saveSlots.isPending} onClick={() => saveSlots.mutate()}>Save</Button>}>
            <p className="mb-3 text-xs text-slate-600">Times are in the gym&apos;s local time. With no slots set, any time can be booked.</p>
            {slots.length === 0 && <p className="text-sm text-slate-600">No availability slots set.</p>}
            <ul className="space-y-2">
              {slots.map((slot, index) => (
                (isAdmin || isSelf) ? (
                  <li key={index} className="flex flex-wrap items-center gap-2 text-sm">
                    <select aria-label="Day" value={slot.dayOfWeek} onChange={(e) => updateSlot(index, { dayOfWeek: Number(e.target.value) })} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5">
                      {WEEKDAYS.map((day, d) => <option key={day} value={d}>{day}</option>)}
                    </select>
                    <input aria-label="Start time" type="time" value={slot.startTime} onChange={(e) => updateSlot(index, { startTime: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-1.5" />
                    to
                    <input aria-label="End time" type="time" value={slot.endTime} onChange={(e) => updateSlot(index, { endTime: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-1.5" />
                    <Button variant="ghost" small onClick={() => setSlots((current) => current.filter((_, i) => i !== index))}>Remove</Button>
                  </li>
                ) : (
                  <li key={index} className="text-sm">{WEEKDAYS[slot.dayOfWeek]}: {slot.startTime} - {slot.endTime}</li>
                )
              ))}
            </ul>
            {(isAdmin || isSelf) && <Button className="mt-3" variant="secondary" small onClick={() => setSlots((current) => [...current, { dayOfWeek: 1, startTime: '09:00', endTime: '17:00' }])}>Add slot</Button>}
          </Card>
          <Card title="Already booked (next 14 days)">
            {busy.data?.length ? (
              <ul className="space-y-1 text-sm">{busy.data.map((slot) => <li key={slot.startTime}>{formatDateTime(slot.startTime)} - {formatDateTime(slot.endTime)}</li>)}</ul>
            ) : <p className="text-sm text-slate-600">No sessions booked yet. Everything in the availability hours is free.</p>}
          </Card>
        </div>

        {canBook && (
          <Card title="Book a session">
            {!t.isActive || !t.isAvailable ? (
              <p className="text-sm text-slate-600">This trainer is not accepting bookings right now.</p>
            ) : (
              <form onSubmit={handleSubmit(onBook)} noValidate className="space-y-4">
                {isAdmin && <MemberPicker value={pickedMember} onChange={setPickedMember} error={memberError} />}
                <TextField label="Start" type="datetime-local" error={errors.startTime?.message} {...register('startTime')} />
                <SelectField label="Length" {...register('duration')}>
                  {[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutes</option>)}
                </SelectField>
                <TextAreaField label="Notes for the trainer (optional)" error={errors.notes?.message} {...register('notes')} />
                <p className="text-xs text-slate-600">Booking needs an active membership that covers the session time.</p>
                <Button type="submit" loading={book.isPending}>Book session</Button>
              </form>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
