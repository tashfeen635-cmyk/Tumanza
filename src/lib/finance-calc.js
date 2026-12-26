export function roundMoney(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
export function percent(numerator, denominator) {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return 0;
  return roundMoney((numerator / denominator) * 100);
}

function isCancelledStatus(status) { return String(status || '').toLowerCase() === 'cancelled'; }
function isDeliveredStatus(status) { return String(status || '').toLowerCase() === 'delivered'; }

export function isRevenueEligibleOrderCalc(order) {
  if (isCancelledStatus(order.status)) return false;
  if (order.paymentStatus === 'Failed') return false;
  if (order.revenueRecognized === true) return true;
  return isDeliveredStatus(order.status); // COD: only delivered counts
}

export function getOrderGrossRevenueCalc(order) {
  const items = Array.isArray(order.items) ? order.items : [];
  const fromItems = items.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
  const stored = Number(order.subtotal);
  return roundMoney(Number.isFinite(stored) && stored > 0 ? stored : fromItems);
}

export function getOrderRecognizedRevenueCalc(order) {
  if (!isRevenueEligibleOrderCalc(order)) return 0;
  const gross = getOrderGrossRevenueCalc(order);
  const refund = Math.max(0, Number(order.refundAmount) || 0);
  return roundMoney(Math.max(0, gross - refund));
}

export function isFullyRefundedOrderCalc(order) {
  const gross = getOrderGrossRevenueCalc(order);
  const refund = Math.max(0, Number(order.refundAmount) || 0);
  return gross > 0 && refund >= gross - 0.01;
}

export function getOrderCogsCalc(order) {
  if (isFullyRefundedOrderCalc(order)) return { cogs: 0, incomplete: false };
  const items = Array.isArray(order.items) ? order.items : [];
  let cogs = 0;
  let incomplete = false;
  for (const it of items) {
    const qty = Number(it.qty) || 0;
    const known = it.costKnown === true && Number.isFinite(Number(it.unitCost));
    if (!known) { if (qty > 0) incomplete = true; continue; }
    cogs += qty * Number(it.unitCost);
  }
  return { cogs: roundMoney(cogs), incomplete };
}

export function summarizeOrdersCalc(orders, operatingExpenses = 0) {
  let totalUnitsSold = 0;
  let revenue = 0;
  let cogs = 0;
  let incompleteOrders = 0;
  let eligibleOrders = 0;
  for (const order of orders) {
    if (!isRevenueEligibleOrderCalc(order)) continue;
    eligibleOrders += 1;
    if (!isFullyRefundedOrderCalc(order)) {
      for (const it of order.items || []) totalUnitsSold += Number(it.qty) || 0;
    }
    revenue = roundMoney(revenue + getOrderRecognizedRevenueCalc(order));
    const c = getOrderCogsCalc(order);
    cogs = roundMoney(cogs + c.cogs);
    if (c.incomplete) incompleteOrders += 1;
  }
  const grossProfit = roundMoney(revenue - cogs);
  const opEx = roundMoney(operatingExpenses);
  const netProfit = roundMoney(grossProfit - opEx);
  return { eligibleOrders, totalUnitsSold, revenue, cogs, grossProfit, operatingExpenses: opEx, netProfit, grossMargin: percent(grossProfit, revenue), netMargin: percent(netProfit, revenue), incompleteOrders };
}
