'use client';

import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Card, PageHeader } from './admin-ui';
import { AdminCrudProps } from './admin-types';

type Tab = 'tags' | 'categories';

function ListEditor({
  title,
  description,
  label,
  placeholder,
  items,
  onChange,
  onSave,
  saving,
}: {
  title: string;
  description: string;
  label: string;
  placeholder: string;
  items: string[];
  onChange: (items: string[]) => void;
  onSave: () => void;
  saving: boolean;
}) {
  const [input, setInput] = useState('');

  const add = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (items.some((i) => i.toLowerCase() === trimmed.toLowerCase())) return;
    onChange([...items, trimmed]);
    setInput('');
  };

  return (
    <Card className="p-6 max-w-2xl space-y-6">
      <div>
        <h2 className="text-base font-serif font-bold text-brand-charcoal">{title}</h2>
        <p className="text-xs text-gray-500 mt-1">{description}</p>
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className="flex-1 text-xs p-3 rounded-xl border border-gray-300 focus:outline-none focus:border-brand-charcoal"
        />
        <button
          type="button"
          onClick={add}
          className="inline-flex items-center gap-1 px-4 py-3 bg-brand-charcoal hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-xl"
        >
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      </div>
      <div>
        <label className="block text-xs font-semibold text-gray-700 mb-2">
          {label} ({items.length})
        </label>
        <div className="flex flex-wrap gap-2">
          {items.map((item, idx) => (
            <div
              key={`${item}-${idx}`}
              className="inline-flex items-center gap-2 bg-gray-100 border border-gray-200 px-3 py-1.5 rounded-full text-xs font-semibold text-brand-charcoal"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                aria-label={`Remove ${item}`}
                className="text-red-500 hover:text-red-700 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          {items.length === 0 && <p className="text-xs text-gray-400 italic">None configured yet.</p>}
        </div>
      </div>
      <button
        type="button"
        disabled={saving}
        onClick={onSave}
        className="px-6 py-3 bg-brand-charcoal hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-xl disabled:opacity-50"
      >
        {saving ? 'Saving...' : `Save ${label}`}
      </button>
    </Card>
  );
}

export default function AdminCatalogSettingsView({
  tags,
  categories,
  adminToken,
  notify,
  onSessionExpired,
  onRefresh,
}: AdminCrudProps & { tags: string[]; categories: string[] }) {
  const [tab, setTab] = useState<Tab>('tags');
  const [draftTags, setDraftTags] = useState<string[]>(tags);
  const [draftCategories, setDraftCategories] = useState<string[]>(categories);
  const [saving, setSaving] = useState(false);

  useEffect(() => setDraftTags(tags), [tags]);
  useEffect(() => setDraftCategories(categories), [categories]);

  const save = async (kind: Tab) => {
    const items = kind === 'tags' ? draftTags : draftCategories;
    setSaving(true);
    try {
      const res = await fetch(`/api/${kind}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify(kind === 'tags' ? { tags: items } : { categories: items }),
      });
      if (res.status === 401) return onSessionExpired();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ type: 'error', text: data.error || 'Failed to save configuration.' });
        return;
      }
      notify({ type: 'success', text: `${kind === 'tags' ? 'Quick search tags' : 'Collection categories'} updated.` });
      await onRefresh();
    } catch {
      notify({ type: 'error', text: 'Network error saving configuration.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories & Tags"
        subtitle="Storefront taxonomy and quick-search filter configuration."
      />

      <div className="inline-flex bg-white border border-gray-200 rounded-xl p-1 gap-1">
        <button
          type="button"
          onClick={() => setTab('tags')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold ${
            tab === 'tags' ? 'bg-brand-charcoal text-white' : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          Quick Search Tags
        </button>
        <button
          type="button"
          onClick={() => setTab('categories')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold ${
            tab === 'categories' ? 'bg-brand-charcoal text-white' : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          Collection Categories
        </button>
      </div>

      {tab === 'tags' ? (
        <ListEditor
          title="Quick Search Tags"
          description="Filter tabs displayed in the storefront quick-search overlay."
          label="Current Tags"
          placeholder="New tag name (e.g. Honey)"
          items={draftTags}
          onChange={setDraftTags}
          onSave={() => save('tags')}
          saving={saving}
        />
      ) : (
        <ListEditor
          title="Collection Categories"
          description="Product collection categories used in catalog grouping."
          label="Current Categories"
          placeholder="New category name (e.g. Oils)"
          items={draftCategories}
          onChange={setDraftCategories}
          onSave={() => save('categories')}
          saving={saving}
        />
      )}
    </div>
  );
}
