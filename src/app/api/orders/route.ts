import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Order, Product, nextOrderNumber, InventoryMovement, SignatureProduct } from '@/models';
import { requireAdmin, cleanStr, isValidEmail } from '@/lib/auth';
import { sendOrderConfirmationEmail } from '@/lib/email';
import { sendAdminPush } from '@/lib/push';
import { getClientIp } from '@/lib/clientIp';
import { checkRateLimit } from '@/lib/rateLimit';
import { getSignatureConfig } from '@/lib/signature';
import { roundMoney, multiplyMoney } from '@/lib/money';

function deriveLegacyStockStatus(stockQuantity: number, lowStockThreshold: number) {
  if (stockQuantity <= 0) return 'Out of Stock';
  if (stockQuantity <= Math.max(0, lowStockThreshold || 0)) return 'Low Stock';
  return 'In Stock';
}

export async function GET(request: Request) {
  try {
    const isAdmin = await requireAdmin(request);
    if (!isAdmin) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    await connectDB();
    const orders = await Order.find().sort({ date: -1, _id: -1 }).lean();
    return NextResponse.json(orders);
  } catch (err: any) {
    console.error('Get orders error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const limit = await checkRateLimit(`order:${getClientIp(request)}`, 10, 10 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Too many order attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } }
      );
    }

    await connectDB();
    const body = await request.json();

    const customer = cleanStr(body.customer, 120);
    const email = cleanStr(body.email, 200).toLowerCase();
    const phone = cleanStr(body.phone, 40);
    const city = cleanStr(body.city, 80);
    const address = cleanStr(body.address, 300);
    const rawItems = body.items;

    if (!customer || !email || !phone || !city || !address) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 });
    }
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'A valid email address is required' }, { status: 400 });
    }
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return NextResponse.json({ error: 'Your order must contain at least one item' }, { status: 400 });
    }
    if (rawItems.length > 50) {
      return NextResponse.json({ error: 'Too many items in the order' }, { status: 400 });
    }

    const ids: any[] = [];
    const names: string[] = [];
    for (let i = 0; i < rawItems.length; i++) {
      const raw = rawItems[i] || {};
      if (raw.productId && mongoose.isValidObjectId(raw.productId)) ids.push(raw.productId);
      else {
        const n = cleanStr(raw.name, 200);
        if (n) names.push(n);
      }
    }

    const catalogById = ids.length ? await Product.find({ _id: { $in: ids } }) : [];
    const catalogByName = names.length ? await Product.find({ name: { $in: names } }) : [];
    const byId: Record<string, any> = {};
    for (const p of catalogById) byId[p._id.toString()] = p;
    const byName: Record<string, any> = {};
    for (const p of catalogByName) byName[p.name] = p;

    let signatureProduct: any = null;
    try { signatureProduct = await getSignatureConfig(); } catch {}

    const sanitizedItems: any[] = [];
    for (const raw of rawItems) {
      const item = raw || {};
      const product = item.productId && mongoose.isValidObjectId(item.productId)
        ? byId[item.productId.toString()]
        : byName[cleanStr(item.name, 200)];

      let qty = parseInt(item.qty, 10);
      if (!Number.isFinite(qty) || qty < 1) qty = 1;
      if (qty > 100) qty = 100;

      if (!product) {
        const requestedId = item.productId && mongoose.isValidObjectId(item.productId) ? item.productId.toString() : '';
        const requestedName = cleanStr(item.name, 200);
        const signatureId = signatureProduct?._id?.toString();
        const matchesSignature = signatureProduct && ((signatureId && requestedId === signatureId) || (requestedName && requestedName === String(signatureProduct.mainHeading || '')));
        if (!matchesSignature) {
          return NextResponse.json({ error: 'Unknown product: ' + (requestedName || '(missing)') }, { status: 400 });
        }
        const price = roundMoney(Number(signatureProduct.price) || 0);
        const costKnown = signatureProduct.costPriceKnown === true && Number.isFinite(Number(signatureProduct.costPrice));
        const unitCost = costKnown ? roundMoney(Number(signatureProduct.costPrice)) : null;
        const hasTrackedStock = typeof signatureProduct.stockQuantity === 'number' && Number.isFinite(signatureProduct.stockQuantity);
        if (hasTrackedStock && signatureProduct.stockQuantity < qty) {
          return NextResponse.json({ error: `Insufficient stock for ${signatureProduct.mainHeading}. Available: ${Math.max(0, Math.floor(signatureProduct.stockQuantity))}` }, { status: 400 });
        }
        sanitizedItems.push({
          productId: signatureProduct._id,
          name: String(signatureProduct.mainHeading || requestedName || 'Signature Product'),
          qty,
          price,
          unitCost,
          lineRevenue: multiplyMoney(price, qty),
          lineCogs: costKnown && unitCost !== null ? multiplyMoney(unitCost, qty) : null,
          costKnown,
          _kind: 'signature',
        });
        continue;
      }

      const stockQty = product.stockQuantity;
      const hasTrackedStock = typeof stockQty === 'number' && Number.isFinite(stockQty);
      if (hasTrackedStock && stockQty < qty) {
        return NextResponse.json({ error: `Insufficient stock for ${product.name}. Available: ${Math.max(0, Math.floor(stockQty))}` }, { status: 400 });
      }

      const price = roundMoney(Number(product.price) || 0);
      const costKnown = product.costPriceKnown === true && Number.isFinite(Number(product.costPrice));
      const unitCost = costKnown ? roundMoney(Number(product.costPrice)) : null;
      sanitizedItems.push({
        productId: product._id,
        name: product.name,
        qty,
        price,
        unitCost,
        lineRevenue: multiplyMoney(price, qty),
        lineCogs: costKnown && unitCost !== null ? multiplyMoney(unitCost, qty) : null,
        costKnown,
        _kind: 'product',
      });
    }

    // Deduct tracked numeric stock (best-effort atomic per item; compensate on failure)
    const deducted: Array<{ kind: 'product'|'signature'; productId: any; qty: number }> = [];
    for (const item of sanitizedItems) {
      if (!item.productId) continue;
      const kind = item._kind === 'signature' ? 'signature' : 'product';
      const model: any = kind === 'signature' ? SignatureProduct : Product;
      const source = kind === 'signature' ? signatureProduct : byId[item.productId.toString()];
      const hasTrackedStock = source && typeof source.stockQuantity === 'number' && Number.isFinite(source.stockQuantity);
      if (!hasTrackedStock) continue;
      const updated = await model.findOneAndUpdate(
        { _id: item.productId, stockQuantity: { $gte: item.qty } },
        [{ $set: { stockQuantity: { $subtract: ['$stockQuantity', item.qty] } } }],
        { new: true }
      );
      if (!updated) {
        for (const d of deducted) {
          const m: any = d.kind === 'signature' ? SignatureProduct : Product;
          await m.findByIdAndUpdate(d.productId, { $inc: { stockQuantity: d.qty } });
          const restored = await m.findById(d.productId).lean();
          if (restored && typeof (restored as any).stockQuantity === 'number') {
            const st = deriveLegacyStockStatus(Number((restored as any).stockQuantity), Number((restored as any).lowStockThreshold || 0));
            await m.findByIdAndUpdate(d.productId, { stock: st });
          }
        }
        return NextResponse.json({ error: `Insufficient stock for ${item.name}. Please try again.` }, { status: 409 });
      }
      const newQty = Number((updated as any).stockQuantity ?? 0);
      const newStatus = deriveLegacyStockStatus(newQty, Number((updated as any).lowStockThreshold || 0));
      if ((updated as any).stock !== newStatus) await model.findByIdAndUpdate(updated._id, { stock: newStatus });
      deducted.push({ kind, productId: item.productId, qty: item.qty });
    }

    const subtotal = roundMoney(sanitizedItems.reduce((s, it) => s + (Number(it.lineRevenue) || 0), 0));
    const total = roundMoney(subtotal);

    const orderSeq = await nextOrderNumber();
    const orderId = 'PN-' + orderSeq;
    const date = new Date().toISOString().slice(0, 10);
    const status = 'Pending';

    const order = await Order.create({
      orderId, customer, email, phone, city, address, status, date,
      items: sanitizedItems.map(({ _kind, ...rest }) => rest),
      paymentMethod: 'COD',
      paymentStatus: 'Pending',
      subtotal, shippingFee: 0, discountTotal: 0, total, refundAmount: 0,
      currency: 'PKR',
      revenueRecognized: false, // COD recognized on delivery
      inventoryDeducted: deducted.length > 0,
      notes: '',
    });

    for (const item of sanitizedItems) {
      if (!item.productId) continue;
      const kind = item._kind === 'signature' ? 'signature' : 'product';
      const source = kind === 'signature' ? signatureProduct : byId[item.productId.toString()];
      const hasTrackedStock = source && typeof source.stockQuantity === 'number' && Number.isFinite(source.stockQuantity);
      if (!hasTrackedStock) continue;
      await InventoryMovement.create({
        productId: item.productId,
        type: 'sale',
        quantityDelta: -Math.abs(item.qty),
        unitCost: item.costKnown && item.unitCost !== null ? item.unitCost : 0,
        totalCost: item.costKnown && item.lineCogs !== null ? -Math.abs(item.lineCogs) : 0,
        referenceType: 'order',
        referenceId: String(order._id),
        note: `Order ${orderId} item sold`,
        meta: { orderId, orderItemName: item.name, qty: item.qty, costKnown: item.costKnown, kind },
      });
    }

    sendOrderConfirmationEmail(email, order).catch(() => {});

    const itemCount = sanitizedItems.reduce((sum, item) => sum + item.qty, 0);
    const orderTotal = sanitizedItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    void sendAdminPush({
      type: 'order',
      title: 'New order received',
      body: `${customer} • ${itemCount} item${itemCount === 1 ? '' : 's'} • Rs.${orderTotal.toFixed(0)}`,
      tag: `order:${order._id}`,
      url: '/tumanza-control-7x9p?section=orders',
    });

    return NextResponse.json(order, { status: 201 });
  } catch (err: any) {
    console.error('Create order error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
