import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { TextField } from '../components/forms';
import { Button } from '../components/ui';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useAuth } from '../hooks/useAuth';
import { homePathFor } from '../utils/navigation';

// Zod describes what a valid form looks like; React Hook Form runs it on submit and shows the messages.
const loginSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});
type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  if (user) return <Navigate to={homePathFor(user)} replace />;

  const onSubmit = async (values: LoginForm) => {
    setServerError(null);
    try {
      const loggedIn = await login(values.email, values.password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : homePathFor(loggedIn), { replace: true });
    } catch (error) {
      setServerError(errorMessage(error));
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-iron-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-600 text-xl font-bold">Z</span>
          <span className="text-lg font-semibold">Z Gym</span>
        </div>
        <div>
          <h1 className="max-w-sm text-4xl font-semibold leading-tight">Every member, payment and session in one place.</h1>
          <p className="mt-4 max-w-sm text-iron-300">Memberships, front-desk check-ins, trainer bookings and retention alerts for your gym.</p>
        </div>
        <p className="text-sm text-iron-300">Accounts are created by the gym front desk.</p>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="w-full max-w-sm space-y-5">
          <div>
            <h2 className="text-2xl font-semibold text-iron-900">Log in</h2>
            <p className="mt-1 text-sm text-slate-600">Use the email and password from the gym.</p>
          </div>
          {serverError && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">{serverError}</p>
          )}
          <TextField label="Email" type="email" autoComplete="username" error={errors.email?.message} {...register('email')} />
          <TextField label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
          <Button type="submit" className="w-full" loading={isSubmitting}>Log in</Button>
        </form>
      </div>
    </div>
  );
}
