'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { FeedbackToast } from '@/components/feedback-toast';
import { LoanLimits } from '@/components/loan-limits';
import { apiRequest } from '@/lib/api';
import { getAuthUser } from '@/lib/auth';
import type { LoanDefinitions } from '@/lib/types';

export default function LoanManagementPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [definitions, setDefinitions] = useState<LoanDefinitions | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function load() {
    try { setDefinitions(await apiRequest<LoanDefinitions>('/loans/definitions')); }
    catch (error) { setError(error instanceof Error ? error.message : 'Unable to load loan limits.'); }
  }
  useEffect(() => {
    const user = getAuthUser();
    if (!user) { router.replace('/login'); return; }
    if (user.role !== 'ADMIN') { router.replace('/loans'); return; }
    setAllowed(true); load();
  }, [router]);
  if (!allowed) return null;
  return <AppShell>
    <FeedbackToast message={error} onClose={() => setError('')} />
    <FeedbackToast message={message} variant="success" onClose={() => setMessage('')} />
    <div className="mb-4"><h1 className="page-title fw-bold mb-1">Loan Management</h1><p className="text-secondary mb-0">Set maximum amounts for each loan type.</p></div>
    {definitions ? <LoanLimits definitions={definitions} onError={setError} onSaved={() => { setMessage('Loan limit saved.'); load(); }} /> : error ? <button className="btn btn-outline-secondary" onClick={load} type="button">Retry</button> : <p role="status">Loading limits...</p>}
  </AppShell>;
}
