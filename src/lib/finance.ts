import { connectDB } from '@/lib/db';
import { Order, Expense, Product, SignatureProduct } from '@/models';
import { roundMoney, percent } from '@/lib/money';

export type DateRange = { from?: string; to?: string };

export function inDateRange(dateStr: string, range?: DateRange): boolean {
  if (!range) return true;
  const d = String(dateStr || '').slice(0, 10);
  if (!d) return false;
  if (range.from && d < range.from) return false;
  if (range.to && d > range.to) return false;
  return true;
}

function isCancelled(status: string) {
  return String(status || '').toLowerCase() === 'cancelled';
}
function isDelivered(status: string) {
  return String(status || '').toLowerCase() === 'delivered';
}

export function isRevenueEligibleOrder(order: any): boolean {
  // COD rule: recognize revenue only when Delivered.
  if (isCancelled(order?.status)) return false;
  if (order?.paymentStatus === 'Failed') return false;
  return isDelivered(order?.status) || order?.revenueRecognized === true;
}

export function getOrderGrossRevenue(order: any): number {
  const items = Array.isArray(order?.items) ? order.items : [];
  const fromItems = items.reduce((sum: number, it: any) => sum + (Number(it?.qty) || 0) * (Number(it?.price) || 0), 0);
  const stored = Number(order?.subtotal);
  const base = Number.isFinite(stored) && stored > 0 ? stored : fromItems;
  return roundMoney(base);
}

export function getOrderRefund(order: any): number {
  return roundMoney(Math.max(0, Number(order?.refundAmount) || 0));
}

export function isFullyRefundedOrder(order: any): boolean {
  const gross = getOrderGrossRevenue(order);
  return gross > 0 && getOrderRefund(order) >= gross - 0.01;
}

export function getOrderRecognizedRevenue(order: any): number {
  if (!isRevenueEligibleOrder(order)) return 0;
  const gross = getOrderGrossRevenue(order);
  return roundMoney(Math.max(0, gross - getOrderRefund(order)));
}

export function getOrderCogs(order: any): { cogs: number; known: boolean; incomplete: boolean } {
  if (isFullyRefundedOrder(order)) return { cogs: 0, known: true, incomplete: false };
  const items = Array.isArray(order?.items) ? order.items : [];
  let knownAll = true;
  let cogs = 0;
  for (const it of items) {
    const qty = Number(it?.qty) || 0;
    const unitCost = it?.unitCost;
    const costKnown = it?.costKnown === true && Number.isFinite(Number(unitCost));
    if (!costKnown) {
      if (qty > 0) knownAll = false;
      continue;
    }
    cogs += qty * Number(unitCost);
  }
  return { cogs: roundMoney(cogs), known: knownAll, incomplete: !knownAll };
}

