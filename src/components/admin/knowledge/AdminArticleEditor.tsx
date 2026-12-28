'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ExternalLink,
  Eye,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import type { AdminNotice } from '@/components/admin/admin-types';
import { knowledgeFetch, karachiInputValue, karachiLocalToUtcIso, evidenceWarnings } from './knowledge-client';
import type {
  KnowledgeArticleDraft,
  KnowledgeBlock,
  KnowledgeCategory,
  KnowledgeContributor,
  KnowledgeImage,
  KnowledgeReference,
  KnowledgeSection,
} from './knowledge-client';
import ImageMetadataEditor from './ImageMetadataEditor';

interface Props {
  article: KnowledgeArticleDraft;
  categories: KnowledgeCategory[];
  contributors: KnowledgeContributor[];
  adminToken: string;
  notify: (notice: AdminNotice) => void;
  onSessionExpired: () => void;
  onBack: () => void;
  onSaved: (saved: KnowledgeArticleDraft) => void;
}

const inputClass =
  'w-full text-xs p-2.5 rounded-lg border border-gray-300 bg-white focus:outline-none focus:border-brand-charcoal';
const labelClass = 'block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1';
const btnSecondary =
  'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50';
const btnPrimary =
  'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-brand-charcoal text-white text-xs font-semibold hover:bg-black disabled:opacity-50';

type Tab = 'details' | 'content' | 'references' | 'media';

