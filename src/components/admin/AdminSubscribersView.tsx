'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { SubscriberRecord } from '@/lib/types';
import {
  Card,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  PageHeader,
  Pagination,
  SearchInput,
  TableHead,
  TableShell,
  downloadCsv,
  matchesSearch,
} from './admin-ui';
import { AdminCrudProps } from './admin-types';

const PAGE_SIZE = 15;

export default function AdminSubscribersView({
  subscribers,
  adminToken,
  notify,
  onSessionExpired,
  onRefresh,
}: AdminCrudProps & { subscribers: SubscriberRecord[] }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<SubscriberRecord | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setPage(1), [query]);

  const filtered = useMemo(
    () => subscribers.filter((s) => matchesSearch(`${s.email} ${s.date}`, query)),
    [subscribers, query]
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const confirmDelete = async () => {
    if (!deleteTarget || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/subscribers/${deleteTarget._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) return onSessionExpired();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ type: 'error', text: data.error || 'Failed to delete subscriber.' });
        return;
      }
      setDeleteTarget(null);
      notify({ type: 'success', text: 'Subscriber removed.' });
      await onRefresh();
    } catch {
      notify({ type: 'error', text: 'Network error deleting subscriber.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscribers"
        subtitle="Newsletter subscribers collected from the storefront."
        actions={
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'tumanza-subscribers.csv',
                ['Email', 'Subscribed Date'],
                subscribers.map((s) => [s.email, s.date])
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-brand-charcoal hover:bg-gray-50"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        }
      />

      <SearchInput value={query} onChange={setQuery} placeholder="Search email or date..." />

      <Card className="overflow-hidden">
        {subscribers.length === 0 ? (
          <LoadingState label="No subscribers yet" />
        ) : filtered.length === 0 ? (
          <EmptyState title="No matching subscribers" />
        ) : (
          <>
            <TableShell>
              <TableHead columns={['#', 'Email', 'Subscribed On', 'Actions']} />
              <tbody className="divide-y divide-gray-100">
                {paged.map((s, idx) => (
                  <tr key={s._id} className="hover:bg-gray-50">
                    <td className="p-3 text-gray-400">{(page - 1) * PAGE_SIZE + idx + 1}</td>
                    <td className="p-3 font-semibold text-brand-charcoal">{s.email}</td>
                    <td className="p-3 text-gray-500">{s.date}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(s)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50"
                        title="Delete subscriber"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
            <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete subscriber?"
        message={`Remove ${deleteTarget?.email || ''} from the newsletter list? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
