'use client';

import React from 'react';
import { ArrowRight, Package, TrendingUp } from 'lucide-react';
import { OrderRecord, ProductItem } from '@/lib/types';
import {
  Card,
  EmptyState,
  LoadingState,
  MetricCard,
  MetricGroup,
  PageHeader,
  StatusBadge,
  TableHead,
  TableShell,
  money,
} from './admin-ui';
import type { AdminSection } from './AdminSidebar';

interface DashboardProps {
  financeOverview: any;
  analyticsData: any;
  orders: OrderRecord[];
  products: ProductItem[];
  expenses: any[];
  purchases: any[];
  signatureProduct: { mainHeading?: string; stockQuantity?: number | null; lowStockThreshold?: number } | null;
  loading: boolean;
  onNavigate: (section: AdminSection) => void;
  onViewOrder: (order: OrderRecord) => void;
}

function orderTotal(order: OrderRecord): number {
  return (order.items || []).reduce(
    (sum, it) => sum + (Number(it.qty) || 0) * (Number(it.price) || 0),
    0
  );
}

export default function AdminDashboardView({
  financeOverview,
  analyticsData,
  orders,
  products,
  expenses,
  purchases,
  signatureProduct,
  loading,
  onNavigate,
  onViewOrder,
}: DashboardProps) {
  const totals = financeOverview?.totals || {};
  const monthly: { month: string; revenue: number }[] = analyticsData?.monthlySales || [];
  const bestSellers: { name: string; qty: number; revenue: number }[] =
    analyticsData?.topProducts || [];

  const inventoryAlerts = [
    ...products.map((p) => ({
      name: p.name,
      qty: typeof p.stockQuantity === 'number' ? p.stockQuantity : null,
      threshold: Number(p.lowStockThreshold || 0),
      status: p.stock,
    })),
    ...(signatureProduct
      ? [
          {
            name: signatureProduct.mainHeading || 'Signature Product',
            qty:
              typeof signatureProduct.stockQuantity === 'number'
                ? signatureProduct.stockQuantity
                : null,
            threshold: Number(signatureProduct.lowStockThreshold || 0),
            status: null,
          },
        ]
      : []),
  ].filter((item) => item.qty !== null && item.qty <= Math.max(item.threshold, 0));

  const activities = [
    ...orders.slice(0, 4).map((o) => ({
      key: `order:${o._id}`,
      when: `${o.date} ${o.orderId}`,
      label: `Order ${o.orderId} — ${o.customer}`,
      detail: `${o.status} • ${money(orderTotal(o))}`,
      section: 'orders' as AdminSection,
    })),
    ...expenses.slice(0, 3).map((e: any) => ({
      key: `expense:${e._id}`,
      when: String(e.date || ''),
      label: `Expense — ${e.title}`,
      detail: `${e.category} • ${money(e.amount)}`,
      section: 'expenses' as AdminSection,
    })),
    ...purchases.slice(0, 3).map((p: any) => ({
      key: `purchase:${p._id}`,
      when: String(p.purchaseDate || ''),
      label: `Stock-in${p.supplier ? ` — ${p.supplier}` : ''}`,
      detail: `${(p.items || []).length} item(s) • ${money(p.totalAmount)}`,
      section: 'purchases' as AdminSection,
    })),
  ]
    .sort((a, b) => b.when.localeCompare(a.when))
    .slice(0, 6);

  if (loading && !financeOverview) return <LoadingState label="Loading business overview..." />;

  const maxRevenue = Math.max(...monthly.map((m) => Number(m.revenue) || 0), 1);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Business Overview"
        subtitle="Live figures from Tumanza orders, costs, and expenses. COD revenue is recognized on Delivered orders only."
        actions={
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-brand-charcoal hover:bg-gray-50"
          >
            Financial Reports <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
      />

      {financeOverview?.dataQuality?.incompleteOrders > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
          {financeOverview.dataQuality.note}
        </div>
      )}

      <MetricGroup
        title="Revenue"
        description="Recognized revenue excludes cancelled, pending, and fully refunded orders."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard label="Total Revenue" value={money(totals.revenue)} tone="positive" />
          <MetricCard label="Payment Received" value={money(totals.paymentReceived)} />
          <MetricCard label="Pending Payments" value={money(totals.pendingPayments)} tone="warning" />
          <MetricCard label="Refunded Amount" value={money(totals.refundedAmount)} tone="muted" />
        </div>
      </MetricGroup>

      <MetricGroup
        title="Profitability"
        description="COGS uses historical unit cost snapshots; operating expenses stay separate from product costs."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <MetricCard label="Gross Profit" value={money(totals.grossProfit)} />
          <MetricCard label="Net Profit" value={money(totals.netProfit)} />
          <MetricCard label="Cost of Goods Sold (COGS)" value={money(totals.cogs)} />
          <MetricCard label="Operating Expenses" value={money(totals.operatingExpenses)} />
          <MetricCard
            label="Gross Margin"
            value={`${Number(totals.grossMargin || 0).toFixed(2)}%`}
          />
          <MetricCard
            label="Net Margin"
            value={`${Number(totals.netMargin || 0).toFixed(2)}%`}
          />
        </div>
      </MetricGroup>

      <MetricGroup title="Business Performance">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard label="Total Orders" value={Number(totals.totalOrders ?? orders.length)} />
          <MetricCard
            label="Revenue-Eligible Orders"
            value={Number(totals.eligibleOrders ?? 0)}
            hint="Delivered / recognized"
          />
          <MetricCard label="Total Units Sold" value={Number(totals.totalUnitsSold ?? 0)} />
          <MetricCard
            label="Inventory On Hand"
            value={Number(financeOverview?.inventory?.totalUnits ?? 0)}
            hint="Tracked numeric stock"
          />
        </div>
      </MetricGroup>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-brand-charcoal flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-brand-darkgreen" /> Monthly Revenue Trend
            </h3>
            <span className="text-[10px] text-gray-400">Recognized (PKR)</span>
          </div>
          {monthly.length === 0 ? (
            <EmptyState title="No recognized revenue yet" message="Monthly data appears once orders are delivered." />
          ) : (
            <div className="h-56 flex items-end gap-2 sm:gap-4 pt-4 border-b border-gray-200">
              {monthly.slice(-12).map((m) => {
                const val = Number(m.revenue) || 0;
                const label = new Date(`${m.month}-01T00:00:00Z`).toLocaleString('en-US', {
                  month: 'short',
                  timeZone: 'UTC',
                });
                return (
                  <div key={m.month} className="flex-1 flex flex-col items-center gap-2 group min-w-0">
                    <span className="text-[10px] text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity font-semibold whitespace-nowrap">
                      {money(val)}
                    </span>
                    <div
                      style={{ height: `${val > 0 ? Math.max(8, (val / maxRevenue) * 100) : 0}%` }}
                      className={`w-full rounded-t-md transition-all ${
                        val > 0 ? 'bg-primary hover:bg-accent' : 'bg-gray-100'
                      }`}
                      title={`${m.month}: ${money(val)}`}
                    />
                    <span className="text-[11px] font-semibold text-gray-500">{label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-brand-charcoal mb-4">
            Best-Selling Products
          </h3>
          {bestSellers.length === 0 ? (
            <EmptyState title="No sales yet" message="Best sellers reflect delivered orders." />
          ) : (
            <div className="divide-y divide-gray-100">
              {bestSellers.slice(0, 6).map((p, idx) => (
                <div key={p.name} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-brand-offwhite text-brand-charcoal font-bold text-[10px] flex items-center justify-center flex-shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-brand-charcoal truncate">{p.name}</span>
                  </div>
                  <span className="text-gray-500 flex-shrink-0">
                    {p.qty} sold • <strong className="text-brand-charcoal">{money(p.revenue)}</strong>
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-brand-charcoal">
              Recent Orders
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-semibold text-accent hover:underline"
            >
              View All Orders &rarr;
            </button>
          </div>
          {orders.length === 0 ? (
            <EmptyState title="No orders yet" />
          ) : (
            <TableShell>
              <TableHead columns={['Order ID', 'Customer', 'Date', 'Status', 'Total']} />
              <tbody className="divide-y divide-gray-100">
                {orders.slice(0, 5).map((ord) => (
                  <tr
                    key={ord._id}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => onViewOrder(ord)}
                  >
                    <td className="p-3 font-bold text-brand-charcoal">{ord.orderId}</td>
                    <td className="p-3">{ord.customer}</td>
                    <td className="p-3 text-gray-400">{ord.date}</td>
                    <td className="p-3">
                      <StatusBadge status={ord.status} />
                    </td>
                    <td className="p-3 text-right font-bold text-brand-charcoal">
                      {money(orderTotal(ord))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-brand-charcoal flex items-center gap-2">
                <Package className="w-4 h-4 text-amber-600" /> Inventory Alerts
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-semibold text-accent hover:underline"
              >
                Manage
              </button>
            </div>
            {inventoryAlerts.length === 0 ? (
              <EmptyState title="All tracked stock healthy" message="No items at or below low-stock threshold." />
            ) : (
              <div className="divide-y divide-gray-100">
                {inventoryAlerts.slice(0, 5).map((item) => (
                  <div key={item.name} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-brand-charcoal truncate">{item.name}</span>
                    <span className="text-amber-700 font-bold flex-shrink-0">
                      {item.qty} left
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-brand-charcoal mb-4">
              Recent Activities
            </h3>
            {activities.length === 0 ? (
              <EmptyState title="No recent activity" />
            ) : (
              <div className="divide-y divide-gray-100">
                {activities.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => onNavigate(a.section)}
                    className="w-full text-left py-2.5 hover:bg-gray-50"
                  >
                    <p className="text-xs font-semibold text-brand-charcoal truncate">{a.label}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{a.detail}</p>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