function TitleRow({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-2 mb-3">{children}</div>;
}

export default function AdminArticleEditor({
  article,
  categories,
  contributors,
  adminToken,
  notify,
  onSessionExpired,
  onBack,
  onSaved,
}: Props) {
  const [draft, setDraft] = useState<KnowledgeArticleDraft>(article);
  const [tab, setTab] = useState<Tab>('details');
  const [saving, setSaving] = useState(false);
  const [statusBusy, setStatusBusy] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [products, setProducts] = useState<any[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [tagsText, setTagsText] = useState((draft.tags || []).join(', '));
  const [keywordsText, setKeywordsText] = useState((draft.seo?.keywords || []).join(', '));

  const api = { adminToken, notify, onSessionExpired };
  const isNew = !draft._id;
  const warnings = useMemo(() => evidenceWarnings(draft), [draft]);
  const unverifiedRefs = draft.references.filter((r) => r.verificationStatus !== 'Verified').length;

  const patch = (updates: Partial<KnowledgeArticleDraft>) => setDraft((prev) => ({ ...prev, ...updates }));
  const patchSeo = (updates: Partial<KnowledgeArticleDraft['seo']>) =>
    setDraft((prev) => ({ ...prev, seo: { ...prev.seo, ...updates } }));

  const loadProducts = async () => {
    if (products.length) return products;
    try {
      const res = await fetch('/api/products', { headers: { Authorization: `Bearer ${adminToken}` }, cache: 'no-store' });
      if (!res.ok) return [];
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setProducts(list);
      return list;
    } catch {
      return [];
    }
  };

  const buildPayload = () => ({
    ...draft,
    tags: tagsText.split(',').map((s) => s.trim()).filter(Boolean),
    seo: { ...draft.seo, keywords: keywordsText.split(',').map((s) => s.trim()).filter(Boolean) },
    lastReviewedAt: draft.lastReviewedAt || null,
    // status is intentionally excluded — publication requires the status endpoint.
    status: undefined,
  });

  const handleSave = async (): Promise<KnowledgeArticleDraft | null> => {
    setSaving(true);
    const payload = buildPayload();
    const result = isNew
      ? await knowledgeFetch<{ article: KnowledgeArticleDraft }>(api, '/articles', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      : await knowledgeFetch<{ article: KnowledgeArticleDraft }>(api, `/articles/${draft._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
    setSaving(false);
    if (!result?.article) return null;
    setDraft(result.article);
    onSaved(result.article);
    notify({ type: 'success', text: isNew ? 'Draft created.' : 'Article saved and revision recorded.' });
    return result.article;
  };

  const handleStatus = async (status: string) => {
    if (!draft._id) {
      notify({ type: 'error', text: 'Save the draft before changing its publication status.' });
      return;
    }
    let scheduledAt: string | undefined;
    if (status === 'Scheduled') {
      const local = window.prompt('Schedule publication in Asia/Karachi (YYYY-MM-DDTHH:MM):', karachiInputValue());
      if (!local) return;
      scheduledAt = karachiLocalToUtcIso(local) || undefined;
      if (!scheduledAt) {
        notify({ type: 'error', text: 'Invalid schedule date/time.' });
        return;
      }
      if (Date.parse(scheduledAt) <= Date.now()) {
        notify({ type: 'error', text: 'Scheduled time must be in the future.' });
        return;
      }
    }
    setStatusBusy(status);
    const result = await knowledgeFetch<{ article: KnowledgeArticleDraft }>(api, `/articles/${draft._id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, scheduledAt }),
    });
    setStatusBusy('');
    if (result?.article) {
      setDraft(result.article);
      onSaved(result.article);
      notify({ type: 'success', text: `Status changed to ${status}.` });
    }
  };

  const handlePreview = async () => {
    const saved = isNew ? await handleSave() : draft;
    if (!saved?._id) return;
    const result = await knowledgeFetch<{ url: string }>(api, '/preview-token', {
      method: 'POST',
      body: JSON.stringify({ id: saved._id }),
    });
    if (result?.url) {
      setPreviewUrl(result.url);
      notify({ type: 'success', text: 'Private preview link created (valid for 2 hours).' });
    }
  };

  const duplicate = async () => {
    const payload = buildPayload();
    const result = await knowledgeFetch<{ article: KnowledgeArticleDraft }>(api, '/articles', {
      method: 'POST',
      body: JSON.stringify({ ...payload, title: `${draft.title} (copy)`, slug: '', status: undefined }),
    });
    if (result?.article) {
      onSaved(result.article);
      setDraft(result.article);
      notify({ type: 'success', text: 'Duplicated as a new Draft.' });
    }
  };

  const sectionUpdate = (index: number, updates: Partial<KnowledgeSection>) =>
    patch({ sections: draft.sections.map((s, i) => (i === index ? { ...s, ...updates } : s)) });

  const blockUpdate = (sectionIndex: number, blockIndex: number, updates: Partial<KnowledgeBlock>) => {
    const section = draft.sections[sectionIndex];
    sectionUpdate(sectionIndex, {
      content: section.content.map((b, i) => (i === blockIndex ? { ...b, ...updates } : b)),
    });
  };

  const addSection = () =>
    patch({
      sections: [
        ...draft.sections,
        {
          sectionId: `section-${draft.sections.length + 1}`,
          heading: '',
          slug: '',
          type: 'standard',
          content: [{ type: 'paragraph', text: '' }],
          images: [],
          tables: [],
          callouts: [],
          evidenceLevel: null,
          displayOrder: draft.sections.length,
        },
      ],
    });

  const moveSection = (index: number, delta: number) => {
    const next = [...draft.sections];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    patch({ sections: next.map((s, i) => ({ ...s, displayOrder: i })) });
  };

  const addBlock = (sectionIndex: number, type: KnowledgeBlock['type']) => {
    const section = draft.sections[sectionIndex];
    const block: KnowledgeBlock =
      type === 'bullets' || type === 'orderedList'
        ? { type, items: [''] }
        : type === 'table'
          ? { type, caption: '', headers: ['', ''], rows: [['', '']] }
          : type === 'callout'
            ? { type, tone: 'note', title: '', text: '' }
            : type === 'image'
              ? { type, image: { url: '', alt: '', caption: '', source: '', licence: '' } }
              : type === 'productLink'
                ? { type, productId: null, label: '' }
                : { type: 'paragraph', text: '' };
    sectionUpdate(sectionIndex, { content: [...section.content, block] });
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'details', label: 'Details & SEO' },
    { id: 'content', label: `Content (${draft.sections.length})` },
    { id: 'references', label: `References (${draft.references.length})` },
    { id: 'media', label: 'Media & Products' },
  ];

  const filteredProducts = useMemo(() => {
    const query = productSearch.trim().toLowerCase();
    return (products || []).filter(
      (p) => !query || String(p.name || '').toLowerCase().includes(query) || String(p.category || '').toLowerCase().includes(query)
    );
  }, [products, productSearch]);

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack} className={btnSecondary}>
            <ArrowLeft className="w-3.5 h-3.5" /> Articles
          </button>
          <div>
            <h1 className="text-xl font-serif font-bold text-brand-charcoal">
              {isNew ? 'New knowledge article' : draft.title || 'Untitled article'}
            </h1>
            <p className="text-[11px] text-gray-500">
              Status: <span className="font-semibold text-brand-charcoal">{draft.status}</span>
              {draft.revision ? ` · Revision ${draft.revision}` : ' · Not saved yet'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {previewUrl && (
            <a href={previewUrl} target="_blank" rel="noopener noreferrer" className={btnSecondary}>
              <ExternalLink className="w-3.5 h-3.5" /> Open private preview
            </a>
          )}
          <button type="button" onClick={handlePreview} className={btnSecondary}>
            <Eye className="w-3.5 h-3.5" /> Preview
          </button>
          <button type="button" onClick={handleSave} disabled={saving} className={btnPrimary}>
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving…' : isNew ? 'Save draft' : 'Save changes'}
          </button>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Before publishing</p>
          <ul className="mt-1.5 list-disc pl-5 text-[11px] text-amber-900 space-y-0.5">
            {warnings.map((w) => <li key={w}>{w}</li>)}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-1 border-b border-gray-200">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 -mb-px ${
              tab === t.id ? 'border-brand-charcoal text-brand-charcoal' : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'details' && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className={labelClass}>Title (browser / listing)</label>
              <input className={inputClass} value={draft.title} onChange={(e) => patch({ title: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>URL slug</label>
              <input className={inputClass} value={draft.slug} onChange={(e) => patch({ slug: e.target.value })} placeholder="auto-generated from title if blank" />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select className={inputClass} value={draft.categoryId} onChange={(e) => patch({ categoryId: e.target.value })}>
                <option value="">Uncategorised</option>
                {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>H1 heading</label>
              <input className={inputClass} value={draft.h1} onChange={(e) => patch({ h1: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Excerpt / lead</label>
              <textarea rows={3} className={inputClass} value={draft.excerpt} onChange={(e) => patch({ excerpt: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Author (named contributor)</label>
              <select className={inputClass} value={draft.authorId} onChange={(e) => patch({ authorId: e.target.value })}>
                <option value="">No named author (Organization attribution)</option>
                {contributors.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.role})</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Reviewer (named contributor)</label>
              <select className={inputClass} value={draft.reviewerId} onChange={(e) => patch({ reviewerId: e.target.value })}>
                <option value="">No named reviewer</option>
                {contributors.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.role})</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Evidence last reviewed (date)</label>
              <input type="date" className={inputClass} value={draft.lastReviewedAt ? String(draft.lastReviewedAt).slice(0, 10) : ''} onChange={(e) => patch({ lastReviewedAt: e.target.value || null })} />
            </div>
            <div>
              <label className={labelClass}>Tags (comma separated)</label>
              <input className={inputClass} value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
            </div>
          </div>

          <div className="border-t border-gray-100 pt-4">
            <h2 className="text-sm font-serif font-bold text-brand-charcoal mb-3">SEO metadata</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className={labelClass}>Meta title</label>
                <input className={inputClass} value={draft.seo?.metaTitle || ''} onChange={(e) => patchSeo({ metaTitle: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Meta description</label>
                <textarea rows={2} className={inputClass} value={draft.seo?.metaDescription || ''} onChange={(e) => patchSeo({ metaDescription: e.target.value })} />
              </div>
              <div>
                <label className={labelClass}>Canonical path</label>
                <input className={inputClass} value={draft.seo?.canonical || ''} onChange={(e) => patchSeo({ canonical: e.target.value })} placeholder="/blog/your-slug" />
              </div>
              <div>
                <label className={labelClass}>Robots</label>
                <select className={inputClass} value={draft.seo?.robots || 'index, follow'} onChange={(e) => patchSeo({ robots: e.target.value as any })}>
                  <option value="index, follow">index, follow</option>
                  <option value="noindex, follow">noindex, follow</option>
                  <option value="noindex, nofollow">noindex, nofollow</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>OG image URL</label>
                <input className={inputClass} value={draft.seo?.ogImage || ''} onChange={(e) => patchSeo({ ogImage: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Keywords (comma separated)</label>
                <input className={inputClass} value={keywordsText} onChange={(e) => setKeywordsText(e.target.value)} />
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'content' && (
        <div className="space-y-4">
          {draft.sections.map((section, sIndex) => (
            <div key={sIndex} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5 space-y-3">
              <TitleRow>
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-charcoal">Section {sIndex + 1}</p>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => moveSection(sIndex, -1)} disabled={sIndex === 0} className={btnSecondary} aria-label="Move section up"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => moveSection(sIndex, 1)} disabled={sIndex === draft.sections.length - 1} className={btnSecondary} aria-label="Move section down"><ArrowDown className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => patch({ sections: draft.sections.filter((_, i) => i !== sIndex) })} className={btnSecondary} aria-label="Remove section"><Trash2 className="w-3.5 h-3.5 text-red-500" /></button>
                </div>
              </TitleRow>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <label className={labelClass}>Heading</label>
                  <input className={inputClass} value={section.heading} onChange={(e) => sectionUpdate(sIndex, { heading: e.target.value })} />
                </div>
                <div>
                  <label className={labelClass}>Anchor ID</label>
                  <input className={inputClass} value={section.sectionId} onChange={(e) => sectionUpdate(sIndex, { sectionId: e.target.value })} />
                </div>
                <div>
                  <label className={labelClass}>Section type</label>
                  <select className={inputClass} value={section.type} onChange={(e) => sectionUpdate(sIndex, { type: e.target.value as any })}>
                    {['standard', 'quick-answer', 'how-to', 'comparison', 'safety', 'faq', 'references', 'related-products'].map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Evidence level</label>
                  <select className={inputClass} value={section.evidenceLevel || ''} onChange={(e) => sectionUpdate(sIndex, { evidenceLevel: (e.target.value || null) as any })}>
                    <option value="">None / general</option>
                    {['Traditional use', 'Laboratory research', 'Animal research', 'Human clinical research'].map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Content blocks</p>
                {section.content.map((block, bIndex) => (
                  <div key={bIndex} className="rounded-xl border border-gray-200 bg-gray-50/60 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-600">{block.type}</span>
                      <button
                        type="button"
                        onClick={() => sectionUpdate(sIndex, { content: section.content.filter((_, i) => i !== bIndex) })}
                        className="text-gray-400 hover:text-red-600"
                        aria-label="Remove block"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {(block.type === 'paragraph' || block.type === 'callout') && (
                      <>
                        {block.type === 'callout' && (
                          <div className="grid grid-cols-2 gap-2">
                            <select className={inputClass} value={block.tone || 'note'} onChange={(e) => blockUpdate(sIndex, bIndex, { tone: e.target.value as any })}>
                              <option value="note">Note</option><option value="warning">Warning</option><option value="evidence">Evidence</option>
                            </select>
                            <input className={inputClass} value={block.title || ''} onChange={(e) => blockUpdate(sIndex, bIndex, { title: e.target.value })} placeholder="Callout title" />
                          </div>
                        )}
                        <textarea rows={3} className={inputClass} value={block.text || ''} onChange={(e) => blockUpdate(sIndex, bIndex, { text: e.target.value })} placeholder="Plain text only — no HTML" />
                      </>
                    )}
                    {(block.type === 'bullets' || block.type === 'orderedList') && (
                      <textarea
                        rows={4}
                        className={inputClass}
                        value={(block.items || []).join('\n')}
                        onChange={(e) => blockUpdate(sIndex, bIndex, { items: e.target.value.split('\n') })}
                        placeholder="One item per line"
                      />
                    )}
                    {block.type === 'table' && (
                      <div className="space-y-2">
                        <input className={inputClass} value={block.caption || ''} onChange={(e) => blockUpdate(sIndex, bIndex, { caption: e.target.value })} placeholder="Table caption" />
                        <input className={inputClass} value={(block.headers || []).join(', ')} onChange={(e) => blockUpdate(sIndex, bIndex, { headers: e.target.value.split(',').map((s) => s.trim()) })} placeholder="Column headers (comma separated)" />
                        <textarea
                          rows={3}
                          className={inputClass}
                          value={(block.rows || []).map((row) => row.join(' | ')).join('\n')}
                          onChange={(e) => blockUpdate(sIndex, bIndex, { rows: e.target.value.split('\n').filter(Boolean).map((line) => line.split('|').map((s) => s.trim())) })}
                          placeholder="One row per line, cells separated by |"
                        />
                      </div>
                    )}
                    {block.type === 'image' && (
                      <ImageMetadataEditor
                        image={block.image || null}
                        onChange={(image: KnowledgeImage | null) => blockUpdate(sIndex, bIndex, { image })}
                        label="Inline image"
                        slug={draft.slug || draft.title}
                        adminToken={adminToken}
                        notify={notify}
                        onSessionExpired={onSessionExpired}
                      />
                    )}
                    {block.type === 'productLink' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button type="button" onClick={() => void loadProducts()} className={btnSecondary}>
                          Load live products
                        </button>
                        <select className={inputClass} value={block.productId || ''} onChange={(e) => blockUpdate(sIndex, bIndex, { productId: e.target.value || null })}>
                          <option value="">Select live product…</option>
                          {products.map((p) => <option key={String(p._id)} value={String(p._id)}>{p.name}</option>)}
                        </select>
                        <input className={inputClass} value={block.label || ''} onChange={(e) => blockUpdate(sIndex, bIndex, { label: e.target.value })} placeholder="Optional link label" />
                      </div>
                    )}
                  </div>
                ))}
                <div className="flex flex-wrap gap-1.5">
                  {(['paragraph', 'bullets', 'orderedList', 'table', 'callout', 'image', 'productLink'] as const).map((type) => (
                    <button key={type} type="button" onClick={() => addBlock(sIndex, type)} className={btnSecondary}>
                      <Plus className="w-3 h-3" /> {type}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
          <button type="button" onClick={addSection} className={btnPrimary}>
            <Plus className="w-3.5 h-3.5" /> Add section
          </button>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5 space-y-3">
            <TitleRow>
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-charcoal">Frequently asked questions</p>
              <button type="button" onClick={() => patch({ faqs: [...draft.faqs, { question: '', answer: '', displayOrder: draft.faqs.length }] })} className={btnSecondary}>
                <Plus className="w-3.5 h-3.5" /> Add FAQ
              </button>
            </TitleRow>
            {draft.faqs.map((faq, index) => (
              <div key={index} className="rounded-xl border border-gray-200 p-3 space-y-2">
                <div className="flex justify-between gap-2">
                  <input className={inputClass} value={faq.question} onChange={(e) => patch({ faqs: draft.faqs.map((f, i) => i === index ? { ...f, question: e.target.value } : f) })} placeholder="Question" />
                  <button type="button" onClick={() => patch({ faqs: draft.faqs.filter((_, i) => i !== index) })} className="text-gray-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
                <textarea rows={2} className={inputClass} value={faq.answer} onChange={(e) => patch({ faqs: draft.faqs.map((f, i) => i === index ? { ...f, answer: e.target.value } : f) })} placeholder="Answer (plain text)" />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'references' && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-serif font-bold text-brand-charcoal">Scientific references &amp; evidence</h2>
              <p className="text-[11px] text-gray-500">Do not mark a reference Verified until the citation and its claimed support have been checked.</p>
            </div>
            <button type="button" onClick={() => patch({ references: [...draft.references, { title: '', authors: [], publication: '', publicationDate: '', doi: '', url: '', sourceType: 'other', evidenceClassification: 'General education', claimsSupported: [], verificationStatus: '[NEEDS REVIEW]', verifiedAt: null, verifiedBy: '', note: '' }] })} className={btnPrimary}>
              <Plus className="w-3.5 h-3.5" /> Add reference
            </button>
          </div>
          {unverifiedRefs > 0 && (
            <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {unverifiedRefs} reference{unverifiedRefs === 1 ? '' : 's'} not verified. Unverified citations are never emitted in structured data.
            </p>
          )}
          {draft.references.map((ref: KnowledgeReference, index: number) => {
            const updateRef = (updates: Partial<KnowledgeReference>) =>
              patch({ references: draft.references.map((r, i) => i === index ? { ...r, ...updates } : r) });
            return (
              <div key={index} className="rounded-xl border border-gray-200 bg-gray-50/60 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-600">Reference {index + 1}</span>
                  <button type="button" onClick={() => patch({ references: draft.references.filter((_, i) => i !== index) })} className="text-gray-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Title</label>
                    <input className={inputClass} value={ref.title} onChange={(e) => updateRef({ title: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>URL (http/https)</label>
                    <input className={inputClass} value={ref.url} onChange={(e) => updateRef({ url: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelClass}>Publication</label>
                    <input className={inputClass} value={ref.publication} onChange={(e) => updateRef({ publication: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelClass}>Publication date</label>
                    <input className={inputClass} value={ref.publicationDate} onChange={(e) => updateRef({ publicationDate: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelClass}>Authors (comma separated)</label>
                    <input className={inputClass} value={ref.authors.join(', ')} onChange={(e) => updateRef({ authors: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} />
                  </div>
                  <div>
                    <label className={labelClass}>DOI</label>
                    <input className={inputClass} value={ref.doi} onChange={(e) => updateRef({ doi: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelClass}>Source type</label>
                    <select className={inputClass} value={ref.sourceType} onChange={(e) => updateRef({ sourceType: e.target.value as any })}>
                      {['pubmed', 'pmc', 'crossref', 'government', 'who', 'journal', 'regulator', 'other'].map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Evidence classification</label>
                    <select className={inputClass} value={ref.evidenceClassification} onChange={(e) => updateRef({ evidenceClassification: e.target.value as any })}>
                      {['Traditional use', 'Laboratory research', 'Animal research', 'Human clinical research', 'Regulatory guidance', 'Composition / analysis', 'General education'].map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Verification status</label>
                    <select className={inputClass} value={ref.verificationStatus} onChange={(e) => updateRef({ verificationStatus: e.target.value as any })}>
                      <option value="[NEEDS REVIEW]">[NEEDS REVIEW]</option>
                      <option value="Unverified">Unverified</option>
                      <option value="Verified">Verified</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Verified by</label>
                    <input className={inputClass} value={ref.verifiedBy} onChange={(e) => updateRef({ verifiedBy: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Specific claims supported (comma separated)</label>
                    <input className={inputClass} value={ref.claimsSupported.join(', ')} onChange={(e) => updateRef({ claimsSupported: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} placeholder="Leave empty until verified" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Editorial note</label>
                    <input className={inputClass} value={ref.note} onChange={(e) => updateRef({ note: e.target.value })} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'media' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
            <ImageMetadataEditor
              image={draft.heroImage}
              onChange={(image) => patch({ heroImage: image })}
              label="Hero image"
              slug={draft.slug || draft.title}
              adminToken={adminToken}
              notify={notify}
              onSessionExpired={onSessionExpired}
              hero
            />
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-serif font-bold text-brand-charcoal">Related live products</h2>
                <p className="text-[11px] text-gray-500">Only products present in the live catalogue can be linked.</p>
              </div>
              <button type="button" onClick={() => void loadProducts()} className={btnSecondary}>Load live products</button>
            </div>
            <input className={inputClass} value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Search live products by name or category" />
            <div className="max-h-56 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-lg">
              {filteredProducts.map((p) => {
                const selected = draft.relatedProducts.some((r) => r.productId === String(p._id));
                return (
                  <label key={String(p._id)} className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-gray-50">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={(e) => patch({
                          relatedProducts: e.target.checked
                            ? [...draft.relatedProducts, { productId: String(p._id), label: '' }]
                            : draft.relatedProducts.filter((r) => r.productId !== String(p._id)),
                        })}
                      />
                      <span>{p.name}</span>
                      {p.category && <span className="text-[10px] text-gray-400">({p.category})</span>}
                    </span>
                  </label>
                );
              })}
              {products.length === 0 && <p className="p-3 text-[11px] text-gray-500">Click “Load live products” to fetch the current catalogue.</p>}
            </div>
          </div>
        </div>
      )}

      {!isNew && (
        <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-6 space-y-3">
          <h2 className="text-sm font-serif font-bold text-brand-charcoal">Publication workflow</h2>
          <p className="text-[11px] text-gray-500">
            Draft → In Review → Scheduled → Published → Archived. Every status change is recorded as an immutable revision.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {(['In Review', 'Scheduled', 'Published', 'Draft', 'Archived'] as const).map((status) => (
              <button
                key={status}
                type="button"
                disabled={statusBusy === status || status === draft.status}
                onClick={() => void handleStatus(status)}
                className={status === 'Published' ? btnPrimary : btnSecondary}
              >
                {statusBusy === status ? 'Working…' : status === 'Published' ? 'Publish now' : status}
              </button>
            ))}
            <button type="button" onClick={() => void duplicate()} className={btnSecondary}>
              Duplicate as draft
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
