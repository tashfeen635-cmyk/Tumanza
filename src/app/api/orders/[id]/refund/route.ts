import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Order, Product, InventoryMovement, SignatureProduct } from '@/models';
import { requireAdmin } from '@/lib/auth';
import { roundMoney } from '@/lib/money';

function deriveLegacyStockStatus(stockQuantity: number, lowStockThreshold: number) {
  if (stockQuantity <= 0) return 'Out of Stock';
  if (stockQuantity <= Math.max(0, lowStockThreshold || 0)) return 'Low Stock';
  return 'In Stock';
}

async function findTrackedProductForItem(item: any) {
  if (item?.productId && mongoose.isValidObjectId(item.productId)) {
    const p = await Product.findById(item.productId);
    if (p) return { kind: 'product' as const, doc: p };
    const sp = await SignatureProduct.findById(item.productId);
    if (sp) return { kind: 'signature' as const, doc: sp };
  }
  const name = String(item?.name || '').trim();
  if (name) {
    const sp = await SignatureProduct.findOne({ mainHeading: name });
    if (sp) return { kind: 'signature' as const, doc: sp };
  }
  return null;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const isAdmin = await requireAdmin(request);
    if (!isAdmin) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid order ID' }, { status: 400 });

    const body = await request.json();
    const amount = roundMoney(Number(body.amount));
    const reason = String(body.reason || '').slice(0, 500);
    const restock = body.restock !== false;
    const requestedItems = Array.isArray(body.items) ? body.items : null;

    if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: 'Refund amount must be greater than 0' }, { status: 400 });

    await connectDB();
    const order = await Order.findById(id);
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    if (String((order as any).status || '') === 'Cancelled') return NextResponse.json({ error: 'Cancelled orders cannot be refunded' }, { status: 400 });

    const gross = roundMoney(((order as any).items || []).reduce((s: number, it: any) => s + (Number(it.qty) || 0) * (Number(it.price) || 0), 0));
    const prevRefund = roundMoney(Number((order as any).refundAmount) || 0);
    const refundable = roundMoney(Math.max(0, gross - prevRefund));
    if (amount > refundable + 0.0001) return NextResponse.json({ error: `Refund exceeds refundable amount (remaining Rs.${refundable.toFixed(2)})` }, { status: 400 });

    const nextRefund = roundMoney(prevRefund + amount);
    const isFull = nextRefund >= gross - 0.0001;
    const update: any = { refundAmount: nextRefund, paymentStatus: isFull ? 'Refunded' : 'Partially Refunded' };
    if (!isFull && (order as any).status === 'Delivered') update.revenueRecognized = true;
    if (isFull) update.revenueRecognized = false;

    if (restock) {
      const refundActionRef = `${String(order._id)}:${prevRefund.toFixed(2)}:${nextRefund.toFixed(2)}`;
      const refundQtyMap: Record<string, number> = {};
      if (requestedItems) {
        for (const ri of requestedItems) {
          const key = String(ri.productId || ri.name || '').trim();
          const qty = Math.max(0, Math.floor(Number(ri.qty) || 0));
          if (key && qty > 0) refundQtyMap[key] = (refundQtyMap[key] || 0) + qty;
        }
      } else if (isFull) {
        for (const it of (order as any).items || []) {
          const key = it?.productId ? String(it.productId) : String(it?.name || '');
          refundQtyMap[key] = (refundQtyMap[key] || 0) + Math.max(0, Math.floor(Number(it.qty) || 0));
        }
      } else {
        const ratio = gross > 0 ? amount / gross : 0;
        for (const it of (order as any).items || []) {
          const key = it?.productId ? String(it.productId) : String(it?.name || '');
          const qty = Math.max(0, Math.floor(Number(it.qty) || 0));
          const restockQty = Math.min(qty, Math.floor(qty * ratio));
          if (restockQty > 0) refundQtyMap[key] = (refundQtyMap[key] || 0) + restockQty;
        }
      }

      for (const item of (order as any).items || []) {
        const key = item?.productId ? String(item.productId) : String(item?.name || '');
        const qty = Math.max(0, Math.floor(Number(refundQtyMap[key] || 0)));
        if (!qty) continue;
        const found = await findTrackedProductForItem(item);
        if (!found) continue;
        const { kind, doc } = found;
        const hasTracked = typeof (doc as any).stockQuantity === 'number' && Number.isFinite((doc as any).stockQuantity);
        if (!hasTracked) continue;
        const existing = await InventoryMovement.findOne({ productId: doc._id, type: 'return', referenceType: 'order_refund', referenceId: refundActionRef, 'meta.productId': String(doc._id) }).lean();
        if (existing) continue;
        const model: any = kind === 'product' ? Product : SignatureProduct;
        const updated = await model.findByIdAndUpdate(doc._id, { $inc: { stockQuantity: qty } }, { new: true });
        if (updated) {
          const newQty = Number((updated as any).stockQuantity ?? 0);
          const newStatus = deriveLegacyStockStatus(newQty, Number((updated as any).lowStockThreshold || 0));
          await model.findByIdAndUpdate(updated._id, { stock: newStatus });
        }
        await InventoryMovement.create({
          productId: doc._id, type: 'return', quantityDelta: qty,
          unitCost: item.costKnown === true && Number.isFinite(Number(item.unitCost)) ? Number(item.unitCost) : 0,
          totalCost: item.costKnown === true && Number.isFinite(Number(item.lineCogs)) ? roundMoney((Number(item.lineCogs) / Math.max(1, Number(item.qty) || 1)) * qty) : 0,
          referenceType: 'order_refund', referenceId: refundActionRef,
          note: `Refund restock for order ${(order as any).orderId || order._id}`,
          meta: { orderId: (order as any).orderId, productId: String(doc._id), qty, amount, reason, kind, isFull },
        });
      }
    }

    const saved = await Order.findByIdAndUpdate(id, update, { new: true });
    return NextResponse.json({ success: true, order: saved, refundApplied: amount, totalRefunded: nextRefund, refundableRemaining: roundMoney(Math.max(0, gross - nextRefund)) });
  } catch (err: any) {
    console.error('Refund order error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
