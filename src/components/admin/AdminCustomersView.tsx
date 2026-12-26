'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Download, Mail, Phone } from 'lucide-react';
import {
  Card,
  EmptyState,
  LoadingState,
  Pagination,
  PageHeader,
  SearchInput,
  StatusBadge,
  TableHead,
  TableShell,
  downloadCsv,
  matchesSearch,
  money,
} from './admin-ui';
import { AdminCrudProps } from './admin-types';

const PAGE_SIZE = 15;

interface CustomerRow {
  key: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  ordersCount: number;
  deliveredCount: number;
  cancelledCount: number;
  grossOrderValue: number;
  recognizedRevenue: number;
  refundedAmount: number;
  lastOrderDate: string;
  lastOrderId: string;
  lastStatus: string;
}

export default function AdminCustomersView({
  adminToken,
  notify,
  onSessionExpired,
}: AdminCrudProps) {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => setPage(1), [query]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch('/api/admin/customers', {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
    })
      .then(async (res) => {
        if (res.status === 401) return onSessionExpired();
        if (!res.ok) {
          notify({ type: 'error', text: 'Could not load customers.' });
          return;
        }
        const data = await res.json();
        if (!cancelled) setCustomers(Array.isArray(data.customers) ? data.customers : []);
      })
      .catch(() => !cancelled && notify({ type: 'error', text: 'Network error loading customers.' }))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [adminToken, notify, onSessionExpired]);

  const filtered = useMemo(
    () =>
      customers.filter((c) =>
        matchesSearch(`${c.name} ${c.email} ${c.phone} ${c.city} ${c.lastOrderId}`, query)
      ),
    [customers, query]
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        subtitle="Customer directory derived from order records. Recognized revenue follows delivered-order rules."
        actions={
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'tumanza-customers.csv',
                ['Name', 'Email', 'Phone', 'City', 'Orders', 'Delivered', 'Gross Order Value', 'Recognized Revenue', 'Refunded', 'Last Order Date'],
                customers.map((c) => [
                  c.name, c.email, c.phone, c.city, c.ordersCount, c.deliveredCount,
                  c.grossOrderValue, c.recognizedRevenue, c.refundedAmount, c.lastOrderDate,
                ])
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-brand-charcoal hover:bg-gray-50"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Unique Customers</p>
          <p className="text-xl font-bold text-brand-charcoal mt-1">{customers.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Repeat Customers</p>
          <p className="text-xl font-bold text-brand-charcoal mt-1">
            {customers.filter((c) => c.ordersCount > 1).length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Recognized Customer Revenue</p>
          <p className="text-xl font-bold text-brand-darkgreen mt-1">
            {money(customers.reduce((s, c) => s + c.recognizedRevenue, 0))}
          </p>
        </Card>
      </div>

      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder="Search by name, email, phone, city, or order ID..."
      />

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState label="Loading customers..." />
        ) : filtered.length === 0 ? (
          <EmptyState title="No customers found" message="Customers appear automatically once orders are placed." />
        ) : (
          <>
            <TableShell>
              <TableHead
                columns={['Customer', 'Contact', 'Orders', 'Recognized Revenue', 'Gross Value', 'Refunded', 'Last Order', 'Export']}
              />
              <tbody className="divide-y divide-gray-100">
                {paged.map((c) => (
                  <tr key={c.key} className="hover:bg-gray-50">
                    <td className="p-3">
                      <span className="font-bold text-brand-charcoal block">{c.name}</span>
                      <span className="text-[11px] text-gray-400">{c.city || 'City not set'}</span>
                    </td>
                    <td className="p-3 text-[11px] text-gray-600">
                      <span className="flex items-center gap-1"><Mail className="w-3 h-3 text-gray-400" /> {c.email || '-'}</span>
                      <span className="flex items-center gap-1 mt-0.5"><Phone className="w-3 h-3 text-gray-400" /> {c.phone || '-'}</span>
                    </td>
                    <td className="p-3">
                      <span className="font-bold text-brand-charcoal">{c.ordersCount}</span>
                      <span className="block text-[10px] text-gray-400">{c.deliveredCount} delivered</span>
                    </td>
                    <td className="p-3 font-bold text-brand-darkgreen whitespace-nowrap">{money(c.recognizedRevenue)}</td>
                    <td className="p-3 text-gray-600 whitespace-nowrap">{money(c.grossOrderValue)}</td>
                    <td className="p-3 text-gray-500 whitespace-nowrap">{c.refundedAmount > 0 ? money(c.refundedAmount) : '-'}</td>
                    <td className="p-3 whitespace-nowrap">
                      <span className="text-gray-500 text-[11px] block">{c.lastOrderDate}</span>
                      <StatusBadge status={c.lastStatus} />
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() =>
                          downloadCsv(
                            `customer-${c.key.replace(/[^a-z0-9]/gi, '-')}.csv`,
                            ['Name', 'Email', 'Phone', 'City', 'Orders', 'Delivered', 'Gross Order Value', 'Recognized Revenue', 'Refunded', 'Last Order Date'],
                            [[c.name, c.email, c.phone, c.city, c.ordersCount, c.deliveredCount, c.grossOrderValue, c.recognizedRevenue, c.refundedAmount, c.lastOrderDate]]
                          )
                        }
                        className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-brand-charcoal"
                        title="Export customer row"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
            <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
