// One page for both "Register member" (/members/new) and "Edit member" (/members/:id/edit).
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { TextField } from '../components/forms';
import { Button, Card, ErrorMessage, LoadingState, PageHeader } from '../components/ui';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { Member } from '../types';

const profileShape = {
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  phone: z.string().trim().max(30),
  dateOfBirth: z.string(),
  gender: z.string().trim().max(30),
  address: z.string().trim().max(255),
  emergencyContact: z.string().trim().max(255),
};

// When editing, email/password are not changed here, so those fields accept anything.
const createSchema = z.object({
  ...profileShape,
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/[0-9]/, 'Include a number'),
});
const editSchema = z.object({ ...profileShape, email: z.string(), password: z.string() });
type MemberForm = z.infer<typeof createSchema>;

export default function MemberFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const existing = useQuery({ queryKey: ['member', Number(id)], queryFn: () => api.get<Member>(`/members/${id}`), enabled: isEdit });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<MemberForm>({
    resolver: zodResolver(isEdit ? editSchema : createSchema),
    defaultValues: { firstName: '', lastName: '', email: '', password: '', phone: '', dateOfBirth: '', gender: '', address: '', emergencyContact: '' },
  });

  // When the existing member arrives from the API, fill the form with it.
  useEffect(() => {
    if (existing.data) {
      const m = existing.data;
      reset({
        firstName: m.user.firstName, lastName: m.user.lastName, email: m.user.email, password: '',
        phone: m.user.phone ?? '', dateOfBirth: m.dateOfBirth ? m.dateOfBirth.slice(0, 10) : '',
        gender: m.gender ?? '', address: m.address ?? '', emergencyContact: m.emergencyContact ?? '',
      });
    }
  }, [existing.data, reset]);

  const mutation = useMutation({
    mutationFn: (values: MemberForm) => {
      if (isEdit) {
        // Edit: send empty fields as null so they are cleared
        return api.patch<Member>(`/members/${id}`, {
          firstName: values.firstName, lastName: values.lastName,
          phone: values.phone || null, dateOfBirth: values.dateOfBirth || null,
          gender: values.gender || null, address: values.address || null, emergencyContact: values.emergencyContact || null,
        });
      }
      return api.post<Member>('/members', {
        firstName: values.firstName, lastName: values.lastName, email: values.email, password: values.password,
        phone: values.phone || undefined, dateOfBirth: values.dateOfBirth || undefined,
        gender: values.gender || undefined, address: values.address || undefined, emergencyContact: values.emergencyContact || undefined,
      });
    },
    onSuccess: (member) => {
      toast.success(isEdit ? 'Member updated.' : 'Member registered.');
      queryClient.invalidateQueries();
      navigate(`/members/${member.id}`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (isEdit && existing.isLoading) return <LoadingState />;
  if (isEdit && existing.error) return <ErrorMessage error={existing.error} />;

  return (
    <>
      <PageHeader title={isEdit ? 'Edit member' : 'Register member'} subtitle={isEdit ? 'Update contact and profile details.' : 'Creates the member account and their personal QR value.'} />
      <Card>
        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="grid gap-4 sm:grid-cols-2">
          <TextField label="First name" error={errors.firstName?.message} {...register('firstName')} />
          <TextField label="Last name" error={errors.lastName?.message} {...register('lastName')} />
          {!isEdit && (
            <>
              <TextField label="Email" type="email" error={errors.email?.message} {...register('email')} />
              <TextField label="Temporary password" type="password" autoComplete="new-password" hint="Min 8 characters with a letter and a number. Tell the member to change it after the first login." error={errors.password?.message} {...register('password')} />
            </>
          )}
          <TextField label="Phone" type="tel" error={errors.phone?.message} {...register('phone')} />
          <TextField label="Date of birth" type="date" error={errors.dateOfBirth?.message} {...register('dateOfBirth')} />
          <TextField label="Gender" error={errors.gender?.message} {...register('gender')} />
          <TextField label="Emergency contact" error={errors.emergencyContact?.message} {...register('emergencyContact')} />
          <div className="sm:col-span-2">
            <TextField label="Address" error={errors.address?.message} {...register('address')} />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" loading={mutation.isPending}>{isEdit ? 'Save changes' : 'Register member'}</Button>
          </div>
        </form>
      </Card>
    </>
  );
}
