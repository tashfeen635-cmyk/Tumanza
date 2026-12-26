'use client';

import React, { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Card, PageHeader } from './admin-ui';
import { AdminCrudProps } from './admin-types';

export default function AdminAccountSettingsView({
  adminToken,
  notify,
  onSessionExpired,
}: AdminCrudProps) {
  const [username, setUsername] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/admin/account', {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
    })
      .then((res) => (res.status === 401 ? (onSessionExpired(), null) : res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.username === 'string') setUsername(data.username);
      })
      .catch(() => {});
  }, [adminToken, onSessionExpired]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    if ((newPassword || confirmPassword) && newPassword.length < 6) {
      setMessage({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/account', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          currentPassword,
          newUsername: username,
          newPassword,
          confirmNewPassword: confirmPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) return onSessionExpired();
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Failed to update credentials.' });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify({ type: 'success', text: data.message || 'Credentials updated. Please sign in again.' });
      localStorage.removeItem('peaknuts_admin_token');
      onSessionExpired();
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const passwordField = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    shown: boolean,
    onToggle: () => void,
    autoComplete: string
  ) => (
    <div>
      <label className="block text-xs font-semibold text-gray-700 mb-1">{label}</label>
      <div className="relative">
        <input
          type={shown ? 'text' : 'password'}
          required={label.startsWith('Current')}
          minLength={label.startsWith('Current') ? undefined : 6}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full text-xs p-3 pr-10 rounded-xl border border-gray-300 focus:outline-none focus:border-brand-charcoal"
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={shown ? `Hide ${label}` : `Show ${label}`}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-brand-charcoal"
        >
          {shown ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account Settings"
        subtitle="Update the administrator username and password."
      />
      <Card className="p-6 max-w-xl space-y-4">
        <form onSubmit={save} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">New Username *</label>
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full text-xs p-3 rounded-xl border border-gray-300 focus:outline-none focus:border-brand-charcoal"
            />
          </div>
          {passwordField('Current Password *', currentPassword, setCurrentPassword, showCurrent, () => setShowCurrent((v) => !v), 'current-password')}
          {passwordField('New Password', newPassword, setNewPassword, showNew, () => setShowNew((v) => !v), 'new-password')}
          {passwordField('Confirm New Password', confirmPassword, setConfirmPassword, showConfirm, () => setShowConfirm((v) => !v), 'new-password')}
          <p className="text-[11px] text-gray-400">
            Leave both password fields blank to keep the current password. All active sessions are signed out after updating credentials.
          </p>
          {message && (
            <p className={`text-xs p-2.5 rounded-lg font-medium ${message.type === 'success' ? 'text-green-700 bg-green-50' : 'text-red-600 bg-red-50'}`}>
              {message.text}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 bg-accent hover:bg-brand-darkgreen text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Credentials'}
          </button>
        </form>
      </Card>
    </div>
  );
}
