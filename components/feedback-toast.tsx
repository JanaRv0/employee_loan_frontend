'use client';

import { useEffect } from 'react';

const accentColor: Record<string, string> = {
  danger: '#b83b32',
  success: '#2f7d4f',
  warning: '#b4690e',
  info: '#a15c2a',
};

export function FeedbackToast({
  message,
  variant = 'danger',
  onClose,
}: Readonly<{
  message: string;
  variant?: 'danger' | 'success' | 'warning' | 'info';
  onClose: () => void;
}>) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onClose, 4500);
    return () => window.clearTimeout(timer);
  }, [message, onClose]);

  if (!message) return null;

  return (
    <div className="feedback-toast position-fixed end-0 top-0 p-3 fade-in">
      <div
        className="bg-white rounded-3 shadow-lg p-3 d-flex align-items-start gap-3"
        style={{
          border: '1px solid #e2e8f0',
          borderLeft: `4px solid ${accentColor[variant] ?? '#4f46e5'}`,
        }}
        role="alert"
      >
        <div className="flex-grow-1 small fw-medium text-dark">{message}</div>
        <button className="btn-close btn-sm" onClick={onClose} type="button" aria-label="Close" />
      </div>
    </div>
  );
}
