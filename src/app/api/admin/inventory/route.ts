import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { InventoryMovement, Product, SignatureProduct } from '@/models';
import { requireAdmin, cleanStr } from '@/lib/auth';
import { roundMoney } from '@/lib/money';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function deriveLegacyStockStatus(stockQuantity: number, lowStockThreshold: number) {
  if (stockQuantity <= 0) return 'Out of Stock';
  if (stockQuantity <= Math.max(0, lowStockThreshold || 0)) return 'Low Stock';
  return 'In Stock';
}

function buildRow(p: any, isSignature: boolean) {
  const hasQty = typeof p.stockQuantity === 'number' && Number.isFinite(p.stockQuantity);
  const qty = hasQty ? Math.max(0, p.stockQuantity) : null;
  const hasCost = p.costPriceKnown === true && Number.isFinite(Number(p.costPrice));
  const cost = hasCost ? roundMoney(Number(p.costPrice)) : null;
  const price = Number.isFinite(Number(p.price)) ? roundMoney(Number(p.price)) : null;
  const threshold = Number.isFinite(Number(p.lowStockThreshold)) ? Math.max(0, Math.floor(Number(p.lowStockThreshold))) : 0;
  return {
    productId: String(p._id),
    name: isSignature ? String(p.mainHeading || 'Signature Product') : String(p.name || 'Unnamed Product'),
    sku: String(p.sku || ''),
    isSignature,
    tracked: hasQty,
    stockQuantity: qty,
    costPrice: cost,
    price,
    lowStockThreshold: threshold,
    stockStatus: hasQty ? deriveLegacyStockStatus(qty as number, threshold) : String(p.stock || 'In Stock'),
    stockValue: qty !== null && cost !== null ? roundMoney(qty * cost) : null,
    potentialRevenue: qty !== null && price !== null ? roundMoney(qty * price) : null,
  };
}

export async function GET(request: Request) {
  try {
    if (!(await requireAdmin(request))) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    await connectDB();
    const [products, signature, movements] = await Promise.all([
      Product.find().sort({ name: 1 }).lean(),
      SignatureProduct.findById('000000000000000000000001').lean().catch(() => null),
      InventoryMovement.find().sort({ createdAt: -1 }).limit(250).lean(),
    ]);

    const rows = [
      ...(products as any[]).map((p) => buildRow(p, false)),
      ...(signature ? [buildRow(signature, true)] : []),
    ];
    const nameMap = new Map<string, string>();
    rows.forEach((r) => nameMap.set(r.productId, r.name));

    const summary = rows.reduce(
      (acc, r) => {
        if (r.tracked && r.stockQuantity !== null) {
          acc.totalUnits += r.stockQuantity;
          if (r.stockQuantity <= r.lowStockThreshold) acc.lowStockItems += 1;
          if (r.stockValue !== null) acc.inventoryCost = roundMoney(acc.inventoryCost + r.stockValue);
          else acc.unknownCostItems += 1;
        } else {
          acc.untrackedItems += 1;
        }
        return acc;
      },
      { totalUnits: 0, lowStockItems: 0, untrackedItems: 0, unknownCostItems: 0, inventoryCost: 0 }
    );

    return NextResponse.json({
      rows,
      summary,
      movements: (movements as any[]).map((m) => ({
        _id: String(m._id),
        productId: String(m.productId),
        productName: nameMap.get(String(m.productId)) || 'Deleted Product',
        type: String(m.type),
        quantityDelta: Number(m.quantityDelta) || 0,
        unitCost: Number(m.unitCost) || 0,
        totalCost: Number(m.totalCost) || 0,
        referenceType: String(m.referenceType || ''),
        referenceId: String(m.referenceId || ''),
        note: String(m.note || ''),
        createdAt: m.createdAt,
      })),
    });
  } catch (err: any) {
    console.error('Get inventory error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await requireAdmin(request))) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const body = await request.json();
    const productId = cleanStr(body.productId, 120);
    const type = body.type === 'damage' ? 'damage' : 'adjustment';
    const quantityDelta = Math.floor(Number(body.quantityDelta));
    const note = cleanStr(body.note, 1000);
    if (!mongoose.isValidObjectId(productId)) {
      return NextResponse.json({ error: 'Invalid product ID' }, { status: 400 });
    }
    if (!Number.isFinite(quantityDelta) || quantityDelta === 0) {
      return NextResponse.json({ error: 'Quantity change must be a non-zero whole number' }, { status: 400 });
    }

    await connectDB();
    const product = await Product.findById(productId);
    if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    if (typeof (product as any).stockQuantity !== 'number') {
      return NextResponse.json({ error: 'This product does not use numeric stock tracking' }, { status: 400 });
    }
    const nextQty = Number((product as any).stockQuantity) + quantityDelta;
    if (nextQty < 0) {
      return NextResponse.json({ error: `Adjustment would make stock negative (${nextQty})` }, { status: 400 });
    }

    const costKnown = (product as any).costPriceKnown === true && Number.isFinite(Number((product as any).costPrice));
    const unitCost = body.unitCost !== undefined && body.unitCost !== ''
      ? Number(body.unitCost)
      : costKnown ? Number((product as any).costPrice) : 0;
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      return NextResponse.json({ error: 'Invalid unit cost' }, { status: 400 });
    }

    const status = deriveLegacyStockStatus(nextQty, Number((product as any).lowStockThreshold || 0));
    await Product.findByIdAndUpdate(productId, { $set: { stockQuantity: nextQty, stock: status } });
    const movement = await InventoryMovement.create({
      productId,
      type,
      quantityDelta,
      unitCost: roundMoney(unitCost),
      totalCost: roundMoney(Math.abs(quantityDelta) * unitCost),
      referenceType: 'manual_adjustment',
      referenceId: String(product._id),
      note: note || (type === 'damage' ? 'Manual damage write-off' : 'Manual stock adjustment'),
      meta: { previousQty: Number((product as any).stockQuantity), nextQty },
    });
    return NextResponse.json({ success: true, stockQuantity: nextQty, stockStatus: status, movement }, { status: 201 });
  } catch (err: any) {
    console.error('Create inventory adjustment error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
