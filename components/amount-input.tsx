'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { amountEntryError } from '@/lib/amount-validation';

export function AmountInput({ value, onValueChange, maximum, id, label, className = 'form-control', disabled = false }: {
  value: string; onValueChange: (value: string) => void; maximum?: string | number;
  id?: string; label: string; className?: string; disabled?: boolean;
}) {
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [rejected, setRejected] = useState('');
  const cap = maximum === undefined ? NaN : Number(maximum);
  const unavailable = !Number.isFinite(cap) || cap <= 0;
  const invalidValue = value !== '' && (!/^\d+(\.\d{1,2})?$/.test(value) || Number(value) <= 0 || Number(value) > cap);
  const error = rejected || (invalidValue ? `Enter an amount from 0.01 to ${Number(cap).toLocaleString()}.` : '');
  useEffect(() => { input.current?.setCustomValidity(error); }, [error]);
  useEffect(() => { setRejected(''); }, [maximum, value]);

  function change(next: string) {
    const message = amountEntryError(next, cap);
    if (message) {
      setRejected(message);
      input.current?.setCustomValidity(message);
      return;
    }
    setRejected('');
    input.current?.setCustomValidity('');
    onValueChange(next);
  }

  return <div className="amount-input-control">
    <input ref={input} id={id} aria-label={label} className={`${className}${error ? ' is-invalid' : ''}`}
      type="text" inputMode="decimal" autoComplete="off" required disabled={disabled || unavailable}
      value={value} onChange={(event) => change(event.target.value)} placeholder="0.00"
      aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} />
    {error ? <div id={errorId} role="alert" className="invalid-feedback d-block">{error}</div> : null}
  </div>;
}
