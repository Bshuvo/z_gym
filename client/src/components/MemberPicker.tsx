// Search box + dropdown for choosing a member (used in payment, booking and workout forms).
import { useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from '../hooks/useDebounce';
import { api } from '../services/api';
import type { Member } from '../types';
import { fullName } from '../utils/format';

export default function MemberPicker({ value, onChange, label = 'Member', error }: { value: number | null; onChange: (id: number | null) => void; label?: string; error?: string }) {
  const id = useId();
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const results = useQuery({
    queryKey: ['members', 'picker', debounced],
    queryFn: () => api.getPage<Member>('/members', { search: debounced, pageSize: 8, status: 'active' }),
  });

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-medium text-slate-700">{label}</legend>
      <label htmlFor={`${id}-search`} className="sr-only">Search members by name or email</label>
      <input id={`${id}-search`} type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Type a name or email to search" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      <label htmlFor={`${id}-select`} className="sr-only">Choose a member</label>
      <select id={`${id}-select`} value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)} className={`w-full rounded-lg border bg-white px-3 py-2 text-sm ${error ? 'border-red-400' : 'border-slate-300'}`}>
        <option value="">{results.isLoading ? 'Searching...' : 'Choose a member'}</option>
        {results.data?.items.map((member) => (
          <option key={member.id} value={member.id}>{fullName(member.user)} ({member.user.email})</option>
        ))}
      </select>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </fieldset>
  );
}
