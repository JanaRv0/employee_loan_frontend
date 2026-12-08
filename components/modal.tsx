'use client';

import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

export function Modal({ title, onClose, children, compact = false }: { title: string; onClose: () => void; children: ReactNode; compact?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    const overflow = document.body.style.overflow;
    element?.showModal(); document.body.style.overflow = 'hidden';
    return () => { element?.close(); document.body.style.overflow = overflow; };
  }, []);
  return <dialog ref={dialog} className={`death-history-dialog${compact ? ' compact-modal' : ''}`} aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="p-4"><div className="d-flex justify-content-between align-items-center gap-3 mb-3">
      <h2 className="h5 fw-bold mb-0" id={titleId}>{title}</h2>
      <button className="btn-close" type="button" aria-label="Close popup" onClick={onClose} />
    </div>{children}</div>
  </dialog>;
}
