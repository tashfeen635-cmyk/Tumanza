import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Review, Product, User } from '@/models';
import { cleanStr } from '@/lib/auth';
import { getClientIp } from '@/lib/clientIp';
import { checkRateLimit } from '@/lib/rateLimit';
import { sendAdminPush } from '@/lib/push';
import { SIGNATURE_PRODUCT_ID } from '@/lib/signature';

type RouteContext = { params: Promise<{ productId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { productId } = await params;
    if (!mongoose.isValidObjectId(productId)) {
      return NextResponse.json({ reviews: [], avgRating: null, count: 0 });
    }

    await connectDB();

    const reviews = await Review.find({ productId: new mongoose.Types.ObjectId(productId) })
      .sort({ createdAt: -1 })
      .lean();

    const userIds = reviews.map((r) => r.userId).filter(Boolean);
    const users = userIds.length ? await User.find({ _id: { $in: userIds } }).lean() : [];
    const userMap: Record<string, string> = {};
    for (const u of users) userMap[u._id.toString()] = u.name;

    const result = reviews.map((r: any) => ({
      _id: r._id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      userName: r.userName || (r.userId && userMap[r.userId.toString()]) || 'Unknown',
    }));

    const totalRating = reviews.reduce((sum: number, r: any) => sum + r.rating, 0);
    const avgRating = reviews.length > 0 ? Math.round((totalRating / reviews.length) * 10) / 10 : null;

    return NextResponse.json({ reviews: result, avgRating, count: reviews.length });
  } catch (err) {
    console.error('Get reviews error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const limit = await checkRateLimit(`review:${getClientIp(request)}`, 3, 60 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Too many review attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } }
      );
    }

    const { productId } = await params;
    if (!mongoose.isValidObjectId(productId)) {
      return NextResponse.json({ error: 'Invalid product' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const rating = Number(body.rating);
    const userName = cleanStr(body.userName, 60);
    const comment = cleanStr(body.comment, 1000);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'Rating must be between 1 and 5' }, { status: 400 });
    }
    if (userName.length < 2) {
      return NextResponse.json({ error: 'Please provide your name' }, { status: 400 });
    }

    await connectDB();
    const objectId = new mongoose.Types.ObjectId(productId);
    const exists =
      productId === SIGNATURE_PRODUCT_ID ||
      Boolean(await Product.exists({ _id: objectId }));
    if (!exists) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const review = await Review.create({
      productId: objectId,
      userId: new mongoose.Types.ObjectId(),
      userName,
      rating,
      comment,
    });

    void sendAdminPush({
      type: 'review',
      title: 'New product review',
      body: `${userName} rated this product ${rating}★`,
      tag: `review:${review._id}`,
      url: '/tumanza-control-7x9p?section=reviews',
    });

    return NextResponse.json(
      {
        review: {
          _id: review._id,
          userName: review.userName,
          rating: review.rating,
          comment: review.comment,
          createdAt: review.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Create review error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
