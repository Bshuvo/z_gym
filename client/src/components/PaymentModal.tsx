// Records an offline payment (cash, card machine or bank transfer). No online payment provider is involved.
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { SelectField, TextAreaField, TextField } from './forms';
import MemberPicker from './MemberPicker';
import { Button, Modal } from './ui';
import { errorMessage } from '../hooks/useMutationHelpers';
import { useToast } from '../hooks/useToast';
import { api } from '../services/api';
import type { Membership, Payment } from '../types';
import { formatDate, formatMoney } from '../utils/format';

const paymentSchema = z.object({
  membershipId: z.string(),
  amount: z.number({ invalid_type_error: 'Enter the amount received' }).positive('Amount must be greater than zero').max(1_000_000, 'Amount is too large').multipleOf(0.01, 'Use at most 2 decimal places'),
  method: z.enum(['CASH', 'CARD', 'BANK_TRANSFER']),
  status: z.enum(['PAID', 'PENDING']),
  notes: z.string().max(255),
});
type PaymentForm = z.infer<typeof paymentSchema>;

interface Props {
  open: boolean;
  onClose: () => void;
  memberId?: number; // when known (member page), the member picker is hidden
  membershipId?: number;
  defaultAmount?: number;
}

export default function PaymentModal({ open, onClose, memberId: fixedMemberId, membershipId, defaultAmount }: Props) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [pickedMember, setPickedMember] = useState<number | null>(null);
  const [memberError, setMemberError] = useState<string>();
  const memberId = fixedMemberId ?? pickedMember;

  const { register, handleSubmit, reset, formState: { errors } } = useForm<PaymentForm>({
    resolver: zodResolver(paymentSchema),
    values: { membershipId: membershipId ? String(membershipId) : '', amount: defaultAmount ?? (undefined as unknown as number), method: 'CASH', status: 'PAID', notes: '' },
  });

  const memberships = useQuery({
    queryKey: ['member', memberId, 'memberships'],
    queryFn: () => api.get<Membership[]>(`/members/${memberId}/memberships`),
    enabled: open && memberId !== null,
  });

  const mutation = useMutation({
    mutationFn: (values: PaymentForm) =>
      api.post<Payment>('/payments', {
        memberId,
        membershipId: values.membershipId ? Number(values.membershipId) : undefined,
        amount: values.amount,
        method: values.method,
        status: values.status,
        notes: values.notes || undefined,
      }),
    onSuccess: (payment) => {
      toast.success(`Payment recorded. Receipt ${payment.receiptReference}`);
      queryClient.invalidateQueries(); // refresh every list that might show this payment
      reset();
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const onSubmit = (values: PaymentForm) => {
    if (!memberId) {
      setMemberError('Choose a member first');
      return;
    }
    setMemberError(undefined);
    mutation.mutate(values);
  };

  const owing = (memberships.data ?? []).filter((m) => m.outstanding > 0 && m.status !== 'CANCELLED');

  return (
    <Modal open={open} title="Record payment" onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {!fixedMemberId && <MemberPicker value={pickedMember} onChange={setPickedMember} error={memberError} />}
        {memberId && (
          <SelectField label="For membership (optional)" {...register('membershipId')}>
            <option value="">Not linked to a membership</option>
            {owing.map((m) => (
              <option key={m.id} value={m.id}>{m.plan.name}, ends {formatDate(m.endDate)} - owes {formatMoney(m.outstanding)}</option>
            ))}
          </SelectField>
        )}
        <TextField label="Amount received" type="number" step="0.01" min="0" inputMode="decimal" error={errors.amount?.message} {...register('amount', { valueAsNumber: true })} />
        <SelectField label="Payment method" error={errors.method?.message} {...register('method')}>
          <option value="CASH">Cash</option>
          <option value="CARD">Card</option>
          <option value="BANK_TRANSFER">Bank transfer</option>
        </SelectField>
        <SelectField label="Status" hint="Only PAID payments count as revenue." {...register('status')}>
          <option value="PAID">Paid</option>
          <option value="PENDING">Pending</option>
        </SelectField>
        <TextAreaField label="Notes (optional)" error={errors.notes?.message} {...register('notes')} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={mutation.isPending}>Save payment</Button>
        </div>
      </form>
    </Modal>
  );
}
