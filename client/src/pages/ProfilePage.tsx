import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { TextAreaField, TextField } from '../components/forms';
import { Button, Card, PageHeader } from '../components/ui';
import { useCurrentUser, useAuth } from '../hooks/useAuth';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import { humanize } from '../utils/format';

const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  phone: z.string().trim().max(30),
  dateOfBirth: z.string(),
  gender: z.string().max(30),
  address: z.string().max(255),
  emergencyContact: z.string().max(255),
  bio: z.string().max(1000),
});
type ProfileForm = z.infer<typeof profileSchema>;

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/[0-9]/, 'Include a number'),
  confirm: z.string(),
}).refine((v) => v.newPassword === v.confirm, { message: 'Passwords do not match', path: ['confirm'] });
type PasswordForm = z.infer<typeof passwordSchema>;

export default function ProfilePage() {
  const user = useCurrentUser();
  const { refreshUser } = useAuth();
  const toast = useToast();

  const profile = useForm<ProfileForm>({ resolver: zodResolver(profileSchema) });
  const resetProfile = profile.reset; // stable function, safe to use as an effect dependency
  useEffect(() => {
    resetProfile({
      firstName: user.firstName, lastName: user.lastName, phone: user.phone ?? '',
      dateOfBirth: user.member?.dateOfBirth?.slice(0, 10) ?? '', gender: user.member?.gender ?? '',
      address: user.member?.address ?? '', emergencyContact: user.member?.emergencyContact ?? '', bio: user.trainer?.bio ?? '',
    });
  }, [user, resetProfile]);

  const saveProfile = useMutation({
    mutationFn: (v: ProfileForm) => api.patch('/auth/me', {
      firstName: v.firstName, lastName: v.lastName, phone: v.phone || null,
      ...(user.member ? { dateOfBirth: v.dateOfBirth || null, gender: v.gender || null, address: v.address || null, emergencyContact: v.emergencyContact || null } : {}),
      ...(user.trainer ? { bio: v.bio || null } : {}),
    }),
    onSuccess: () => { toast.success('Profile updated.'); refreshUser(); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const password = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema), defaultValues: { currentPassword: '', newPassword: '', confirm: '' } });
  const changePassword = useMutation({
    mutationFn: (v: PasswordForm) => api.patch('/auth/change-password', { currentPassword: v.currentPassword, newPassword: v.newPassword }),
    onSuccess: () => { toast.success('Password changed.'); password.reset(); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const { register, handleSubmit, formState: { errors } } = profile;

  return (
    <>
      <PageHeader title="My profile" subtitle={`${user.email} · ${humanize(user.role)}`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Personal details">
          <form onSubmit={handleSubmit((v) => saveProfile.mutate(v))} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="First name" error={errors.firstName?.message} {...register('firstName')} />
              <TextField label="Last name" error={errors.lastName?.message} {...register('lastName')} />
            </div>
            <TextField label="Phone" type="tel" error={errors.phone?.message} {...register('phone')} />
            {user.member && (
              <>
                <TextField label="Date of birth" type="date" {...register('dateOfBirth')} />
                <TextField label="Gender" {...register('gender')} />
                <TextField label="Address" {...register('address')} />
                <TextField label="Emergency contact" {...register('emergencyContact')} />
              </>
            )}
            {user.trainer && <TextAreaField label="Bio" error={errors.bio?.message} {...register('bio')} />}
            <Button type="submit" loading={saveProfile.isPending}>Save changes</Button>
          </form>
        </Card>
        <Card title="Change password">
          <form onSubmit={password.handleSubmit((v) => changePassword.mutate(v))} noValidate className="space-y-4">
            <TextField label="Current password" type="password" autoComplete="current-password" error={password.formState.errors.currentPassword?.message} {...password.register('currentPassword')} />
            <TextField label="New password" type="password" autoComplete="new-password" error={password.formState.errors.newPassword?.message} {...password.register('newPassword')} />
            <TextField label="Confirm new password" type="password" autoComplete="new-password" error={password.formState.errors.confirm?.message} {...password.register('confirm')} />
            <Button type="submit" loading={changePassword.isPending}>Change password</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
