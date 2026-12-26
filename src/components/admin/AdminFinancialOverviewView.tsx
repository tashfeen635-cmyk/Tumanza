'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  Card,
  DateRangeBar,
  EmptyState,
  LoadingState,
  MetricCard,
  MetricGroup,
  PageHeader,
  Pagination,
  SearchInput,
  TableHead,
  TableShell,
  downloadCsv,
  matchesSearch,
  money,
} from './admin-ui';
import { AdminCrudProps } from './admin-types';

const PAGE_SIZE = 12;

interface ProfitabilityRow {
  productId: string | null;
  name: string;
  sku: string;
  category: string;
  isSignature: boolean;
  currentPrice: number;
  currentCostPrice: number | null;
  currentStockQuantity: number | null;
  unitsSold: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
  incompleteCost: boolean;
  inventoryCostValue: number | null;
}

export default function AdminFinancialOverviewView({
  adminToken,
  notify,
  onSessionExpired,
  expenses,
}: AdminCrudProps & { expenses: any[] }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [overview, setOverview] = useState<any>(null);
  const [rows, setRows] = useState<ProfitabilityRow[]>([]);
  const [trend, setTrend] = useState<{ month: string; revenue: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => setPage(1), [query]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const headers = { Authorization: `Bearer ${adminToken}` };

    Promise.all([
      fetch(`/api/admin/finance/overview${suffix}`, { headers, cache: 'no-store' }),
      fetch(`/api/admin/finance/products${suffix}`, { headers, cache: 'no-store' }),
      fetch(`/api/admin/analytics${suffix}`, { headers, cache: 'no-store' }),
    ])
      .then(async ([oRes, pRes, aRes]) => {
        if ([oRes, pRes, aRes].some((r) => r.status === 401)) return onSessionExpired();
        if (![oRes, pRes, aRes].every((r) => r.ok)) {
          notify({ type: 'error', text: 'Could not load one or more financial reports.' });
          return;
        }
        const [oData, pData, aData] = await Promise.all([oRes.json(), pRes.json(), aRes.json()]);
        if (cancelled) return;
        setOverview(oData);
        setRows(Array.isArray(pData.rows) ? pData.rows : []);
        setTrend(Array.isArray(aData.monthlySales) ? aData.monthlySales : []);
      })
      .catch(() => !cancelled && notify({ type: 'error', text: 'Network error loading financial reports.' }))
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [adminToken, from, to, notify, onSessionExpired]);

  const totals = overview?.totals || {};
  const inventory = overview?.inventory || {};
  const filtered = useMemo(
    () => rows.filter((r) => matchesSearch(`${r.name} ${r.sku} ${r.category}`, query)),
    [rows, query]
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const expenseBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      const d = String(e.date || '').slice(0, 10);
      if ((from && d < from) || (to && d > to)) continue;
      const cat = String(e.category || 'Other');
      map.set(cat, (map.get(cat) || 0) + (Number(e.amount) || 0));
    }
    return Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [expenses, from, to]);

  const toggleCompare = (key: string) => {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : prev.length >= 4 ? [...prev.slice(1), key] : [...prev, key]
    );
  };

  const maxRevenue = Math.max(...trend.map((m) => Number(m.revenue) || 0), 1);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Financial Overview"
        subtitle="Profit & loss, product profitability, and expense breakdown from live order, cost snapshot, and expense records."
        actions={
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `tumanza-product-profitability${from || to ? `-${from || 'all'}-${to || 'all'}` : ''}.csv`,
                ['Product', 'SKU', 'Category', 'Units Sold', 'Revenue', 'COGS', 'Gross Profit', 'Gross Margin %', 'Incomplete Cost', 'Stock Value'],
                rows.map((r) => [
                  r.name, r.sku, r.category, r.unitsSold, r.revenue, r.cogs, r.grossProfit,
                  r.grossMargin, r.incompleteCost ? 'Yes' : 'No', r.inventoryCostValue ?? '',
                ])
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-brand-charcoal hover:bg-gray-50"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <DateRangeBar
            from={from}
            to={to}
            onFromChange={setFrom}
            onToChange={setTo}
            onClear={() => { setFrom(''); setTo(''); }}
          />
          <p className="text-[10px] text-gray-400">
            Rules: COD revenue recognized on Delivered; refunds deducted; cancelled excluded; COGS from order cost snapshots.
          </p>
        </div>
      </Card>

      {loading && !overview ? (
        <LoadingState label="Calculating financial reports..." />
      ) : (
        <>
          {overview?.dataQuality?.incompleteOrders > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
              {overview.dataQuality.note}
            </div>
          )}

          <MetricGroup title="Profit & Loss" description="Operating expenses are kept separate from product costs (COGS).">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard label="Recognized Revenue" value={money(totals.revenue)} tone="positive" />
              <MetricCard label="Cost of Goods Sold" value={money(totals.cogs)} />
              <MetricCard label="Gross Profit" value={money(totals.grossProfit)} />
              <MetricCard label="Gross Margin" value={`${Number(totals.grossMargin || 0).toFixed(2)}%`} />
              <MetricCard label="Operating Expenses" value={money(totals.operatingExpenses)} />
              <MetricCard
                label="Net Profit"
                value={money(totals.netProfit)}
                tone={Number(totals.netProfit) >= 0 ? 'positive' : 'warning'}
              />
              <MetricCard label="Net Margin" value={`${Number(totals.netMargin || 0).toFixed(2)}%`} />
              <MetricCard label="Refunded Amount" value={money(totals.refundedAmount)} tone="muted" />
            </div>
          </MetricGroup>

          <MetricGroup title="Cash & Inventory Position">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard label="Payment Received" value={money(totals.paymentReceived)} />
              <MetricCard label="Pending Payments" value={money(totals.pendingPayments)} tone="warning" />
              <MetricCard label="Inventory At Cost" value={money(inventory.inventoryCost)} />
              <MetricCard
                label="Tracked Units On Hand"
                value={Number(inventory.totalUnits || 0)}
                hint={inventory.incompleteProducts > 0 ? `${inventory.incompleteProducts} product(s) missing cost` : 'All costs known'}
              />
            </div>
          </MetricGroup>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="p-6 lg:col-span-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-brand-charcoal mb-4">
                Recognized Revenue Trend
              </h3>
              {trend.length === 0 ? (
                <EmptyState title="No recognized revenue in this range" />
              ) : (
                <div className="h-56 flex items-end gap-2 sm:gap-4 pt-4 border-b border-gray-200">
                  {trend.slice(-12).map((m) => {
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
                          className={`w-full rounded-t-md ${val > 0 ? 'bg-primary hover:bg-accent' : 'bg-gray-100'}`}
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
                Expenses by Category
              </h3>
              {expenseBreakdown.length === 0 ? (
                <EmptyState title="No expenses in this range" />
              ) : (
                <div className="divide-y divide-gray-100">
                  {expenseBreakdown.map((e) => (
                    <div key={e.category} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="text-gray-700 truncate">{e.category}</span>
                      <span className="font-bold text-brand-charcoal whitespace-nowrap">{money(e.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {selected.length > 0 && (
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-brand-charcoal">
                  Product Comparison ({selected.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setSelected([])}
                  className="text-xs font-semibold text-gray-500 hover:text-brand-charcoal"
                >
                  Clear selection
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {selected.map((key) => {
                  const r = rows.find((row) => (row.productId || row.name) === key);
                  if (!r) return null;
                  return (
                    <div key={key} className="rounded-xl border border-gray-200 p-4 space-y-2 text-xs">
                      <p className="font-bold text-brand-charcoal truncate" title={r.name}>{r.name}</p>
                      <p className="text-gray-500">Units sold: {r.unitsSold}</p>
                      <p className="text-gray-500">Revenue: <strong className="text-brand-charcoal">{money(r.revenue)}</strong></p>
                      <p className="text-gray-500">COGS: {money(r.cogs)}</p>
                      <p className="text-gray-500">Gross profit: <strong className={r.grossProfit >= 0 ? 'text-brand-darkgreen' : 'text-red-600'}>{money(r.grossProfit)}</strong></p>
                      <p className="text-gray-500">Margin: {r.grossMargin.toFixed(2)}%</p>
                      {r.incompleteCost && <p className="text-[10px] text-amber-700">Some costs unknown</p>}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-brand-charcoal">
                  Product Profitability
                </h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Select up to 4 products to compare. Profit uses actual historical unit costs.
                </p>
              </div>
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="Search product, SKU, or category..."
                className="sm:w-72"
              />
            </div>
            <Card className="overflow-hidden">
              {filtered.length === 0 ? (
                <EmptyState title="No product sales data" />
              ) : (
                <>
                  <TableShell>
                    <TableHead
                      columns={['Compare', 'Product', 'Units Sold', 'Revenue', 'COGS', 'Gross Profit', 'Margin', 'Stock Value']}
                    />
                    <tbody className="divide-y divide-gray-100">
                      {paged.map((r) => {
                        const key = r.productId || r.name;
                        return (
                          <tr key={key} className="hover:bg-gray-50">
                            <td className="p-3">
                              <input
                                type="checkbox"
                                checked={selected.includes(key)}
                                onChange={() => toggleCompare(key)}
                                aria-label={`Compare ${r.name}`}
                              />
                            </td>
                            <td className="p-3">
                              <span className="font-bold text-brand-charcoal block">{r.name}</span>
                              <span className="text-[10px] text-gray-400">{r.sku || r.category}{r.isSignature ? ' • Signature' : ''}</span>
                              {r.incompleteCost && (
                                <span className="block text-[10px] text-amber-700">Missing cost snapshot</span>
                              )}
                            </td>
                            <td className="p-3">{r.unitsSold}</td>
                            <td className="p-3 font-semibold whitespace-nowrap">{money(r.revenue)}</td>
                            <td className="p-3 text-gray-600 whitespace-nowrap">{money(r.cogs)}</td>
                            <td className={`p-3 font-bold whitespace-nowrap ${r.grossProfit >= 0 ? 'text-brand-darkgreen' : 'text-red-600'}`}>
                              {money(r.grossProfit)}
                            </td>
                            <td className="p-3 whitespace-nowrap">{r.grossMargin.toFixed(2)}%</td>
                            <td className="p-3 text-gray-500 whitespace-nowrap">
                              {r.inventoryCostValue !== null ? money(r.inventoryCostValue) : '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </TableShell>
                  <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
                </>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
