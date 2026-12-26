import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Order, Product, InventoryMovement, SignatureProduct } from '@/models';
import { requireAdmin } from '@/lib/auth';
import { sendOrderStatusEmail } from '@/lib/email';

const ALLOWED_STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'] as const;
type AllowedStatus = (typeof ALLOWED_STATUSES)[number];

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

async function restoreInventoryForOrder(order: any, opts?: { reason?: string; refundQtyMap?: Record<string, number> }) {
  const items = Array.isArray(order?.items) ? order.items : [];
  for (const item of items) {
    const baseQty = Math.max(0, Math.floor(Number(item?.qty) || 0));
    const key = item?.productId ? String(item.productId) : String(item?.name || '');
    const requested = opts?.refundQtyMap && key in opts.refundQtyMap ? Math.max(0, Math.floor(Number(opts.refundQtyMap[key] || 0))) : baseQty;
    const qty = Math.min(baseQty, requested);
    if (!qty) continue;
    const found = await findTrackedProductForItem(item);
    if (!found) continue;
    const { kind, doc } = found;
    const hasTracked = typeof (doc as any).stockQuantity === 'number' && Number.isFinite((doc as any).stockQuantity);
    if (!hasTracked) continue;

    const movementType = opts?.reason === 'refund' ? 'return' : 'sale_reversal';
    const refType = opts?.reason === 'refund' ? 'order_refund' : 'order_cancel';
    const existing = await InventoryMovement.findOne({
      productId: doc._id,
      type: movementType,
      referenceType: refType,
      referenceId: String(order._id),
      'meta.productId': String(doc._id),
      'meta.qty': qty,
    }).lean();
    if (existing) continue;

    if (kind === 'product') {
      const updated = await Product.findByIdAndUpdate(doc._id, { $inc: { stockQuantity: qty } }, { new: true });
      if (updated) {
        const newQty = Number((updated as any).stockQuantity ?? 0);
        const newStatus = deriveLegacyStockStatus(newQty, Number((updated as any).lowStockThreshold || 0));
        await Product.findByIdAndUpdate(updated._id, { stock: newStatus });
      }
    } else {
      const updated = await SignatureProduct.findByIdAndUpdate(doc._id, { $inc: { stockQuantity: qty } }, { new: true });
      if (updated) {
        const newQty = Number((updated as any).stockQuantity ?? 0);
        const newStatus = deriveLegacyStockStatus(newQty, Number((updated as any).lowStockThreshold || 0));
        await SignatureProduct.findByIdAndUpdate(updated._id, { stock: newStatus });
      }
    }

    await InventoryMovement.create({
      productId: doc._id,
      type: movementType,
      quantityDelta: qty,
      unitCost: item.costKnown === true && Number.isFinite(Number(item.unitCost)) ? Number(item.unitCost) : 0,
      totalCost: item.costKnown === true && Number.isFinite(Number(item.lineCogs)) ? Number(item.lineCogs) : 0,
      referenceType: refType,
      referenceId: String(order._id),
      note: `${opts?.reason === 'refund' ? 'Refund' : 'Cancellation'} inventory restore for order ${order.orderId || order._id}`,
      meta: { productId: String(doc._id), orderId: order.orderId, qty, kind, reason: opts?.reason || 'cancel' },
    });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const isAdmin = await requireAdmin(request);
    if (!isAdmin) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid order ID' }, { status: 400 });

    const body = await request.json();
    const status = body.status as AllowedStatus;
    if (!status || !ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Invalid order status' }, { status: 400 });
    }

    await connectDB();
    const existing = await Order.findById(id);
    if (!existing) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

    const prevStatus = String((existing as any).status || '');
    if (prevStatus === status) return NextResponse.json(existing);

    const update: any = { status };
    if (status === 'Delivered') {
      update.revenueRecognized = true; // COD recognized only on delivery
      if ((existing as any).paymentStatus === 'Pending' || !(existing as any).paymentStatus) update.paymentStatus = 'Paid';
    }
    if (status === 'Cancelled') {
      update.revenueRecognized = false;
      if ((existing as any).paymentStatus === 'Pending' || !(existing as any).paymentStatus) update.paymentStatus = 'Pending';
    }
    if (prevStatus === 'Delivered' && (status === 'Pending' || status === 'Processing' || status === 'Shipped')) {
      update.revenueRecognized = false;
      if ((existing as any).paymentMethod === 'COD' && (existing as any).paymentStatus === 'Paid') update.paymentStatus = 'Pending';
    }
    if ((prevStatus === 'Pending' || prevStatus === 'Processing' || prevStatus === 'Shipped') && status !== 'Delivered' && status !== 'Cancelled') {
      update.revenueRecognized = false;
    }

    if (status === 'Cancelled' && prevStatus !== 'Cancelled') {
      await restoreInventoryForOrder(existing.toObject(), { reason: 'cancel' });
      update.inventoryDeducted = false;
    }

    const order = await Order.findByIdAndUpdate(id, update, { new: true });
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

    if (order.email && (status === 'Shipped' || status === 'Delivered')) {
      sendOrderStatusEmail(order.email, order, status).catch(() => {});
    }

    return NextResponse.json(order);
  } catch (err: any) {
    console.error('Update order error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const isAdmin = await requireAdmin(request);
    if (!isAdmin) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid order ID' }, { status: 400 });

    await connectDB();
    const existing = await Order.findById(id);
    if (!existing) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

    const url = new URL(request.url);
    const force = url.searchParams.get('force') === 'true';
    if (!force) {
      return NextResponse.json(
        { error: 'Hard delete disabled to preserve financial records. Cancel the order instead, or use ?force=true for admin cleanup.' },
        { status: 400 }
      );
    }

    if ((existing as any).inventoryDeducted) await restoreInventoryForOrder(existing.toObject(), { reason: 'cancel' });
    await Order.findByIdAndDelete(id);
    return NextResponse.json({ success: true, _id: id });
  } catch (err: any) {
    console.error('Delete order error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
