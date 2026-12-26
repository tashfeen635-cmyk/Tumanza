'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useModalAccessibility } from '@/lib/useModalAccessibility';
import {
  Card,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  StatusBadge,
  TableHead,
  TableShell,
  downloadCsv,
  matchesSearch,
  money,
  todayIso,
} from './admin-ui';
import { AdminCrudProps } from './admin-types';

const PAGE_SIZE = 12;
const CATEGORIES = [
  'Packaging',
  'Marketing and Advertising',
  'Delivery Expenses',
  'Website and Hosting',
  'Salaries',
  'Office Expenses',
  'Operational Expenses',
  'Other Expenses',
];

interface FormState {
  title: string;
  category: string;
  amount: string;
  date: string;
  description: string;
  paymentStatus: 'Paid' | 'Pending';
  reference: string;
}

const emptyForm = (): FormState => ({
  title: '',
  category: CATEGORIES[0],
  amount: '',
  date: todayIso(),
  description: '',
  paymentStatus: 'Paid',
  reference: '',
});

export default function AdminExpensesView({
  expenses,
  expenseTotal,
  adminToken,
  notify,
  onSessionExpired,
  onRefresh,
}: AdminCrudProps & { expenses: any[]; expenseTotal: number }) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useModalAccessibility(modalOpen, () => setModalOpen(false), modalRef);

  useEffect(() => setPage(1), [query, categoryFilter]);

  const filtered = useMemo(
    () =>
      expenses.filter(
        (e) =>
          matchesSearch(`${e.title} ${e.category} ${e.reference} ${e.description} ${e.date}`, query) &&
          (!categoryFilter || e.category === categoryFilter)
      ),
    [expenses, query, categoryFilter]
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (e: any) => {
    setEditingId(e._id);
    setForm({
      title: e.title || '',
      category: e.category || CATEGORIES[0],
      amount: String(e.amount ?? ''),
      date: e.date || todayIso(),
      description: e.description || '',
      paymentStatus: e.paymentStatus === 'Pending' ? 'Pending' : 'Paid',
      reference: e.reference || '',
    });
    setModalOpen(true);
  };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch(editingId ? `/api/admin/expenses/${editingId}` : '/api/admin/expenses', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      if (res.status === 401) return onSessionExpired();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ type: 'error', text: data.error || 'Failed to save expense.' });
        return;
      }
      setModalOpen(false);
      notify({ type: 'success', text: editingId ? 'Expense updated.' : 'Expense recorded.' });
      await onRefresh();
    } catch {
      notify({ type: 'error', text: 'Network error saving expense.' });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/expenses/${deleteTarget._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) return onSessionExpired();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ type: 'error', text: data.error || 'Failed to delete expense.' });
        return;
      }
      setDeleteTarget(null);
      notify({ type: 'success', text: 'Expense deleted.' });
      await onRefresh();
    } catch {
      notify({ type: 'error', text: 'Network error deleting expense.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operating Expenses"
        subtitle="Business operating costs, tracked separately from product COGS for accurate net profit."
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'tumanza-expenses.csv',
                  ['Title', 'Category', 'Amount', 'Date', 'Payment Status', 'Reference', 'Description'],
                  expenses.map((e) => [
                    e.title, e.category, e.amount, e.date, e.paymentStatus, e.reference, e.description,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-brand-charcoal hover:bg-gray-50"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-charcoal hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow"
            >
              <Plus className="w-4 h-4" /> Add Expense
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="p-4">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Total Operating Expenses</p>
          <p className="text-xl font-bold text-brand-charcoal mt-1">{money(expenseTotal)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Expense Entries</p>
          <p className="text-xl font-bold text-brand-charcoal mt-1">{expenses.length}</p>
        </Card>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search title, reference, or description..."
          className="flex-1"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="text-xs p-2.5 rounded-xl border border-gray-300 bg-white sm:w-56"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState title="No expenses found" message="Record operating costs to calculate net profit." />
        ) : (
          <>
            <TableShell>
              <TableHead columns={['Date', 'Title', 'Category', 'Amount', 'Payment', 'Reference', 'Actions']} />
              <tbody className="divide-y divide-gray-100">
                {paged.map((e) => (
                  <tr key={e._id} className="hover:bg-gray-50">
                    <td className="p-3 text-gray-500 whitespace-nowrap">{e.date}</td>
                    <td className="p-3">
                      <span className="font-bold text-brand-charcoal block">{e.title}</span>
                      {e.description && <span className="text-[10px] text-gray-400 line-clamp-1">{e.description}</span>}
                    </td>
                    <td className="p-3 text-gray-600">{e.category}</td>
                    <td className="p-3 font-bold text-brand-charcoal whitespace-nowrap">{money(e.amount)}</td>
                    <td className="p-3"><StatusBadge status={e.paymentStatus || 'Paid'} /></td>
                    <td className="p-3 text-gray-500">{e.reference || '-'}</td>
                    <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(e)}
                        className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:text-brand-charcoal"
                        title="Edit expense"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(e)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50"
                        title="Delete expense"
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-label={editingId ? 'Edit expense' : 'Add expense'}
            className="relative bg-white rounded-2xl max-w-lg w-full p-6 z-10 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close"
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-serif font-bold text-brand-charcoal mb-4">
              {editingId ? 'Edit Expense' : 'Add Expense'}
            </h3>
            <form onSubmit={save} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-gray-300"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Amount (Rs.) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Payment Status</label>
                  <select
                    value={form.paymentStatus}
                    onChange={(e) => setForm({ ...form, paymentStatus: e.target.value as 'Paid' | 'Pending' })}
                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-white"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Reference</label>
                <input
                  value={form.reference}
                  onChange={(e) => setForm({ ...form, reference: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-gray-300"
                  placeholder="Invoice / receipt no."
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-gray-300"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 bg-brand-charcoal hover:bg-black text-white font-bold uppercase tracking-wider rounded-lg disabled:opacity-50"
              >
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Record Expense'}
              </button>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete expense?"
        message={`Delete "${deleteTarget?.title || ''}" (${money(deleteTarget?.amount)})? Net profit figures will recalculate.`}
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
