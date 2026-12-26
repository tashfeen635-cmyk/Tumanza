'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, SlidersHorizontal, X } from 'lucide-react';
import { useModalAccessibility } from '@/lib/useModalAccessibility';
import {
  Card,
  DateRangeBar,
  EmptyState,
  LoadingState,
  MetricCard,
  PageHeader,
  Pagination,
  SearchInput,
  StatusBadge,
  TableHead,
  TableShell,
  downloadCsv,
  matchesSearch,
  money,
} from './admin-ui';
import { AdminCrudProps } from './admin-types';

const PAGE_SIZE = 12;

interface StockRow {
  productId: string;
  name: string;
  sku: string;
  isSignature: boolean;
  tracked: boolean;
  stockQuantity: number | null;
  costPrice: number | null;
  price: number | null;
  lowStockThreshold: number;
  stockStatus: string;
  stockValue: number | null;
  potentialRevenue: number | null;
}

interface MovementRow {
  _id: string;
  productName: string;
  type: string;
  quantityDelta: number;
  unitCost: number;
  totalCost: number;
  referenceType: string;
  referenceId: string;
  note: string;
  createdAt: string;
}

export default function AdminInventoryView({
  adminToken,
  notify,
  onSessionExpired,
  onRefresh,
}: AdminCrudProps) {
  const [rows, setRows] = useState<StockRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [onlyAlerts, setOnlyAlerts] = useState(false);
  const [movementFrom, setMovementFrom] = useState('');
  const [movementTo, setMovementTo] = useState('');
  const [adjustTarget, setAdjustTarget] = useState<StockRow | null>(null);
  const [delta, setDelta] = useState('');
  const [adjustType, setAdjustType] = useState<'adjustment' | 'damage'>('adjustment');
  const [adjustNote, setAdjustNote] = useState('');
  const [saving, setSaving] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useModalAccessibility(Boolean(adjustTarget), () => setAdjustTarget(null), modalRef);

  useEffect(() => setPage(1), [query, onlyAlerts]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/inventory', {
        headers: { Authorization: `Bearer ${adminToken}` },
        cache: 'no-store',
      });
      if (res.status === 401) return onSessionExpired();
      if (!res.ok) {
        notify({ type: 'error', text: 'Could not load inventory.' });
        return;
      }
      const data = await res.json();
      setRows(Array.isArray(data.rows) ? data.rows : []);
      setMovements(Array.isArray(data.movements) ? data.movements : []);
      setSummary(data.summary || null);
    } catch {
      notify({ type: 'error', text: 'Network error loading inventory.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          matchesSearch(`${r.name} ${r.sku} ${r.stockStatus}`, query) &&
          (!onlyAlerts || (r.tracked && r.stockQuantity !== null && r.stockQuantity <= r.lowStockThreshold))
      ),
    [rows, query, onlyAlerts]
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const filteredMovements = useMemo(
    () =>
      movements.filter((m) => {
        const d = String(m.createdAt || '').slice(0, 10);
        return (!movementFrom || d >= movementFrom) && (!movementTo || d <= movementTo);
      }),
    [movements, movementFrom, movementTo]
  );

  const submitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget || saving) return;
    const n = Number(delta);
    if (!Number.isInteger(n) || n === 0) {
      notify({ type: 'error', text: 'Enter a non-zero whole number for the stock change.' });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          productId: adjustTarget.productId,
          quantityDelta: n,
          type: adjustType,
          note: adjustNote,
        }),
      });
      if (res.status === 401) return onSessionExpired();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ type: 'error', text: data.error || 'Failed to adjust stock.' });
        return;
      }
      setAdjustTarget(null);
      setDelta('');
      setAdjustNote('');
      notify({ type: 'success', text: `Stock updated to ${data.stockQuantity} units.` });
      await load();
      await onRefresh();
    } catch {
      notify({ type: 'error', text: 'Network error adjusting stock.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock & Cost"
        subtitle="Live stock quantities, unit costs, low-stock alerts, and stock movement ledger."
        actions={
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'tumanza-stock-cost.csv',
                ['Product', 'SKU', 'Tracked', 'Stock Qty', 'Unit Cost', 'Price', 'Status', 'Stock Value'],
                rows.map((r) => [
                  r.name, r.sku, r.tracked ? 'Yes' : 'No', r.stockQuantity ?? '',
                  r.costPrice ?? '', r.price ?? '', r.stockStatus, r.stockValue ?? '',
                ])
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-brand-charcoal hover:bg-gray-50"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Tracked Units On Hand" value={Number(summary?.totalUnits || 0)} />
        <MetricCard label="Inventory At Cost" value={money(summary?.inventoryCost)} />
        <MetricCard label="Low / Out of Stock" value={Number(summary?.lowStockItems || 0)} tone="warning" />
        <MetricCard
          label="Untracked / Missing Cost"
          value={`${Number(summary?.untrackedItems || 0)} / ${Number(summary?.unknownCostItems || 0)}`}
          hint="Products / tracked with unknown cost"
          tone="muted"
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search product, SKU, or status..." className="flex-1" />
        <button
          type="button"
          onClick={() => setOnlyAlerts((v) => !v)}
          className={`px-4 py-2.5 rounded-xl border text-xs font-semibold ${
            onlyAlerts
              ? 'bg-amber-50 border-amber-300 text-amber-800'
              : 'bg-white border-gray-300 text-gray-600'
          }`}
        >
          {onlyAlerts ? 'Showing alerts only' : 'Show low-stock only'}
        </button>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState label="Loading stock..." />
        ) : filtered.length === 0 ? (
          <EmptyState title="No stock rows found" />
        ) : (
          <>
            <TableShell>
              <TableHead columns={['Product', 'SKU', 'Stock Qty', 'Unit Cost', 'Retail Price', 'Status', 'Stock Value', 'Adjust']} />
              <tbody className="divide-y divide-gray-100">
                {paged.map((r) => (
                  <tr key={r.productId} className="hover:bg-gray-50">
                    <td className="p-3">
                      <span className="font-bold text-brand-charcoal block">{r.name}</span>
                      {r.isSignature && <span className="text-[10px] text-gray-400">★ Signature</span>}
                    </td>
                    <td className="p-3 text-gray-500">{r.sku || '-'}</td>
                    <td className="p-3 font-bold text-brand-charcoal">
                      {r.stockQuantity !== null ? `${r.stockQuantity} (alert ≤${r.lowStockThreshold})` : 'Untracked'}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {r.costPrice !== null ? money(r.costPrice) : <span className="text-amber-700 text-[11px]">Unknown</span>}
                    </td>
                    <td className="p-3 whitespace-nowrap">{r.price !== null ? money(r.price) : '-'}</td>
                    <td className="p-3"><StatusBadge status={r.stockStatus} /></td>
                    <td className="p-3 whitespace-nowrap font-semibold">
                      {r.stockValue !== null ? money(r.stockValue) : '-'}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        disabled={!r.tracked || r.isSignature}
                        onClick={() => {
                          setAdjustTarget(r);
                          setDelta('');
                          setAdjustType('adjustment');
                          setAdjustNote('');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-brand-charcoal hover:bg-gray-50 disabled:opacity-40"
                        title={r.isSignature ? 'Adjust signature stock in Signature Product editor' : 'Manual stock adjustment'}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" /> Adjust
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

      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-brand-charcoal">
              Stock Movement Ledger
            </h2>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Purchases, sales, cancellations, refunds, and manual adjustments (latest 250 records).
            </p>
          </div>
          <DateRangeBar
            from={movementFrom}
            to={movementTo}
            onFromChange={setMovementFrom}
            onToChange={setMovementTo}
            onClear={() => { setMovementFrom(''); setMovementTo(''); }}
          />
        </div>
        <Card className="overflow-hidden">
          {filteredMovements.length === 0 ? (
            <EmptyState title="No movements in this range" />
          ) : (
            <TableShell>
              <TableHead columns={['Date', 'Product', 'Type', 'Delta', 'Unit Cost', 'Reference', 'Note']} />
              <tbody className="divide-y divide-gray-100">
                {filteredMovements.slice(0, 60).map((m) => (
                  <tr key={m._id} className="hover:bg-gray-50">
                    <td className="p-3 text-gray-400 whitespace-nowrap">{String(m.createdAt || '').slice(0, 10)}</td>
                    <td className="p-3 font-semibold text-brand-charcoal">{m.productName}</td>
                    <td className="p-3 capitalize">{m.type.replace('_', ' ')}</td>
                    <td className={`p-3 font-bold whitespace-nowrap ${m.quantityDelta >= 0 ? 'text-brand-darkgreen' : 'text-red-600'}`}>
                      {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="p-3 whitespace-nowrap">{money(m.unitCost)}</td>
                    <td className="p-3 text-[11px] text-gray-500">{m.referenceType || '-'}</td>
                    <td className="p-3 text-gray-500 max-w-sm truncate" title={m.note}>{m.note || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          )}
        </Card>
      </div>

      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setAdjustTarget(null)} />
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Adjust stock for ${adjustTarget.name}`}
            className="relative bg-white rounded-2xl max-w-md w-full p-6 z-10 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              aria-label="Close"
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-serif font-bold text-brand-charcoal mb-1">Adjust Stock</h3>
            <p className="text-xs text-gray-500 mb-4">
              {adjustTarget.name} — current: <strong>{adjustTarget.stockQuantity} units</strong>
            </p>
            <form onSubmit={submitAdjustment} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Type</label>
                  <select
                    value={adjustType}
                    onChange={(e) => setAdjustType(e.target.value as 'adjustment' | 'damage')}
                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-white"
                  >
                    <option value="adjustment">Stock Correction</option>
                    <option value="damage">Damage / Write-off</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Quantity Change (+ in / - out) *
                  </label>
                  <input
                    type="number"
                    step="1"
                    required
                    value={delta}
                    onChange={(e) => setDelta(e.target.value)}
                    placeholder="e.g. -2 or 5"
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Reason / Note</label>
                <input
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  placeholder="Optional note for audit trail"
                  className="w-full p-2.5 rounded-lg border border-gray-300"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 bg-brand-charcoal hover:bg-black text-white font-bold uppercase tracking-wider rounded-lg disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Apply Adjustment'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
