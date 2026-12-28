'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Loader2, Search, X } from 'lucide-react';

export function money(value: unknown): string {
  const n = Number(value);
  return `Rs.${(Number.isFinite(n) ? n : 0).toFixed(2)}`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-serif font-bold text-brand-charcoal">{title}</h1>
        {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white rounded-2xl shadow-sm border border-gray-100 ${className}`}>
      {children}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'positive' | 'warning' | 'muted';
}) {
  const toneClass =
    tone === 'positive'
      ? 'text-brand-darkgreen'
      : tone === 'warning'
        ? 'text-amber-700'
        : tone === 'muted'
          ? 'text-gray-500'
          : 'text-brand-charcoal';
  return (
    <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between min-h-[96px]">
      <span className="text-[10px] sm:text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
        {label}
      </span>
      <div className="mt-2">
        <h3 className={`text-lg sm:text-xl font-bold ${toneClass} break-words`}>{value}</h3>
        {hint && <p className="text-[10px] text-gray-400 mt-0.5">{hint}</p>}
      </div>
    </div>
  );
}

export function MetricGroup({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wider text-brand-charcoal">
          {title}
        </h2>
        {description && <p className="text-[11px] text-gray-400 mt-0.5">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="px-4 py-10 text-center">
      <p className="text-xs font-semibold text-gray-600">{title}</p>
      {message && <p className="text-[11px] text-gray-400 mt-1">{message}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Loading data...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-xs text-gray-500">
      <Loader2 className="w-4 h-4 animate-spin" />
      <span>{label}</span>
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full text-xs p-2.5 pl-9 pr-8 rounded-xl border border-gray-300 bg-white focus:outline-none focus:border-brand-charcoal"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-brand-charcoal"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), pages);
  if (total === 0) return null;
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(total, safePage * pageSize);
  return (
    <div className="px-4 py-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-gray-500">
      <span>
        Showing <strong className="text-brand-charcoal">{start}-{end}</strong> of{' '}
        <strong className="text-brand-charcoal">{total}</strong>
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
          aria-label="Previous page"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <span className="font-semibold text-brand-charcoal">
          {safePage} / {pages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= pages}
          className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
          aria-label="Next page"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status?: string }) {
  const s = String(status || 'Pending');
  const map: Record<string, string> = {
    Delivered: 'bg-green-100 text-green-800',
    Paid: 'bg-green-100 text-green-800',
    'In Stock': 'bg-green-100 text-green-800',
    Shipped: 'bg-blue-100 text-blue-800',
    Processing: 'bg-purple-100 text-purple-800',
    Cancelled: 'bg-red-100 text-red-700',
    'Out of Stock': 'bg-red-100 text-red-700',
    Refunded: 'bg-red-100 text-red-700',
    'Low Stock': 'bg-amber-100 text-amber-800',
    Pending: 'bg-amber-100 text-amber-800',
    'Partially Refunded': 'bg-amber-100 text-amber-800',
    Failed: 'bg-red-100 text-red-700',
    Draft: 'bg-gray-100 text-gray-700',
    'In Review': 'bg-purple-100 text-purple-800',
    Scheduled: 'bg-blue-100 text-blue-800',
    Published: 'bg-green-100 text-green-800',
    Archived: 'bg-gray-200 text-gray-600',
  };
  return (
    <span
      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
        map[s] || 'bg-gray-100 text-gray-700'
      }`}
    >
      {s}
    </span>
  );
}

export function TableShell({
  children,
  minWidth,
}: {
  children: React.ReactNode;
  minWidth?: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs" style={minWidth ? { minWidth } : undefined}>
        {children}
      </table>
    </div>
  );
}

export function TableHead({ columns }: { columns: string[] }) {
  return (
    <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-100">
      <tr>
        {columns.map((c) => (
          <th key={c} className="p-3">
            {c}
          </th>
        ))}
      </tr>
    </thead>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onCancel} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl z-10"
      >
        <h3 className="text-base font-serif font-bold text-brand-charcoal">{title}</h3>
        <p className="text-xs text-gray-600 mt-2 leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2 mt-6">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-lg text-xs font-bold text-white ${
              destructive ? 'bg-red-600 hover:bg-red-700' : 'bg-brand-charcoal hover:bg-black'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastBanner({
  toast,
  onClose,
}: {
  toast: { type: 'success' | 'error'; text: string } | null;
  onClose: () => void;
}) {
  if (!toast) return null;
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-2rem)] max-w-md">
      <div
        className={`flex items-center justify-between gap-3 rounded-xl shadow-2xl px-4 py-3 text-xs font-medium border ${
          toast.type === 'success'
            ? 'bg-green-50 border-green-200 text-green-800'
            : 'bg-red-50 border-red-200 text-red-700'
        }`}
      >
        <span>{toast.text}</span>
        <button type="button" onClick={onClose} aria-label="Dismiss message">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function DateRangeBar({
  from,
  to,
  onFromChange,
  onToChange,
  onClear,
}: {
  from: string;
  to: string;
  onFromChange: (v: string) => void;
  onToChange: (v: string) => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div>
        <label className="block text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
          From
        </label>
        <input
          type="date"
          value={from}
          onChange={(e) => onFromChange(e.target.value)}
          className="text-xs p-2 rounded-xl border border-gray-300 bg-white"
        />
      </div>
      <div>
        <label className="block text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
          To
        </label>
        <input
          type="date"
          value={to}
          onChange={(e) => onToChange(e.target.value)}
          className="text-xs p-2 rounded-xl border border-gray-300 bg-white"
        />
      </div>
      {(from || to) && (
        <button
          type="button"
          onClick={onClear}
          className="text-xs font-semibold text-gray-500 hover:text-brand-charcoal px-3 py-2"
        >
          Clear range
        </button>
      )}
    </div>
  );
}

export function matchesSearch(haystack: unknown, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return String(haystack ?? '')
    .toLowerCase()
    .includes(q);
}

export function downloadCsv(
  filename: string,
  columns: string[],
  rows: Array<Array<string | number | null | undefined>>
) {
  const escape = (value: unknown) => {
    const s = String(value ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const lines = [columns.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