export async function getFinanceOverview(range?: DateRange) {
  await connectDB();
  const [orders, expensesAgg, products, signature] = await Promise.all([
    Order.find().lean(),
    Expense.aggregate([
      ...(range?.from || range?.to
        ? [{ $match: { date: { ...(range.from ? { $gte: range.from } : {}), ...(range.to ? { $lte: range.to } : {}) } } }]
        : []),
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Product.find().lean(),
    SignatureProduct.findById('000000000000000000000001').lean().catch(() => null),
  ]);

  const filteredOrders = orders.filter((o: any) => inDateRange(o.date, range));
  const eligibleOrders = filteredOrders.filter((o: any) => isRevenueEligibleOrder(o));

  let totalUnitsSold = 0;
  let revenue = 0;
  let cogs = 0;
  let incompleteCostItems = 0;
  let incompleteOrders = 0;
  let paymentReceived = 0;
  let pendingPayments = 0;
  let refundedAmount = 0;

  // Payment metrics across non-cancelled orders in range (operational view)
  for (const o of filteredOrders as any[]) {
    if (isCancelled(o?.status)) continue;
    const gross = getOrderGrossRevenue(o);
    const refund = Math.max(0, Number(o?.refundAmount) || 0);
    refundedAmount = roundMoney(refundedAmount + refund);
    const netCollectable = Math.max(0, roundMoney(gross - refund));
    const ps = String(o?.paymentStatus || 'Pending');
    if (ps === 'Paid' || (o?.paymentMethod === 'COD' && isDelivered(o?.status) && ps !== 'Refunded')) {
      paymentReceived = roundMoney(paymentReceived + netCollectable);
    } else if (ps === 'Partially Refunded') {
      // Without explicit collected amount field, count non-refunded portion as received for delivered/refunded records.
      paymentReceived = roundMoney(paymentReceived + netCollectable);
    } else if (ps === 'Pending') {
      pendingPayments = roundMoney(pendingPayments + netCollectable);
    }
  }

  for (const o of eligibleOrders) {
    const items = Array.isArray((o as any).items) ? (o as any).items : [];
    if (!isFullyRefundedOrder(o)) {
      for (const it of items) totalUnitsSold += Number(it?.qty) || 0;
    }
    revenue += getOrderRecognizedRevenue(o);
    const c = getOrderCogs(o);
    cogs += c.cogs;
    if (c.incomplete) {
      incompleteOrders += 1;
      for (const it of items) {
        const qty = Number(it?.qty) || 0;
        const unitCost = (it as any)?.unitCost;
        const known = (it as any)?.costKnown === true && Number.isFinite(Number(unitCost));
        if (!known && qty > 0) incompleteCostItems += 1;
      }
    }
  }

  revenue = roundMoney(revenue);
  cogs = roundMoney(cogs);
  const grossProfit = roundMoney(revenue - cogs);
  const operatingExpenses = roundMoney(Number(expensesAgg?.[0]?.total || 0));
  const netProfit = roundMoney(grossProfit - operatingExpenses);
  const grossMargin = percent(grossProfit, revenue);
  const netMargin = percent(netProfit, revenue);

  const inventoryRows: any[] = [...(products as any[])];
  if (signature) inventoryRows.push({ ...signature, _signature: true, name: (signature as any).mainHeading || 'Signature Product' });

  const inventory = inventoryRows.reduce(
    (acc: any, p: any) => {
      const qty = Number(p?.stockQuantity);
      const cost = Number(p?.costPrice);
      const price = Number(p?.price);
      const hasQty = Number.isFinite(qty);
      const hasCost = p?.costPriceKnown === true && Number.isFinite(cost);
      if (hasQty) {
        acc.totalUnits += Math.max(0, qty);
        if (hasCost) {
          acc.inventoryCost += Math.max(0, qty) * cost;
          acc.potentialRevenue += Math.max(0, qty) * (Number.isFinite(price) ? price : 0);
        } else {
          acc.incompleteProducts += 1;
        }
      }
      return acc;
    },
    { totalUnits: 0, inventoryCost: 0, potentialRevenue: 0, incompleteProducts: 0 }
  );

  inventory.inventoryCost = roundMoney(inventory.inventoryCost);
  inventory.potentialRevenue = roundMoney(inventory.potentialRevenue);
  inventory.potentialGrossProfit = roundMoney(inventory.potentialRevenue - inventory.inventoryCost);

  return {
    currency: 'PKR',
    range: range || null,
    totals: {
      totalOrders: filteredOrders.length,
      eligibleOrders: eligibleOrders.length,
      totalUnitsSold,
      revenue,
      paymentReceived,
      pendingPayments,
      refundedAmount,
      cogs,
      grossProfit,
      operatingExpenses,
      netProfit,
      grossMargin,
      netMargin,
    },
    inventory,
    dataQuality: {
      incompleteOrders,
      incompleteCostItems,
      note:
        incompleteOrders > 0
          ? 'Some sold items are missing historical unit cost snapshots. Profit metrics are partial for those items (no guessed costs).'
          : 'All eligible sold items have historical unit cost snapshots.',
    },
  };
}

export async function getProductProfitability(range?: DateRange) {
  await connectDB();
  const [orders, products, signature] = await Promise.all([Order.find().lean(), Product.find().lean(), SignatureProduct.findById('000000000000000000000001').lean().catch(() => null)]);
  const eligibleOrders = orders.filter((o: any) => inDateRange(o.date, range) && isRevenueEligibleOrder(o));

  const byProduct = new Map<string, any>();
  for (const p of products as any[]) {
    byProduct.set(String(p._id), {
      productId: String(p._id),
      name: p.name,
      sku: p.sku || '',
      category: p.category || '',
      isSignature: false,
      currentPrice: roundMoney(Number(p.price) || 0),
      currentCostPrice: p.costPriceKnown === true && Number.isFinite(Number(p.costPrice)) ? roundMoney(Number(p.costPrice)) : null,
      currentCostKnown: p.costPriceKnown === true && Number.isFinite(Number(p.costPrice)),
      currentStockQuantity: Number.isFinite(Number(p.stockQuantity)) ? Number(p.stockQuantity) : null,
      unitsSold: 0, revenue: 0, cogs: 0, grossProfit: 0, grossMargin: 0, incompleteCost: false,
    });
  }
  if (signature) {
    const sid = String((signature as any)._id);
    byProduct.set(sid, {
      productId: sid,
      name: (signature as any).mainHeading || 'Signature Product',
      sku: (signature as any).sku || '',
      category: (signature as any).category || 'Signature Product',
      isSignature: true,
      currentPrice: roundMoney(Number((signature as any).price) || 0),
      currentCostPrice: (signature as any).costPriceKnown === true && Number.isFinite(Number((signature as any).costPrice)) ? roundMoney(Number((signature as any).costPrice)) : null,
      currentCostKnown: (signature as any).costPriceKnown === true && Number.isFinite(Number((signature as any).costPrice)),
      currentStockQuantity: Number.isFinite(Number((signature as any).stockQuantity)) ? Number((signature as any).stockQuantity) : null,
      unitsSold: 0, revenue: 0, cogs: 0, grossProfit: 0, grossMargin: 0, incompleteCost: false,
    });
  }

  for (const o of eligibleOrders as any[]) {
    if (isFullyRefundedOrder(o)) continue;
    const items = Array.isArray(o.items) ? o.items : [];
    const linesGross = items.reduce(
      (sum: number, it: any) => sum + (Number(it?.qty) || 0) * (Number(it?.price) || 0),
      0
    );
    const refund = getOrderRefund(o);
    for (const it of items) {
      const key = it?.productId ? String(it.productId) : `name:${String(it?.name || 'Unknown')}`;
      if (!byProduct.has(key)) {
        byProduct.set(key, {
          productId: it?.productId ? String(it.productId) : null,
          name: String(it?.name || 'Unknown Product'),
          sku: '',
          category: '',
          isSignature: false,
          currentPrice: roundMoney(Number(it?.price) || 0),
          currentCostPrice: null,
          currentCostKnown: false,
          currentStockQuantity: null,
          unitsSold: 0, revenue: 0, cogs: 0, grossProfit: 0, grossMargin: 0, incompleteCost: false,
        });
      }
      const row = byProduct.get(key);
      const qty = Number(it?.qty) || 0;
      const lineGross = qty * (Number(it?.price) || 0);
      // Allocate order-level refund proportionally so product revenue reconciles with total recognized revenue.
      const lineRevenue = linesGross > 0 ? lineGross * Math.max(0, 1 - refund / linesGross) : 0;
      row.unitsSold += qty;
      row.revenue = roundMoney(row.revenue + lineRevenue);
      const costKnown = it?.costKnown === true && Number.isFinite(Number(it?.unitCost));
      if (costKnown) row.cogs = roundMoney(row.cogs + qty * Number(it.unitCost));
      else if (qty > 0) row.incompleteCost = true;
    }
  }

  const rows = Array.from(byProduct.values()).map((r: any) => {
    const grossProfit = roundMoney(r.revenue - r.cogs);
    return {
      ...r,
      revenue: roundMoney(r.revenue),
      cogs: roundMoney(r.cogs),
      grossProfit,
      grossMargin: percent(grossProfit, r.revenue),
      inventoryCostValue: r.currentCostKnown && Number.isFinite(Number(r.currentStockQuantity))
        ? roundMoney(Number(r.currentStockQuantity) * Number(r.currentCostPrice)) : null,
      potentialRevenueValue: Number.isFinite(Number(r.currentStockQuantity))
        ? roundMoney(Number(r.currentStockQuantity) * Number(r.currentPrice)) : null,
    };
  });

  rows.sort((a: any, b: any) => b.revenue - a.revenue || b.grossProfit - a.grossProfit);
  return { currency: 'PKR', range: range || null, rows };
}
