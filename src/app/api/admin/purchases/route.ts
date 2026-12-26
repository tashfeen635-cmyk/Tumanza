import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { InventoryPurchase, Product, InventoryMovement } from '@/models';
import { requireAdmin, cleanStr } from '@/lib/auth';
import { roundMoney } from '@/lib/money';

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
    const purchases = await InventoryPurchase.find().sort({ purchaseDate: -1, createdAt: -1 }).lean();
    return NextResponse.json({ purchases });
  } catch (err: any) {
    console.error('Get purchases error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const isAdmin = await requireAdmin(request);
    if (!isAdmin) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    const body = await request.json();
    const supplier = cleanStr(body.supplier, 200);
    const purchaseDate = cleanStr(body.purchaseDate, 20);
    const notes = cleanStr(body.notes, 2000);
    const additionalExpenses = Math.max(0, Number(body.additionalExpenses) || 0);
    const items = Array.isArray(body.items) ? body.items : [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) return NextResponse.json({ error: 'Invalid purchase date' }, { status: 400 });
    if (items.length === 0) return NextResponse.json({ error: 'At least one purchase item is required' }, { status: 400 });

    await connectDB();
    const normalized: any[] = [];
    for (const it of items) {
      const productId = String(it.productId || '');
      if (!mongoose.isValidObjectId(productId)) return NextResponse.json({ error: 'Invalid product in purchase items' }, { status: 400 });
      const quantity = Math.floor(Number(it.quantity));
      const unitCost = Number(it.unitCost);
      if (!Number.isFinite(quantity) || quantity <= 0) return NextResponse.json({ error: 'Quantity must be > 0' }, { status: 400 });
      if (!Number.isFinite(unitCost) || unitCost < 0) return NextResponse.json({ error: 'Unit cost must be >= 0' }, { status: 400 });
      const product = await Product.findById(productId);
      if (!product) return NextResponse.json({ error: 'Product not found for purchase item' }, { status: 404 });
      normalized.push({ product, quantity, unitCost: roundMoney(unitCost), lineTotal: roundMoney(quantity * unitCost) });
    }

    const itemsTotal = roundMoney(normalized.reduce((s, n) => s + n.lineTotal, 0));
    const totalQty = normalized.reduce((s, n) => s + n.quantity, 0);
    const totalAmount = roundMoney(itemsTotal + roundMoney(additionalExpenses));

    const purchaseItems = [];
    for (const n of normalized) {
      const share = itemsTotal > 0 ? (n.lineTotal / itemsTotal) : (n.quantity / Math.max(1, totalQty));
      const allocatedExtra = roundMoney(additionalExpenses * share);
      const effectiveUnitCost = roundMoney((n.lineTotal + allocatedExtra) / n.quantity);
      purchaseItems.push({
        productId: n.product._id,
        productName: n.product.name,
        quantity: n.quantity,
        unitCost: n.unitCost,
        lineTotal: n.lineTotal,
      });

      const prevQtyRaw = (n.product as any).stockQuantity;
      const prevQty = typeof prevQtyRaw === 'number' && Number.isFinite(prevQtyRaw) ? prevQtyRaw : 0;
      const prevCostKnown = (n.product as any).costPriceKnown === true && Number.isFinite(Number((n.product as any).costPrice));
      const prevCost = prevCostKnown ? Number((n.product as any).costPrice) : 0;
      const newQty = prevQty + n.quantity;
      const newWac = newQty > 0 ? roundMoney(((prevQty * prevCost) + (n.quantity * effectiveUnitCost)) / newQty) : effectiveUnitCost;
      const newStatus = deriveLegacyStockStatus(newQty, Number((n.product as any).lowStockThreshold || 0));

      await Product.findByIdAndUpdate(n.product._id, {
        $set: { stockQuantity: newQty, costPrice: newWac, costPriceKnown: true, stock: newStatus },
      });

      await InventoryMovement.create({
        productId: n.product._id,
        type: 'purchase',
        quantityDelta: n.quantity,
        unitCost: effectiveUnitCost,
        totalCost: roundMoney(n.quantity * effectiveUnitCost),
        referenceType: 'purchase',
        referenceId: 'pending',
        note: `Purchase received from ${supplier || 'supplier'}`,
        meta: { supplier, baseUnitCost: n.unitCost, allocatedExtraPerLine: allocatedExtra },
      });
    }

    const purchase = await InventoryPurchase.create({ supplier, purchaseDate, items: purchaseItems, additionalExpenses: roundMoney(additionalExpenses), totalAmount, notes });
    await InventoryMovement.updateMany({ referenceType: 'purchase', referenceId: 'pending', createdAt: { $gte: new Date(Date.now() - 5 * 60 * 1000) } }, { $set: { referenceId: String(purchase._id) } });
    return NextResponse.json(purchase, { status: 201 });
  } catch (err: any) {
    console.error('Create purchase error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
