import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Order } from '@/models';
import { requireAdmin } from '@/lib/auth';
import { getOrderRecognizedRevenue, getOrderRefund, inDateRange, isFullyRefundedOrder, isRevenueEligibleOrder } from '@/lib/finance';
import { roundMoney } from '@/lib/money';

export async function GET(request: Request) {
  try {
    const isAdmin = await requireAdmin(request);
    if (!isAdmin) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    await connectDB();
    const url = new URL(request.url);
    const from = url.searchParams.get('from') || undefined;
    const to = url.searchParams.get('to') || undefined;
    const allOrders = await Order.find().sort({ date: -1 }).lean();
    const scopedOrders = allOrders.filter((o: any) => inDateRange(o.date, { from, to }));

    const dailySales: Record<string, number> = {};
    const weeklySales: Record<string, number> = {};
    const monthlySales: Record<string, number> = {};
    const topProducts: Record<string, { name: string; qty: number; revenue: number }> = {};
    let totalRevenue = 0;
    const statusCounts: Record<string, number> = { Pending: 0, Processing: 0, Shipped: 0, Delivered: 0, Cancelled: 0 };

    for (const o of scopedOrders as any[]) {
      const status = String(o.status || 'Pending');
      statusCounts[status] = (statusCounts[status] || 0) + 1;

      // Revenue metrics use finance-safe rules: recognized only for delivered/non-cancelled eligible orders.
      if (!isRevenueEligibleOrder(o)) continue;
      const orderTotal = roundMoney(getOrderRecognizedRevenue(o));
      totalRevenue = roundMoney(totalRevenue + orderTotal);

      if (!isFullyRefundedOrder(o)) {
        const items = Array.isArray(o.items) ? o.items : [];
        const linesGross = items.reduce(
          (sum: number, it: any) => sum + (Number(it.qty) || 0) * (Number(it.price) || 0),
          0
        );
        const refund = getOrderRefund(o);
        for (const item of items) {
          const qty = Number(item.qty) || 0;
          const price = Number(item.price) || 0;
          const lineGross = qty * price;
          const lineTotal = roundMoney(linesGross > 0 ? lineGross * Math.max(0, 1 - refund / linesGross) : 0);
          const pName = String(item.name || 'Unknown Product');
          if (!topProducts[pName]) topProducts[pName] = { name: pName, qty: 0, revenue: 0 };
          topProducts[pName].qty += qty;
          topProducts[pName].revenue = roundMoney(topProducts[pName].revenue + lineTotal);
        }
      }

      const dateKey = String(o.date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;

      dailySales[dateKey] = roundMoney((dailySales[dateKey] || 0) + orderTotal);

      const d = new Date(dateKey + 'T00:00:00Z');
      const weekStart = new Date(d);
      const day = weekStart.getUTCDay();
      weekStart.setUTCDate(weekStart.getUTCDate() - day);
      const weekKey = weekStart.toISOString().slice(0, 10);
      weeklySales[weekKey] = roundMoney((weeklySales[weekKey] || 0) + orderTotal);

      const monthKey = dateKey.slice(0, 7);
      monthlySales[monthKey] = roundMoney((monthlySales[monthKey] || 0) + orderTotal);
    }

    const topList = Object.values(topProducts)
      .sort((a, b) => b.revenue - a.revenue || b.qty - a.qty)
      .slice(0, 10);

    const dailyArr = Object.keys(dailySales)
      .sort()
      .slice(-30)
      .map((k) => ({ date: k, revenue: dailySales[k] }));

    const weeklyArr = Object.keys(weeklySales)
      .sort()
      .slice(-12)
      .map((k) => ({ week: k, revenue: weeklySales[k] }));

    const monthlyArr = Object.keys(monthlySales)
      .sort()
      .slice(-12)
      .map((k) => ({ month: k, revenue: monthlySales[k] }));

    return NextResponse.json({
      totalRevenue,
      totalOrders: scopedOrders.length,
      eligibleRevenueOrders: scopedOrders.filter((o: any) => isRevenueEligibleOrder(o)).length,
      statusCounts,
      dailySales: dailyArr,
      weeklySales: weeklyArr,
      monthlySales: monthlyArr,
      topProducts: topList,
      range: { from, to },
      revenueBasis: 'Recognized revenue (delivered COD orders, refunds deducted).',
    });
  } catch (err: any) {
    console.error('Analytics error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
