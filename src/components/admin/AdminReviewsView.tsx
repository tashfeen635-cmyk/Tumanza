'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  Card,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  TableHead,
  TableShell,
  matchesSearch,
} from './admin-ui';
import { AdminCrudProps } from './admin-types';

const PAGE_SIZE = 15;

interface ReviewRow {
  _id: string;
  productName: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export default function AdminReviewsView({
  reviews,
  adminToken,
  notify,
  onSessionExpired,
  onRefresh,
}: AdminCrudProps & { reviews: ReviewRow[] }) {
  const [query, setQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<ReviewRow | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setPage(1), [query, ratingFilter]);

  const filtered = useMemo(
    () =>
      reviews.filter(
        (r) =>
          matchesSearch(`${r.productName} ${r.userName} ${r.comment}`, query) &&
          (!ratingFilter || String(r.rating) === ratingFilter)
      ),
    [reviews, query, ratingFilter]
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const avg = reviews.length
    ? (reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / reviews.length).toFixed(1)
    : '—';

  const confirmDelete = async () => {
    if (!deleteTarget || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/reviews/${deleteTarget._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) return onSessionExpired();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ type: 'error', text: data.error || 'Failed to delete review.' });
        return;
      }
      setDeleteTarget(null);
      notify({ type: 'success', text: 'Review deleted.' });
      await onRefresh();
    } catch {
      notify({ type: 'error', text: 'Network error deleting review.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Reviews"
        subtitle="Moderate customer reviews and ratings."
        actions={
          <div className="flex gap-2">
            <div className="bg-white border border-gray-100 rounded-xl px-4 py-2 text-xs">
              <span className="text-gray-400">Total: </span>
              <strong className="text-brand-charcoal">{reviews.length}</strong>
            </div>
            <div className="bg-white border border-gray-100 rounded-xl px-4 py-2 text-xs">
              <span className="text-gray-400">Average: </span>
              <strong className="text-amber-600">{avg} ★</strong>
            </div>
          </div>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search product, customer, or comment..."
          className="flex-1"
        />
        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          className="text-xs p-2.5 rounded-xl border border-gray-300 bg-white sm:w-44"
        >
          <option value="">All ratings</option>
          {[5, 4, 3, 2, 1].map((r) => (
            <option key={r} value={String(r)}>{r} stars</option>
          ))}
        </select>
      </div>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState title="No reviews found" />
        ) : (
          <>
            <TableShell>
              <TableHead columns={['Product', 'Customer', 'Rating', 'Comment', 'Date', 'Actions']} />
              <tbody className="divide-y divide-gray-100">
                {paged.map((r) => (
                  <tr key={r._id} className="hover:bg-gray-50 align-top">
                    <td className="p-3">
                      <span className="font-bold text-brand-charcoal block">{r.productName}</span>
                      {String(r.productName).includes('Signature') && (
                        <span className="text-[10px] text-gray-400">★ Signature</span>
                      )}
                    </td>
                    <td className="p-3 text-gray-600">{r.userName}</td>
                    <td className="p-3 text-amber-500 font-bold whitespace-nowrap">{r.rating} ★</td>
                    <td className="p-3 text-gray-600 max-w-md break-words">
                      {r.comment || <span className="text-gray-400 italic">No written comment</span>}
                    </td>
                    <td className="p-3 text-gray-400 whitespace-nowrap">
                      {String(r.createdAt || '').slice(0, 10)}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(r)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50"
                        title="Delete review"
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
        title="Delete review?"
        message={`Delete the ${deleteTarget?.rating || ''}-star review by ${deleteTarget?.userName || ''}? Product rating averages will recalculate.`}
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
