import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeOrdersCalc, getOrderRecognizedRevenueCalc } from '../src/lib/finance-calc.js';

test('single product sale (delivered only recognized)', () => {
  const summary = summarizeOrdersCalc([
    { status: 'Delivered', paymentStatus: 'Paid', items: [{ qty: 1, price: 5000, unitCost: 3000, costKnown: true }] }
  ], 0);
  assert.equal(summary.totalUnitsSold, 1);
  assert.equal(summary.revenue, 5000);
  assert.equal(summary.cogs, 3000);
  assert.equal(summary.grossProfit, 2000);
  assert.equal(summary.grossMargin, 40);
});

test('multiple product sale', () => {
  const summary = summarizeOrdersCalc([
    { status: 'Delivered', paymentStatus: 'Paid', items: [
      { qty: 2, price: 5000, unitCost: 3000, costKnown: true },
      { qty: 3, price: 2000, unitCost: 1000, costKnown: true },
    ] }
  ], 0);
  assert.equal(summary.totalUnitsSold, 5);
  assert.equal(summary.revenue, 16000);
  assert.equal(summary.cogs, 9000);
  assert.equal(summary.grossProfit, 7000);
  assert.equal(summary.grossMargin, 43.75);
});

test('operating expenses net profit', () => {
  const summary = summarizeOrdersCalc([
    { status: 'Delivered', paymentStatus: 'Paid', items: [
      { qty: 2, price: 5000, unitCost: 3000, costKnown: true },
      { qty: 3, price: 2000, unitCost: 1000, costKnown: true },
    ] }
  ], 2000);
  assert.equal(summary.netProfit, 5000);
});

test('partial refund adjusts recognized revenue', () => {
  const revenue = getOrderRecognizedRevenueCalc({
    status: 'Delivered', paymentStatus: 'Partially Refunded', refundAmount: 1000,
    items: [{ qty: 1, price: 5000, unitCost: 3000, costKnown: true }]
  });
  assert.equal(revenue, 4000);
});

test('cancelled order excluded', () => {
  const summary = summarizeOrdersCalc([
    { status: 'Cancelled', paymentStatus: 'Pending', items: [{ qty: 1, price: 5000, unitCost: 3000, costKnown: true }] }
  ], 0);
  assert.equal(summary.eligibleOrders, 0);
  assert.equal(summary.revenue, 0);
  assert.equal(summary.cogs, 0);
});

test('cost change after sale should not affect historical snapshot', () => {
  const summary = summarizeOrdersCalc([
    { status: 'Delivered', paymentStatus: 'Paid', items: [{ qty: 1, price: 5000, unitCost: 3000, costKnown: true }] }
  ], 0);
  assert.equal(summary.cogs, 3000);
  assert.equal(summary.grossProfit, 2000);
});

test('missing historical cost is flagged incomplete and does not guess', () => {
  const summary = summarizeOrdersCalc([
    { status: 'Delivered', paymentStatus: 'Paid', items: [{ qty: 2, price: 5000, unitCost: null, costKnown: false }] }
  ], 0);
  assert.equal(summary.revenue, 10000);
  assert.equal(summary.cogs, 0);
  assert.equal(summary.incompleteOrders, 1);
});

test('full refund excludes revenue, units and COGS', () => {
  const summary = summarizeOrdersCalc([
    { status: 'Delivered', paymentStatus: 'Refunded', refundAmount: 5000,
      items: [{ qty: 1, price: 5000, unitCost: 3000, costKnown: true }] }
  ], 0);
  assert.equal(summary.revenue, 0);
  assert.equal(summary.totalUnitsSold, 0);
  assert.equal(summary.cogs, 0);
  assert.equal(summary.grossProfit, 0);
});

test('pending/processing/shipped are not recognized revenue (COD rule)', () => {
  const summary = summarizeOrdersCalc([
    { status: 'Pending', paymentStatus: 'Pending', items: [{ qty: 1, price: 5000, unitCost: 3000, costKnown: true }] },
    { status: 'Processing', paymentStatus: 'Pending', items: [{ qty: 1, price: 5000, unitCost: 3000, costKnown: true }] },
    { status: 'Shipped', paymentStatus: 'Pending', items: [{ qty: 1, price: 5000, unitCost: 3000, costKnown: true }] },
  ], 0);
  assert.equal(summary.eligibleOrders, 0);
  assert.equal(summary.revenue, 0);
  assert.equal(summary.cogs, 0);
});
