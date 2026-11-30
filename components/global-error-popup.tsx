'use client';

import { useEffect, useState } from 'react';
import type { AppErrorDetail } from '@/lib/api';

export function GlobalErrorPopup() {
  const [error, setError] = useState<AppErrorDetail | null>(null);

  useEffect(() => {
    let timer: number | undefined;

    const show = (detail: AppErrorDetail) => {
      setError(detail);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setError(null), 6000);
    };

    const handleApiError = (event: Event) => {
      const custom = event as CustomEvent<AppErrorDetail>;
      if (custom.detail?.message) {
        show(custom.detail);
      }
    };

    const handleWindowError = (event: ErrorEvent) => {
      console.error('[Unhandled UI Error]', {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        error: event.error,
        timestamp: new Date().toISOString(),
      });
      show({
        title: 'Unexpected Application Error',
        message: 'Something unexpected happened on this page. Please refresh and try again.',
      });
    };

    window.addEventListener('app:api-error', handleApiError);
    window.addEventListener('error', handleWindowError);

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('app:api-error', handleApiError);
      window.removeEventListener('error', handleWindowError);
    };
  }, []);

  if (!error) return null;

  return (
    <div
      className="position-fixed top-0 end-0 p-3 fade-in"
      style={{ zIndex: 2000, width: 'min(100%, 440px)' }}
      role="alertdialog"
      aria-live="assertive"
    >
      <div
        className="bg-white rounded-3 shadow-lg p-3"
        style={{
          border: '1px solid #e7dfd8',
          borderLeft: '5px solid #b83b32',
        }}
      >
        <div className="d-flex align-items-start gap-3">
          <div
            className="rounded-circle d-inline-flex align-items-center justify-content-center flex-shrink-0 mt-1"
            style={{ width: '32px', height: '32px', background: '#fdf1f0', color: '#b83b32' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div className="flex-grow-1">
            <div className="fw-bold small" style={{ color: '#231712' }}>
              {error.title}
            </div>
            <div className="small mt-1" style={{ color: '#5c493e', lineHeight: 1.45 }}>
              {error.message}
            </div>
          </div>
          <button
            className="btn-close btn-sm"
            type="button"
            aria-label="Close"
            onClick={() => setError(null)}
          />
        </div>
      </div>
    </div>
  );
}
