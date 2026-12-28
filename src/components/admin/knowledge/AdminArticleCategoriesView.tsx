'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { AdminNotice } from '@/components/admin/admin-types';
import { Card, ConfirmDialog, EmptyState, LoadingState, PageHeader, TableHead, TableShell } from '@/components/admin/admin-ui';
import { knowledgeFetch } from './knowledge-client';
import type { KnowledgeCategory } from './knowledge-client';

interface Props {
  adminToken: string;
  notify: (notice: AdminNotice) => void;
  onSessionExpired: () => void;
}

const emptyCategory: KnowledgeCategory = {
  name: '',
  slug: '',
  description: '',
  image: null,
  seo: { metaTitle: '', metaDescription: '', canonical: '', ogImage: '' },
  displayOrder: 0,
  active: true,
};

const inputClass = 'w-full text-xs p-2.5 rounded-lg border border-gray-300 bg-white focus:outline-none focus:border-brand-charcoal';
const labelClass = 'block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1';

export default function AdminArticleCategoriesView({ adminToken, notify, onSessionExpired }: Props) {
  const api = { adminToken, notify, onSessionExpired };
  const [categories, setCategories] = useState<KnowledgeCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<KnowledgeCategory | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeCategory | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await knowledgeFetch<{ categories: KnowledgeCategory[] }>(api, '/categories');
    if (res) setCategories(res.categories || []);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    const isNew = !editing._id;
    const result = isNew
      ? await knowledgeFetch<{ category: KnowledgeCategory }>(api, '/categories', { method: 'POST', body: JSON.stringify(editing) })
      : await knowledgeFetch<{ category: KnowledgeCategory }>(api, `/categories/${editing._id}`, { method: 'PUT', body: JSON.stringify(editing) });
    setSaving(false);
    if (result?.category) {
      notify({ type: 'success', text: isNew ? 'Category created.' : 'Category updated.' });
      setEditing(null);
      void load();
    }
  };

  const remove = async () => {
    if (!deleteTarget?._id) return;
    const result = await knowledgeFetch(api, `/categories/${deleteTarget._id}`, { method: 'DELETE' });
    setDeleteTarget(null);
    if (result) {
      notify({ type: 'success', text: 'Category deleted.' });
      void load();
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Knowledge Categories"
        subtitle="Active categories appear in navigation, category pages and the sitemap"
        actions={
          <button type="button" onClick={() => setEditing({ ...emptyCategory })} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-brand-charcoal text-white text-xs font-semibold hover:bg-black">
            <Plus className="w-3.5 h-3.5" /> New category
          </button>
        }
      />

      {editing && (
        <Card className="p-4 sm:p-6 space-y-3">
          <h2 className="text-sm font-serif font-bold text-brand-charcoal">{editing._id ? 'Edit category' : 'New category'}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Name</label>
              <input className={inputClass} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Slug</label>
              <input className={inputClass} value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} placeholder="auto from name if blank" />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Description</label>
              <textarea rows={2} className={inputClass} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Display order</label>
              <input type="number" className={inputClass} value={editing.displayOrder} onChange={(e) => setEditing({ ...editing, displayOrder: Number(e.target.value) || 0 })} />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-xs text-gray-700 pb-2">
                <input type="checkbox" checked={editing.active} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} />
                Active (visible publicly)
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>SEO meta title</label>
              <input className={inputClass} value={editing.seo.metaTitle} onChange={(e) => setEditing({ ...editing, seo: { ...editing.seo, metaTitle: e.target.value } })} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>SEO meta description</label>
              <textarea rows={2} className={inputClass} value={editing.seo.metaDescription} onChange={(e) => setEditing({ ...editing, seo: { ...editing.seo, metaDescription: e.target.value } })} />
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={() => void save()} disabled={saving} className="px-3 py-2 rounded-lg bg-brand-charcoal text-white text-xs font-semibold hover:bg-black disabled:opacity-50">
              {saving ? 'Saving…' : 'Save category'}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-600 hover:bg-gray-50">
              Cancel
            </button>
          </div>
        </Card>
      )}

      <Card>
        {loading ? (
          <LoadingState label="Loading categories..." />
        ) : categories.length === 0 ? (
          <EmptyState title="No knowledge categories yet" message="Create one to organise published guides." />
        ) : (
          <TableShell>
            <TableHead columns={['Category', 'Slug', 'Order', 'Active', 'Actions']} />
            <tbody className="divide-y divide-gray-100">
              {categories.map((c) => (
                <tr key={c._id} className="hover:bg-gray-50/70">
                  <td className="p-3 font-semibold text-brand-charcoal">{c.name}</td>
                  <td className="p-3 text-gray-500">/blog/category/{c.slug}</td>
                  <td className="p-3 text-gray-500">{c.displayOrder}</td>
                  <td className="p-3">{c.active ? 'Yes' : 'No'}</td>
                  <td className="p-3">
                    <div className="flex gap-1">
                      <button type="button" onClick={() => setEditing(c)} className="p-1.5 rounded-lg text-gray-500 hover:text-brand-charcoal hover:bg-gray-100"><Pencil className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => setDeleteTarget(c)} className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete category?"
        message={`Delete “${deleteTarget?.name || ''}”? Existing articles in this category will become uncategorised.`}
        destructive
        confirmLabel="Delete"
        onConfirm={() => void remove()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
