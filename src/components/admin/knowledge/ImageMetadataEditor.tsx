'use client';

import React, { useState } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import type { AdminNotice } from '@/components/admin/admin-types';
import type { KnowledgeImage } from './knowledge-client';

interface Props {
  image: KnowledgeImage | null;
  onChange: (image: KnowledgeImage | null) => void;
  label: string;
  slug: string;
  adminToken: string;
  notify: (notice: AdminNotice) => void;
  onSessionExpired: () => void;
  hero?: boolean;
}

const inputClass =
  'w-full text-xs p-2 rounded-lg border border-gray-300 bg-white focus:outline-none focus:border-brand-charcoal';
const labelClass = 'block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1';

export default function ImageMetadataEditor({
  image,
  onChange,
  label,
  slug,
  adminToken,
  notify,
  onSessionExpired,
  hero = false,
}: Props) {
  const [uploading, setUploading] = useState(false);

  const patch = (field: keyof KnowledgeImage, value: string) => {
    onChange({ ...(image || { url: '', alt: '', caption: '', source: '', licence: '' }), [field]: value });
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('slug', slug || 'guide');
      if (hero) formData.append('hero', 'true');
      const response = await fetch('/api/admin/knowledge/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: formData,
      });
      if (response.status === 401) {
        onSessionExpired();
        notify({ type: 'error', text: 'Session expired. Please sign in again.' });
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        notify({ type: 'error', text: data.error || 'Upload failed.' });
        return;
      }
      onChange({
        ...(image || { alt: '', caption: '', source: '', licence: '' }),
        url: data.url,
        storageKey: data.storageKey,
        width: data.width,
        height: data.height,
        format: data.format,
      });
      notify({ type: 'success', text: `Uploaded ${data.width}×${data.height} WebP (with JPEG fallback). Add alt, source and licence.` });
    } catch {
      notify({ type: 'error', text: 'Network error during upload.' });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-brand-charcoal">{label}</p>
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 cursor-pointer px-2.5 py-1.5 rounded-lg bg-brand-charcoal text-white text-[10px] font-semibold hover:bg-black">
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
            <span>{uploading ? 'Uploading…' : 'Upload image'}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={handleUpload} disabled={uploading} />
          </label>
          {image && (
            <button
              type="button"
              onClick={() => onChange(null)}
              title="Remove image"
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {image?.url && (
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.url} alt={image.alt || 'Preview'} className="w-24 h-16 object-cover rounded-lg border border-gray-200" />
          <div className="text-[10px] text-gray-500 leading-relaxed">
            <p className="font-semibold text-gray-700 break-all">{image.url}</p>
            {image.width && image.height && <p>{image.width}×{image.height} px · {image.format || 'unknown format'}</p>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="sm:col-span-2">
          <label className={labelClass}>Image URL</label>
          <input className={inputClass} value={image?.url || ''} onChange={(e) => patch('url', e.target.value)} placeholder="/uploads/knowledge/... or verified https URL" />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>Alt text (required for accessibility)</label>
          <input className={inputClass} value={image?.alt || ''} onChange={(e) => patch('alt', e.target.value)} placeholder="Describe the real subject accurately" />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>Caption</label>
          <input className={inputClass} value={image?.caption || ''} onChange={(e) => patch('caption', e.target.value)} />
        </div>
        <div>
          <label className={labelClass}>Source / photographer</label>
          <input className={inputClass} value={image?.source || ''} onChange={(e) => patch('source', e.target.value)} placeholder="Leave empty if unknown" />
        </div>
        <div>
          <label className={labelClass}>Licence / rights</label>
          <input className={inputClass} value={image?.licence || ''} onChange={(e) => patch('licence', e.target.value)} placeholder="Leave empty if unknown" />
        </div>
      </div>
    </div>
  );
}
