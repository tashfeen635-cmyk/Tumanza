'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bell, BellRing, CheckCircle, XCircle } from 'lucide-react';
import {
  ensureAdminPushSubscription,
  isIosDevice,
  isStandaloneApp,
  prepareAdminPush,
  requestPushPermissionAndSubscribe,
  showServiceWorkerNotification,
  type PushSubscriptionState,
} from '@/lib/pushClient';
import { Card, EmptyState, LoadingState, PageHeader, Pagination } from './admin-ui';
import { AdminCrudProps } from './admin-types';

interface Notice {
  id: string;
  type: 'order' | 'subscriber' | 'review';
  title: string;
  message: string;
  section: 'orders' | 'subscribers' | 'reviews';
  createdAt: string;
}

const PAGE_SIZE = 12;

function label(state: PushSubscriptionState | 'checking') {
  switch (state) {
    case 'subscribed': return 'Push notifications enabled on this device';
    case 'denied': return 'Notifications blocked by browser settings';
    case 'permission-required': return 'Push notifications off';
    case 'unsupported': return 'This browser does not support web push';
    case 'unconfigured': return 'Push not configured on the server';
    case 'error': return 'Could not enable push notifications';
    default: return 'Checking notification status...';
  }
}

export default function AdminNotificationsView({
  adminToken,
  notify,
}: AdminCrudProps) {
  const [items, setItems] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pushState, setPushState] = useState<PushSubscriptionState | 'checking'>('checking');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/notifications', {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setItems(Array.isArray(data.notifications) ? data.notifications : []);
      })
      .catch(() => !cancelled && notify({ type: 'error', text: 'Could not load notifications.' }))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [adminToken, notify]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await prepareAdminPush(adminToken);
      const state = await ensureAdminPushSubscription(adminToken);
      if (!cancelled) setPushState(state);
    })();
    return () => {
      cancelled = true;
    };
  }, [adminToken]);

  const enablePush = async () => {
    if (busy) return;
    if (pushState === 'subscribed') {
      await showServiceWorkerNotification({
        id: `test:${Date.now()}`,
        title: 'Tumanza admin notifications',
        message: 'This is a test alert. New orders, subscribers and reviews will look like this.',
        section: 'orders',
      });
      notify({ type: 'success', text: 'Test notification sent.' });
      return;
    }
    setBusy(true);
    const state = await requestPushPermissionAndSubscribe(adminToken);
    setPushState(state);
    setBusy(false);
    notify({
      type: state === 'subscribed' ? 'success' : 'error',
      text: state === 'subscribed' ? 'Push notifications enabled.' : label(state),
    });
  };

  const paged = useMemo(() => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [items, page]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Recent store activity alerts and browser push subscription settings."
      />

      <Card className="p-6 max-w-2xl space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-charcoal">
            {pushState === 'subscribed' ? (
              <CheckCircle className="w-4 h-4 text-brand-darkgreen" />
            ) : (
              <XCircle className="w-4 h-4 text-amber-500" />
            )}
            {label(pushState)}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={enablePush}
            className="px-4 py-2 rounded-xl bg-brand-charcoal text-white text-xs font-bold disabled:opacity-50"
          >
            {busy ? 'Working...' : pushState === 'subscribed' ? 'Send Test Alert' : 'Enable Push'}
          </button>
        </div>
        <p className="text-[11px] text-gray-500">
          Alerts are generated from new orders, newsletter subscribers, and product reviews. The notification bell in the top bar shows unread items in real time.
        </p>
        {pushState === 'denied' && (
          <p className="text-[11px] text-red-600">Allow notifications in your browser site settings, then try again.</p>
        )}
        {isIosDevice() && !isStandaloneApp() && pushState !== 'subscribed' && (
          <p className="text-[11px] text-gray-500">
            On iPhone, tap Share &rarr; Add to Home Screen, open Tumanza from your home screen, then enable push.
          </p>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
          <Bell className="w-4 h-4 text-brand-charcoal" />
          <h2 className="text-sm font-bold text-brand-charcoal">Recent Alerts</h2>
        </div>
        {loading ? (
          <LoadingState label="Loading notifications..." />
        ) : items.length === 0 ? (
          <EmptyState title="No notifications yet" />
        ) : (
          <>
            <div className="divide-y divide-gray-100">
              {paged.map((n) => (
                <div key={n.id} className="px-5 py-3 flex items-start gap-3 text-xs">
                  <BellRing className="w-3.5 h-3.5 text-accent mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-brand-charcoal">{n.title}</p>
                    <p className="text-gray-500 mt-0.5">{n.message}</p>
                  </div>
                  <span className="text-[10px] text-gray-400 whitespace-nowrap">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
            <Pagination page={page} pageSize={PAGE_SIZE} total={items.length} onPageChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
