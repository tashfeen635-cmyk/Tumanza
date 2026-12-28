'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { AdminNotice } from '@/components/admin/admin-types';
import { Card, ConfirmDialog, EmptyState, LoadingState, PageHeader, TableHead, TableShell } from '@/components/admin/admin-ui';
import { knowledgeFetch } from './knowledge-client';
import type { KnowledgeContributor } from './knowledge-client';

interface Props {
  adminToken: string;
  notify: (notice: AdminNotice) => void;
  onSessionExpired: () => void;
}

const emptyContributor: KnowledgeContributor = {
  name: '',
  slug: '',
  biography: '',
  profileImage: '',
  credentials: [],
  role: 'Author',
  profileUrl: '',
  verified: false,
};

const inputClass = 'w-full text-xs p-2.5 rounded-lg border border-gray-300 bg-white focus:outline-none focus:border-brand-charcoal';
const labelClass = 'block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1';

export default function AdminContributorsView({ adminToken, notify, onSessionExpired }: Props) {
  const api = { adminToken, notify, onSessionExpired };
  const [contributors, setContributors] = useState<KnowledgeContributor[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<KnowledgeContributor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeContributor | null>(null);
  const [saving, setSaving] = useState(false);
  const [credentialsText, setCredentialsText] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const res = await knowledgeFetch<{ contributors: KnowledgeContributor[] }>(api, '/contributors');
    if (res) setContributors(res.contributors || []);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  useEffect(() => { void load(); }, [load]);

  const startEdit = (c: KnowledgeContributor) => {
    setEditing(c);
    setCredentialsText((c.credentials || []).join(', '));
  };

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    const payload = { ...editing, credentials: credentialsText.split(',').map((s) => s.trim()).filter(Boolean) };
    const isNew = !editing._id;
    const result = isNew
      ? await knowledgeFetch(api, '/contributors', { method: 'POST', body: JSON.stringify(payload) })
      : await knowledgeFetch(api, `/contributors/${editing._id}`, { method: 'PUT', body: JSON.stringify(payload) });
    setSaving(false);
    if (result) {
      notify({ type: 'success', text: isNew ? 'Contributor created.' : 'Contributor updated.' });
      setEditing(null);
      void load();
    }
  };

  const remove = async () => {
    if (!deleteTarget?._id) return;
    const result = await knowledgeFetch(api, `/contributors/${deleteTarget._id}`, { method: 'DELETE' });
    setDeleteTarget(null);
    if (result) {
      notify({ type: 'success', text: 'Contributor deleted.' });
      void load();
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Authors & Reviewers"
        subtitle="Only enter real identities and verified credentials — never invent them"
        actions={
          <button type="button" onClick={() => { setEditing({ ...emptyContributor }); setCredentialsText(''); }} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-brand-charcoal text-white text-xs font-semibold hover:bg-black">
            <Plus className="w-3.5 h-3.5" /> New contributor
          </button>
        }
      />

      {editing && (
        <Card className="p-4 sm:p-6 space-y-3">
          <h2 className="text-sm font-serif font-bold text-brand-charcoal">{editing._id ? 'Edit contributor' : 'New contributor'}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Full name</label>
              <input className={inputClass} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Role</label>
              <select className={inputClass} value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value as any })}>
                <option value="Author">Author</option><option value="Reviewer">Reviewer</option><option value="Editor">Editor</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Slug</label>
              <input className={inputClass} value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} placeholder="auto from name if blank" />
            </div>
            <div>
              <label className={labelClass}>Credentials (comma separated, verified only)</label>
              <input className={inputClass} value={credentialsText} onChange={(e) => setCredentialsText(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Biography</label>
              <textarea rows={3} className={inputClass} value={editing.biography} onChange={(e) => setEditing({ ...editing, biography: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Profile image URL</label>
              <input className={inputClass} value={editing.profileImage} onChange={(e) => setEditing({ ...editing, profileImage: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Profile URL (optional)</label>
              <input className={inputClass} value={editing.profileUrl} onChange={(e) => setEditing({ ...editing, profileUrl: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 text-xs text-gray-700">
                <input type="checkbox" checked={editing.verified} onChange={(e) => setEditing({ ...editing, verified: e.target.checked })} />
                Credentials independently verified (enables Person structured data)
              </label>
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={() => void save()} disabled={saving} className="px-3 py-2 rounded-lg bg-brand-charcoal text-white text-xs font-semibold hover:bg-black disabled:opacity-50">
              {saving ? 'Saving…' : 'Save contributor'}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-600 hover:bg-gray-50">Cancel</button>
          </div>
        </Card>
      )}

      <Card>
        {loading ? (
          <LoadingState label="Loading contributors..." />
        ) : contributors.length === 0 ? (
          <EmptyState title="No contributors yet" message="Add a real named author or reviewer when available." />
        ) : (
          <TableShell>
            <TableHead columns={['Name', 'Role', 'Credentials', 'Verified', 'Actions']} />
            <tbody className="divide-y divide-gray-100">
              {contributors.map((c) => (
                <tr key={c._id} className="hover:bg-gray-50/70">
                  <td className="p-3 font-semibold text-brand-charcoal">{c.name}</td>
                  <td className="p-3 text-gray-600">{c.role}</td>
                  <td className="p-3 text-gray-500 text-[11px]">{(c.credentials || []).join(', ') || '—'}</td>
                  <td className="p-3">{c.verified ? 'Yes' : 'No'}</td>
                  <td className="p-3">
                    <div className="flex gap-1">
                      <button type="button" onClick={() => startEdit(c)} className="p-1.5 rounded-lg text-gray-500 hover:text-brand-charcoal hover:bg-gray-100"><Pencil className="w-3.5 h-3.5" /></button>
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
        title="Delete contributor?"
        message={`Delete “${deleteTarget?.name || ''}”? Articles referencing this contributor will show Organization attribution instead.`}
        destructive
        confirmLabel="Delete"
        onConfirm={() => void remove()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
