'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { ProductItem } from '@/lib/types';
import {
  Card,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  TableHead,
  TableShell,
  downloadCsv,
  matchesSearch,
  money,
  todayIso,
} from './admin-ui';
import { AdminCrudProps } from './admin-types';

const PAGE_SIZE = 12;

interface PurchaseLine {
  productId: string;
  quantity: string;
  unitCost: string;
}

interface PurchaseForm {
  supplier: string;
  purchaseDate: string;
  notes: string;
  additionalExpenses: string;
  items: PurchaseLine[];
}

const emptyForm = (): PurchaseForm => ({
  supplier: '',
  purchaseDate: todayIso(),
  notes: '',
  additionalExpenses: '0',
  items: [{ productId: '', quantity: '1', unitCost: '' }],
});

export default function AdminPurchasesView({
  purchases,
  products,
  adminToken,
  notify,
  onSessionExpired,
  onRefresh,
}: AdminCrudProps & { purchases: any[]; products: ProductItem[] }) {
  const [form, setForm] = useState<PurchaseForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => setPage(1), [query]);

  const filtered = useMemo(
    () =>
      purchases.filter((p) =>
        matchesSearch(
          `${p.purchaseDate} ${p.supplier} ${p.notes || ''} ${(p.items || []).map((i: any) => i.productName).join(' ')}`,
          query
        )
      ),
    [purchases, query]
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalSpend = purchases.reduce((s, p) => s + (Number(p.totalAmount) || 0), 0);

  const updateLine = (idx: number, patch: Partial<PurchaseLine>) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (form.items.some((it) => !it.productId)) {
      notify({ type: 'error', text: 'Select a product for every purchase line.' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        additionalExpenses: Number(form.additionalExpenses || 0),
        items: form.items.map((it) => ({
          productId: it.productId,
          quantity: Number(it.quantity),
          unitCost: Number(it.unitCost),
        })),
      };
      const res = await fetch('/api/admin/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) return onSessionExpired();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ type: 'error', text: data.error || 'Failed to record purchase.' });
        return;
      }
      setForm(emptyForm());
      notify({ type: 'success', text: 'Purchase recorded; stock quantities and weighted-average costs updated.' });
      await onRefresh();
    } catch {
      notify({ type: 'error', text: 'Network error recording purchase.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchases / Stock-In"
        subtitle="Record supplier stock receipts. Additional expenses are allocated across items; weighted-average cost and stock levels update automatically."
        actions={
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'tumanza-purchases.csv',
                ['Date', 'Supplier', 'Items', 'Additional Expenses', 'Total Amount', 'Notes'],
                purchases.map((p) => [
                  p.purchaseDate,
                  p.supplier || '',
                  (p.items || []).map((i: any) => `${i.productName} x${i.quantity} @${i.unitCost}`).join('; '),
                  p.additionalExpenses || 0,
                  p.totalAmount || 0,
                  p.notes || '',
                ])
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-brand-charcoal hover:bg-gray-50"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="p-4">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Total Stock-In Spend</p>
          <p className="text-xl font-bold text-brand-charcoal mt-1">{money(totalSpend)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Purchase Records</p>
          <p className="text-xl font-bold text-brand-charcoal mt-1">{purchases.length}</p>
        </Card>
      </div>

      <Card className="p-5">
        <h3 className="text-sm font-bold text-brand-charcoal mb-4">Record Stock-In</h3>
        <form onSubmit={save} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              value={form.supplier}
              onChange={(e) => setForm({ ...form, supplier: e.target.value })}
              placeholder="Supplier name"
              className="p-2.5 rounded-lg border border-gray-300"
            />
            <input
              type="date"
              required
              value={form.purchaseDate}
              onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
              className="p-2.5 rounded-lg border border-gray-300"
            />
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.additionalExpenses}
              onChange={(e) => setForm({ ...form, additionalExpenses: e.target.value })}
              placeholder="Additional expenses (Rs.)"
              className="p-2.5 rounded-lg border border-gray-300"
            />
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Notes (optional)"
              className="p-2.5 rounded-lg border border-gray-300"
            />
          </div>

          <div className="space-y-2">
            {form.items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                <select
                  required
                  value={it.productId}
                  onChange={(e) => updateLine(idx, { productId: e.target.value })}
                  className="md:col-span-6 p-2.5 rounded-lg border border-gray-300 bg-white"
                >
                  <option value="">Select product</option>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}{p.sku ? ` (${p.sku})` : ''}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={it.quantity}
                  onChange={(e) => updateLine(idx, { quantity: e.target.value })}
                  placeholder="Qty"
                  className="md:col-span-2 p-2.5 rounded-lg border border-gray-300"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={it.unitCost}
                  onChange={(e) => updateLine(idx, { unitCost: e.target.value })}
                  placeholder="Unit cost (Rs.)"
                  className="md:col-span-3 p-2.5 rounded-lg border border-gray-300"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      items: prev.items.length > 1
                        ? prev.items.filter((_, i) => i !== idx)
                        : [emptyForm().items[0]],
                    }))
                  }
                  className="md:col-span-1 p-2 rounded-lg border border-red-200 text-red-600 flex items-center justify-center"
                  title="Remove line"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({ ...prev, items: [...prev.items, { productId: '', quantity: '1', unitCost: '' }] }))
              }
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Item
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-brand-charcoal text-white text-xs font-bold disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Purchase (Stock-In)'}
            </button>
          </div>
        </form>
      </Card>

      <SearchInput value={query} onChange={setQuery} placeholder="Search supplier, product, date, or notes..." />

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState title="No purchases recorded" />
        ) : (
          <>
            <TableShell>
              <TableHead columns={['Date', 'Supplier', 'Items', 'Additional Exp.', 'Total', 'Notes']} />
              <tbody className="divide-y divide-gray-100">
                {paged.map((p) => (
                  <tr key={p._id} className="hover:bg-gray-50 align-top">
                    <td className="p-3 text-gray-500 whitespace-nowrap">{p.purchaseDate}</td>
                    <td className="p-3 font-semibold text-brand-charcoal">{p.supplier || '-'}</td>
                    <td className="p-3 text-gray-600">
                      {(p.items || []).map((it: any, i: number) => (
                        <div key={i}>
                          {it.productName} <span className="text-gray-400">x{it.quantity} @ {money(it.unitCost)}</span>
                        </div>
                      ))}
                    </td>
                    <td className="p-3 text-gray-600 whitespace-nowrap">{money(p.additionalExpenses)}</td>
                    <td className="p-3 font-bold text-brand-charcoal whitespace-nowrap">{money(p.totalAmount)}</td>
                    <td className="p-3 text-gray-500">{p.notes || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
            <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
