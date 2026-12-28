'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Eye, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { AdminNotice } from '@/components/admin/admin-types';
import { Card, ConfirmDialog, EmptyState, LoadingState, PageHeader, SearchInput, StatusBadge, TableHead, TableShell } from '@/components/admin/admin-ui';
import { ARTICLE_STATUSES, emptyArticle, knowledgeFetch } from './knowledge-client';
import type { KnowledgeArticleDraft, KnowledgeCategory, KnowledgeContributor } from './knowledge-client';
import AdminArticleEditor from './AdminArticleEditor';

interface Props {
  adminToken: string;
  notify: (notice: AdminNotice) => void;
  onSessionExpired: () => void;
}

export default function AdminKnowledgeArticlesView({ adminToken, notify, onSessionExpired }: Props) {
  const api = { adminToken, notify, onSessionExpired };
  const [articles, setArticles] = useState<KnowledgeArticleDraft[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [categories, setCategories] = useState<KnowledgeCategory[]>([]);
  const [contributors, setContributors] = useState<KnowledgeContributor[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<KnowledgeArticleDraft | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeArticleDraft | null>(null);
  const [previewBusy, setPreviewBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ limit: '100' });
    if (statusFilter) params.set('status', statusFilter);
    if (categoryFilter) params.set('categoryId', categoryFilter);
    if (fromDate) params.set('from', fromDate);
    if (toDate) params.set('to', toDate);
    if (search.trim()) params.set('q', search.trim());
    const [articlesRes, categoriesRes, contributorsRes] = await Promise.all([
      knowledgeFetch<{ articles: KnowledgeArticleDraft[]; statusCounts?: Record<string, number> }>(
        api,
        `/articles?${params.toString()}`
      ),
      knowledgeFetch<{ categories: KnowledgeCategory[] }>(api, '/categories'),
      knowledgeFetch<{ contributors: KnowledgeContributor[] }>(api, '/contributors'),
    ]);
    if (articlesRes) {
      setArticles(articlesRes.articles || []);
      if (articlesRes.statusCounts) setStatusCounts(articlesRes.statusCounts);
    }
    if (categoriesRes) setCategories(categoriesRes.categories || []);
    if (contributorsRes) setContributors(contributorsRes.contributors || []);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken, statusFilter, categoryFilter, fromDate, toDate, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const missingAttribution = useMemo(
    () =>
      articles.filter(
        (a) => !a.heroImage?.url || !a.heroImage.alt || !a.heroImage.source || !a.heroImage.licence
      ),
    [articles]
  );

  const handleDelete = async () => {
    if (!deleteTarget?._id) return;
    const result = await knowledgeFetch<{ deleted: boolean }>(api, `/articles/${deleteTarget._id}`, { method: 'DELETE' });
    setDeleteTarget(null);
    if (result) {
      notify({ type: 'success', text: 'Article deleted.' });
      void load();
    }
  };

  const handleDuplicate = async (article: KnowledgeArticleDraft) => {
    const { _id: _ignored, status: _status, createdBy: _c, updatedBy: _u, createdAt: _ca, updatedAt: _ua, ...rest } = article as any;
    const result = await knowledgeFetch<{ article: KnowledgeArticleDraft }>(api, '/articles', {
      method: 'POST',
      body: JSON.stringify({ ...rest, title: `${article.title} (copy)`, slug: '', status: undefined }),
    });
    if (result?.article) {
      notify({ type: 'success', text: 'Duplicated as a new Draft.' });
      setEditing(result.article);
    }
  };

  const handlePreview = async (article: KnowledgeArticleDraft) => {
    if (!article._id) return;
    setPreviewBusy(article._id);
    const result = await knowledgeFetch<{ url: string }>(api, '/preview-token', {
      method: 'POST',
      body: JSON.stringify({ id: article._id }),
    });
    setPreviewBusy('');
    if (result?.url) {
      window.open(result.url, '_blank', 'noopener,noreferrer');
      notify({ type: 'success', text: 'Private preview opened (2-hour link).' });
    }
  };

  if (editing) {
    return (
      <AdminArticleEditor
        article={editing}
        categories={categories}
        contributors={contributors}
        adminToken={adminToken}
        notify={notify}
        onSessionExpired={onSessionExpired}
        onBack={() => {
          setEditing(null);
          void load();
        }}
        onSaved={(saved) => setEditing(saved)}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Knowledge Library Articles"
        subtitle="Evidence-reviewed guides · drafts stay private until an explicit human publishes them"
        actions={
          <>
            <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button type="button" onClick={() => setEditing(emptyArticle())} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-brand-charcoal text-white text-xs font-semibold hover:bg-black">
              <Plus className="w-3.5 h-3.5" /> New draft
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {ARTICLE_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === status ? '' : status))}
            className={`text-left rounded-xl border p-3 transition-colors ${
              statusFilter === status ? 'border-brand-charcoal bg-brand-charcoal text-white' : 'border-gray-200 bg-white hover:border-gray-300'
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">{status}</p>
            <p className="text-lg font-bold mt-0.5">{statusCounts[status] || 0}</p>
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2">
        {missingAttribution.length > 0 && (
          <>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              Missing image or attribution in this view ({missingAttribution.length})
            </p>
            <ul className="text-[11px] text-amber-900 list-disc pl-5">
              {missingAttribution.map((a) => (
                <li key={a._id}>
                  {a.title} — {!a.heroImage?.url ? 'hero image missing' : 'alt, source or licence incomplete'}
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="text-[11px] text-amber-900 border-t border-amber-200/70 pt-2">
          <span className="font-semibold">Known site image gap:</span>{' '}
          <code>/images/shilajit.png</code> is referenced in <code>src/lib/seo.ts</code> and{' '}
          <code>src/lib/signature.ts</code> but is absent from <code>public/images/</code> — owner asset decision required.
        </p>
      </div>

      <Card>
        <div className="p-3 sm:p-4 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search article titles..." className="flex-1" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="text-xs p-2.5 rounded-xl border border-gray-300 bg-white focus:outline-none focus:border-brand-charcoal"
          >
            <option value="">All categories</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
          <div className="flex items-center gap-1.5 text-xs text-gray-600">
            <label htmlFor="knowledge-from-date">Updated</label>
            <input
              id="knowledge-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="text-xs p-2 rounded-xl border border-gray-300 bg-white focus:outline-none focus:border-brand-charcoal"
            />
            <span aria-hidden="true">→</span>
            <label htmlFor="knowledge-to-date" className="sr-only">Updated to date</label>
            <input
              id="knowledge-to-date"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="Updated to date"
              className="text-xs p-2 rounded-xl border border-gray-300 bg-white focus:outline-none focus:border-brand-charcoal"
            />
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => { setFromDate(''); setToDate(''); }}
                className="text-[11px] font-semibold text-primary hover:underline px-1"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <LoadingState label="Loading knowledge articles..." />
        ) : articles.length === 0 ? (
          <EmptyState
            title="No articles in this view"
            message="Create a draft to begin, or adjust the filters above."
            action={
              <button type="button" onClick={() => setEditing(emptyArticle())} className="px-3 py-2 rounded-lg bg-brand-charcoal text-white text-xs font-semibold">
                New draft
              </button>
            }
          />
        ) : (
          <TableShell minWidth="780px">
            <TableHead columns={['Article', 'Category', 'Status', 'Updated', 'Actions']} />
            <tbody className="divide-y divide-gray-100">
              {articles.map((article) => (
                <tr key={article._id} className="hover:bg-gray-50/70">
                  <td className="p-3">
                    <p className="font-semibold text-brand-charcoal">{article.title}</p>
                    <p className="text-[10px] text-gray-400">/blog/{article.slug} · rev {article.revision || 1}</p>
                  </td>
                  <td className="p-3 text-gray-600">
                    {categories.find((c) => c._id === article.categoryId)?.name || '—'}
                  </td>
                  <td className="p-3"><StatusBadge status={article.status} /></td>
                  <td className="p-3 text-gray-500">
                    {article.updatedAt ? new Date(article.updatedAt).toLocaleDateString('en-PK') : '—'}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => setEditing(article)} title="Edit" className="p-1.5 rounded-lg text-gray-500 hover:text-brand-charcoal hover:bg-gray-100"><Pencil className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => void handlePreview(article)} disabled={previewBusy === article._id} title="Private preview" className="p-1.5 rounded-lg text-gray-500 hover:text-brand-charcoal hover:bg-gray-100"><Eye className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => void handleDuplicate(article)} title="Duplicate" className="p-1.5 rounded-lg text-gray-500 hover:text-brand-charcoal hover:bg-gray-100"><Copy className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => setDeleteTarget(article)} disabled={article.status === 'Published'} title={article.status === 'Published' ? 'Archive before deleting' : 'Delete'} className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30"><Trash2 className="w-3.5 h-3.5" /></button>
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
        title="Delete knowledge article?"
        message={`This permanently deletes the draft “${deleteTarget?.title || ''}”. Live articles must be archived first.`}
        destructive
        confirmLabel="Delete"
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
