import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { SignatureProduct } from '@/models';
import { requireAdmin } from '@/lib/auth';
import { getSignatureConfig, getSignaturePayload, SIGNATURE_PRODUCT_ID } from '@/lib/signature';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const payload = await getSignaturePayload();
    if (!payload) {
      return NextResponse.json({ error: 'Signature product is not configured' }, { status: 500 });
    }

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      },
    });
  } catch (err: any) {
    console.error('Get signature product error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const isAdmin = await requireAdmin(request);
    if (!isAdmin) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json();
    await getSignatureConfig();
    const config = await SignatureProduct.findById(SIGNATURE_PRODUCT_ID);
    if (!config) {
      return NextResponse.json({ error: 'Signature product config not found' }, { status: 404 });
    }

    if (typeof body.enabled === 'boolean') config.enabled = body.enabled;
    if (typeof body.published === 'boolean') config.published = body.published;
    if (typeof body.sectionHeading === 'string') config.sectionHeading = body.sectionHeading.trim();
    if (typeof body.mainHeading === 'string') config.mainHeading = body.mainHeading.trim();
    if (typeof body.tagline === 'string') config.tagline = body.tagline.trim();
    if (typeof body.description === 'string') config.description = body.description.trim();
    if (typeof body.badge === 'string') config.badge = body.badge.trim();
    if (typeof body.price === 'number' && Number.isFinite(body.price) && body.price >= 0) config.price = Math.round((body.price + Number.EPSILON) * 100) / 100;
    if (typeof body.oldPrice === 'number' && Number.isFinite(body.oldPrice) && body.oldPrice >= 0) config.oldPrice = Math.round((body.oldPrice + Number.EPSILON) * 100) / 100;
    if (typeof body.stock === 'string') config.stock = body.stock;
    if (typeof body.category === 'string') config.category = body.category.trim();
    if (typeof body.urduName === 'string') config.urduName = body.urduName.trim();
    if (typeof body.orderButtonText === 'string') config.orderButtonText = body.orderButtonText.trim();
    if (typeof body.shippingText === 'string') config.shippingText = body.shippingText.trim();
    if (typeof body.paymentText === 'string') config.paymentText = body.paymentText.trim();
    if (typeof body.returnText === 'string') config.returnText = body.returnText.trim();
    if (typeof body.showRatings === 'boolean') config.showRatings = body.showRatings;
    if (typeof body.sku === 'string') config.sku = body.sku.trim().slice(0, 120);
    if (body.costPrice === null || body.costPrice === '') {
      config.costPrice = null;
      config.costPriceKnown = false;
    } else if (typeof body.costPrice === 'number' && Number.isFinite(body.costPrice) && body.costPrice >= 0) {
      config.costPrice = Math.round((body.costPrice + Number.EPSILON) * 100) / 100;
      config.costPriceKnown = true;
    }
    if (typeof body.costPriceKnown === 'boolean') config.costPriceKnown = body.costPriceKnown;
    if (body.stockQuantity === null || body.stockQuantity === '') {
      config.stockQuantity = null;
    } else if (typeof body.stockQuantity === 'number' && Number.isFinite(body.stockQuantity)) {
      config.stockQuantity = Math.max(0, Math.floor(body.stockQuantity));
      const low = Number.isFinite(Number(config.lowStockThreshold)) ? Number(config.lowStockThreshold) : 0;
      config.stock = config.stockQuantity <= 0 ? 'Out of Stock' : config.stockQuantity <= low ? 'Low Stock' : 'In Stock';
    }
    if (typeof body.lowStockThreshold === 'number' && Number.isFinite(body.lowStockThreshold) && body.lowStockThreshold >= 0) {
      config.lowStockThreshold = Math.floor(body.lowStockThreshold);
      if (typeof config.stockQuantity === 'number' && Number.isFinite(config.stockQuantity)) {
        const q = config.stockQuantity;
        config.stock = q <= 0 ? 'Out of Stock' : q <= config.lowStockThreshold ? 'Low Stock' : 'In Stock';
      }
    }

    if (Array.isArray(body.images)) {
      config.images = body.images
        .map((s: unknown) => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean);
    }

    if (Array.isArray(body.highlights)) {
      config.highlights = body.highlights
        .filter(
          (h: any) =>
            h &&
            typeof h === 'object' &&
            typeof h.title === 'string' &&
            typeof h.subtitle === 'string'
        )
        .map((h: any) => ({
          title: h.title.trim(),
          subtitle: h.subtitle.trim(),
        }));
    }

    config.updatedAt = new Date();
    await config.save();

    revalidatePath('/');
    revalidatePath('/signature-product');

    return NextResponse.json(config.toObject());
  } catch (err: any) {
    console.error('Update signature product error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
