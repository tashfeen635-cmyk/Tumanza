'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import { OrderRecord } from '@/lib/types';
import { useModalAccessibility } from '@/lib/useModalAccessibility';
import {
  Card,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  StatusBadge,
  TableHead,
  TableShell,
  matchesSearch,
  money,
} from './admin-ui';
import { AdminCrudProps } from './admin-types';

const PAGE_SIZE = 15;
const STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

export function orderTotal(order: OrderRecord): number {
  return (order.items || []).reduce(
    (sum, it) => sum + (Number(it.qty) || 0) * (Number(it.price) || 0),
    0
  );
}

export function OrderDetailsModal({
  order,
  onClose,
}: {
  order: OrderRecord | null;
  onClose: () => void;
}) {
  const modalRef = useRef<HTMLDivElement>(null);
  useModalAccessibility(Boolean(order), onClose, modalRef);
  if (!order) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Order ${order.orderId} details`}
        className="relative bg-white rounded-2xl max-w-lg w-full p-6 sm:p-8 z-10 max-h-[85vh] overflow-y-auto"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close order details"
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
        >
          ✕
        </button>
        <h3 className="text-xl font-serif font-bold text-brand-charcoal mb-1">
          Order #{order.orderId}
        </h3>
        <p className="text-xs text-gray-400 mb-4">{order.date}</p>
        <div className="bg-brand-offwhite p-4 rounded-xl text-xs space-y-1.5 text-gray-600 mb-6">
          <p><strong>Customer:</strong> {order.customer}</p>
          <p><strong>Email:</strong> {order.email}</p>
          <p><strong>Phone:</strong> {order.phone}</p>
          <p><strong>Destination:</strong> {order.address}, {order.city}</p>
          <p><strong>Status:</strong> <StatusBadge status={order.status} /></p>
          <p><strong>Payment:</strong> {order.paymentStatus || 'Pending'} ({order.paymentMethod || 'COD'})</p>
          {(Number((order as any).refundAmount) || 0) > 0 && (
            <p><strong>Refunded:</strong> {money((order as any).refundAmount)}</p>
          )}
        </div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">Purchased Items</h4>
        <div className="divide-y divide-gray-100 text-xs mb-4">
          {(order.items || []).map((it, idx) => (
            <div key={idx} className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <span className="font-bold text-brand-charcoal">{it.name}</span>
                <span className="text-gray-400 ml-2">Qty: {it.qty}</span>
              </div>
              <span className="font-bold whitespace-nowrap">{money(it.qty * it.price)}</span>
            </div>
          ))}
        </div>
        <div className="flex justify-between items-center text-sm font-bold border-t border-gray-100 pt-3 text-brand-charcoal">
          <span>Total Amount:</span>
          <span>{money(orderTotal(order))}</span>
        </div>
      </div>
    </div>
  );
}

export default function AdminOrdersView({
  orders,
  adminToken,
  notify,
  onSessionExpired,
  onRefresh,
  viewingOrder,
  setViewingOrder,
}: AdminCrudProps & {
  orders: OrderRecord[];
  viewingOrder: OrderRecord | null;
  setViewingOrder: (order: OrderRecord | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [refundTarget, setRefundTarget] = useState<OrderRecord | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundRestock, setRefundRestock] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => setPage(1), [query, statusFilter]);

  const filtered = useMemo(
    () =>
      orders.filter(
        (o) =>
          matchesSearch(
            `${o.orderId} ${o.customer} ${o.email} ${o.phone} ${o.city}`,
            query
          ) && (!statusFilter || o.status === statusFilter)
      ),
    [orders, query, statusFilter]
  );

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const changeStatus = async (order: OrderRecord, status: string) => {
    try {
      const res = await fetch(`/api/orders/${order._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ status }),
      });
      if (res.status === 401) return onSessionExpired();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ type: 'error', text: data.error || 'Failed to update status.' });
        return;
      }
      notify({ type: 'success', text: `Order ${order.orderId} marked ${status}.` });
      await onRefresh();
    } catch {
      notify({ type: 'error', text: 'Network error updating order status.' });
    }
  };

  const openRefund = (order: OrderRecord) => {
    const remaining = Math.max(
      0,
      orderTotal(order) - (Number((order as any).refundAmount) || 0)
    );
    setRefundTarget(order);
    setRefundAmount(remaining.toFixed(2));
    setRefundRestock(true);
  };

  const submitRefund = async () => {
    if (!refundTarget || busy) return;
    const amount = Number(refundAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      notify({ type: 'error', text: 'Enter a valid refund amount.' });
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${refundTarget._id}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ amount, restock: refundRestock, reason: 'Admin refund' }),
      });
      if (res.status === 401) return onSessionExpired();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ type: 'error', text: data.error || 'Failed to process refund.' });
        return;
      }
      setRefundTarget(null);
      notify({
        type: 'success',
        text: `Refund recorded. Remaining refundable: ${money(data.refundableRemaining)}.`,
      });
      await onRefresh();
    } catch {
      notify({ type: 'error', text: 'Network error processing refund.' });
    } finally {
      setBusy(false);
    }
  };

  const remainingRefundable = refundTarget
    ? Math.max(0, orderTotal(refundTarget) - (Number((refundTarget as any).refundAmount) || 0))
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        subtitle="Process deliveries, update statuses, and record full or partial refunds. Hard deletion is disabled to protect financial records."
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search order ID, customer, email, phone, or city..."
          className="flex-1"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs p-2.5 rounded-xl border border-gray-300 bg-white sm:w-48"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState title="No orders found" />
        ) : (
          <>
            <TableShell>
              <TableHead
                columns={['Order ID', 'Customer', 'Phone', 'City', 'Status / Payment', 'Date', 'Total', 'Actions']}
              />
              <tbody className="divide-y divide-gray-100">
                {paged.map((ord) => (
                  <tr key={ord._id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-3 font-bold text-brand-charcoal whitespace-nowrap">{ord.orderId}</td>
                    <td className="p-3">
                      <span className="font-semibold block">{ord.customer}</span>
                      <span className="text-[11px] text-gray-400">{ord.email}</span>
                    </td>
                    <td className="p-3 text-gray-600 whitespace-nowrap">{ord.phone}</td>
                    <td className="p-3 text-gray-600">{ord.city}</td>
                    <td className="p-3">
                      <select
                        value={ord.status}
                        onChange={(e) => changeStatus(ord, e.target.value)}
                        className="p-1.5 rounded-lg border border-gray-200 font-semibold text-[11px] bg-white focus:outline-none"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <div className="mt-1 text-[10px] text-gray-500">
                        {ord.paymentStatus || 'Pending'}
                        {(Number((ord as any).refundAmount) || 0) > 0
                          ? ` • Refunded ${money((ord as any).refundAmount)}`
                          : ''}
                      </div>
                    </td>
                    <td className="p-3 text-gray-400 whitespace-nowrap">{ord.date}</td>
                    <td className="p-3 text-right font-bold text-brand-charcoal whitespace-nowrap">
                      {money(orderTotal(ord))}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setViewingOrder(ord)}
                          className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-100 text-gray-600"
                          title="View order slip"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => openRefund(ord)}
                          disabled={remainingRefundable <= 0 && Number((ord as any).refundAmount) > 0}
                          className="px-2 py-1.5 rounded-lg border border-amber-200 text-amber-700 hover:bg-amber-50 text-[10px] font-semibold disabled:opacity-40"
                          title="Full or partial refund"
                        >
                          Refund
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={filtered.length}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <OrderDetailsModal order={viewingOrder} onClose={() => setViewingOrder(null)} />

      {refundTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setRefundTarget(null)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Refund order ${refundTarget.orderId}`}
            className="relative bg-white rounded-2xl max-w-md w-full p-6 z-10 shadow-2xl space-y-4"
          >
            <h3 className="text-lg font-serif font-bold text-brand-charcoal">
              Refund Order #{refundTarget.orderId}
            </h3>
            <p className="text-xs text-gray-500">
              Maximum refundable: <strong className="text-brand-charcoal">{money(remainingRefundable)}</strong>
            </p>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Refund amount (Rs.)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={remainingRefundable}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-gray-700">
              <input
                type="checkbox"
                checked={refundRestock}
                onChange={(e) => setRefundRestock(e.target.checked)}
              />
              Restock tracked inventory for refunded items
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={submitRefund}
                className="px-4 py-2 rounded-lg bg-brand-charcoal text-white text-xs font-bold disabled:opacity-50"
              >
                {busy ? 'Processing...' : 'Record Refund'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
