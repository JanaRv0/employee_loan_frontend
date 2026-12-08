'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { DataTable } from '@/components/data-table';
import { apiRequest } from '@/lib/api';

interface ChangeRequestItem {
  id: number;
  action: string;
  status: string;
  reason?: string;
  createdAt: string;
  employee?: { fullName: string };
}

export default function RequestsPage() {
  const [requests, setRequests] = useState<ChangeRequestItem[]>([]);

  useEffect(() => {
    apiRequest<ChangeRequestItem[]>('/change-requests').then(setRequests).catch(() => setRequests([]));
  }, []);

  async function approve(id: number) {
    try {
      await apiRequest(`/change-requests/${id}/approve`, { method: 'PATCH', body: JSON.stringify({ note: 'Approved from dashboard' }) });
      setRequests((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.error(err);
    }
  }

  async function reject(id: number) {
    try {
      await apiRequest(`/change-requests/${id}/reject`, { method: 'PATCH', body: JSON.stringify({ note: 'Rejected from dashboard' }) });
      setRequests((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <AppShell>
      <div className="mb-4">
        <div className="text-uppercase text-secondary small fw-semibold">Approval Queue</div>
        <h1 className="page-title fw-bold">Legacy Change Requests</h1><p className="text-secondary">New staff changes save immediately and appear in Activity &amp; change logs. This page retains older approval requests.</p>
      </div>
      <DataTable<ChangeRequestItem>
        rows={requests}
        columns={[
          { header: 'Employee', render: (item) => item.employee?.fullName ?? 'N/A' },
          { header: 'Action', render: (item) => item.action === 'DELETE' ? 'Deactivate employee' : item.action },
          { header: 'Requested Change', render: (item) => item.reason || '-' },
          { header: 'Status', render: (item) => item.status },
          { header: 'Requested', render: (item) => item.createdAt.slice(0, 10) },
          {
            header: 'Actions',
            render: (item) => (
              <div className="d-flex gap-2">
                <button className="btn btn-sm btn-success" onClick={() => approve(item.id)} type="button">Approve</button>
                <button className="btn btn-sm btn-outline-danger" onClick={() => reject(item.id)} type="button">Reject</button>
              </div>
            ),
          },
        ]}
      />
    </AppShell>
  );
}
