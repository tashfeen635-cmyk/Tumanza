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
      return NextResponse.json({ error: 'Signature product is not configured' }, { status: 500 });
    }

    if (typeof body.enabled === 'boolean') config.enabled = body.enabled;
    if (typeof body.published === 'boolean') config.published = body.published;
    if (body.sectionHeading !== undefined) config.sectionHeading = String(body.sectionHeading);
    if (body.mainHeading !== undefined) config.mainHeading = String(body.mainHeading);
    if (body.tagline !== undefined) config.tagline = String(body.tagline);
    if (body.description !== undefined) config.description = String(body.description);
    if (body.badge !== undefined) config.badge = String(body.badge);
    if (body.price !== undefined) config.price = Number(body.price) || 0;
    if (body.oldPrice !== undefined) config.oldPrice = Number(body.oldPrice) || 0;
    if (body.stock !== undefined) config.stock = String(body.stock);
    if (body.category !== undefined) config.category = String(body.category);
    if (body.urduName !== undefined) config.urduName = String(body.urduName);
    if (Array.isArray(body.images)) {
      config.images = body.images.map((s: any) => String(s).trim()).filter(Boolean);
    }
    if (Array.isArray(body.highlights)) {
      config.highlights = body.highlights.map((h: any) => ({
        title: String(h.title || '').trim(),
        subtitle: String(h.subtitle || '').trim(),
      })).filter((h: any) => h.title);
    }
    if (typeof body.showRatings === 'boolean') config.showRatings = body.showRatings;
    if (body.orderButtonText !== undefined) config.orderButtonText = String(body.orderButtonText);
    if (body.shippingText !== undefined) config.shippingText = String(body.shippingText);
    if (body.paymentText !== undefined) config.paymentText = String(body.paymentText);
    if (body.returnText !== undefined) config.returnText = String(body.returnText);

    config.updatedAt = new Date();
    await config.save();

    revalidatePath('/', 'page');

    return NextResponse.json({ success: true, config });
  } catch (err: any) {
    console.error('Update signature product error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
