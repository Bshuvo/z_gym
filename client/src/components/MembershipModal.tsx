// Assign a new membership to a member, or renew an existing one. Optionally records the first payment.
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { SelectField, TextField } from './forms';
import { Button, Modal } from './ui';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { Membership, Plan } from '../types';
import { formatDate, formatMoney } from '../utils/format';

const schema = z.object({
  planId: z.string().min(1, 'Choose a plan'),
  recordPayment: z.boolean(),
  amount: z.string(),
  method: z.enum(['CASH', 'CARD', 'BANK_TRANSFER']),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onClose: () => void;
  memberId: number;
  renewFrom?: Membership; // set to renew; leave empty to assign a brand-new membership
}

export default function MembershipModal({ open, onClose, memberId, renewFrom }: Props) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { register, handleSubmit, watch, setError, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: { planId: renewFrom ? String(renewFrom.plan.id) : '', recordPayment: false, amount: '', method: 'CASH' },
  });

  const plans = useQuery({ queryKey: ['plans'], queryFn: () => api.get<Plan[]>('/plans'), enabled: open });
  const activePlans = (plans.data ?? []).filter((plan) => plan.isActive);
  const selectedPlan = activePlans.find((plan) => String(plan.id) === watch('planId'));
  const recordPayment = watch('recordPayment');

  const mutation = useMutation({
    mutationFn: (body: unknown) =>
      renewFrom ? api.post(`/memberships/${renewFrom.id}/renew`, body) : api.post('/memberships', { ...(body as object), memberId }),
    onSuccess: () => {
      toast.success(renewFrom ? 'Membership renewed.' : 'Membership assigned.');
      queryClient.invalidateQueries();
      reset();
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const onSubmit = (values: FormValues) => {
    let payment: { amount: number; method: string } | undefined;
    if (values.recordPayment) {
      const amount = Number(values.amount);
      if (!values.amount || Number.isNaN(amount) || amount <= 0) {
        setError('amount', { message: 'Enter the amount received' });
        return;
      }
      payment = { amount, method: values.method };
    }
    mutation.mutate({ planId: Number(values.planId), payment });
  };

  return (
    <Modal open={open} title={renewFrom ? 'Renew membership' : 'Assign membership'} onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          The new membership starts when the member&apos;s current one ends (or today if they have none). Old memberships are kept as history.
          {renewFrom && <> Renewing the membership that ends on {formatDate(renewFrom.endDate)}.</>}
        </p>
        <SelectField label="Plan" error={errors.planId?.message} {...register('planId')}>
          <option value="">Choose a plan</option>
          {activePlans.map((plan) => (
            <option key={plan.id} value={plan.id}>{plan.name} - {plan.durationDays} days - {formatMoney(plan.price)}</option>
          ))}
        </SelectField>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register('recordPayment')} /> Record a payment now
        </label>
        {recordPayment && (
          <>
            <TextField label="Amount received" type="number" step="0.01" min="0" error={errors.amount?.message} hint={selectedPlan ? `Plan price: ${formatMoney(selectedPlan.price)}` : undefined} {...register('amount')} />
            <SelectField label="Payment method" {...register('method')}>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="BANK_TRANSFER">Bank transfer</option>
            </SelectField>
          </>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={mutation.isPending}>{renewFrom ? 'Renew' : 'Assign'}</Button>
        </div>
      </form>
    </Modal>
  );
}
