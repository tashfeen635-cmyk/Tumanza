import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { getUploadsDir } from '@/lib/uploadPaths';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateKnowledgeImage } from '@/lib/image-validation';
import { cleanArticleString, slugifyArticle } from '@/lib/article-validation';
import {
  badRequest,
  ensureDb,
  rateLimitBucket,
  requireKnowledgeAdmin,
  unauthorizedResponse,
} from '@/lib/knowledge-admin';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const limit = await checkRateLimit(rateLimitBucket(request, 'knowledge-upload'), 20, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Upload limit reached. Try again later.' }, { status: 429 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return badRequest('Expected multipart form data');
  }
  const file = formData.get('file');
  if (!(file instanceof File)) return badRequest('No file provided');
  const minDimension = formData.get('hero') === 'true' ? 600 : 400;
  const buffer = Buffer.from(await file.arrayBuffer());
  const validated = await validateKnowledgeImage(buffer, file.type || '', { minDimension });
  if (!validated.ok) return badRequest(validated.error);

  const slug = slugifyArticle(cleanArticleString(String(formData.get('slug') || ''), 120)) || 'guide';
  const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 10);
  const base = `${slug}-${hash}-1200`;

  try {
    const dir = path.join(getUploadsDir(), 'knowledge');
    await fs.promises.mkdir(dir, { recursive: true });
    const pipeline = sharp(buffer).rotate().resize(1200, 1200, { fit: 'inside', withoutEnlargement: true });
    const webpBuffer = await pipeline.clone().webp({ quality: 82 }).toBuffer();
    const jpgBuffer = await pipeline.clone().jpeg({ quality: 82, progressive: true }).toBuffer();
    await Promise.all([
      fs.promises.writeFile(path.join(dir, `${base}.webp`), webpBuffer),
      fs.promises.writeFile(path.join(dir, `${base}.jpg`), jpgBuffer),
    ]);
    const meta = await sharp(webpBuffer).metadata();
    return NextResponse.json({
      url: `/uploads/knowledge/${base}.webp`,
      fallbackUrl: `/uploads/knowledge/${base}.jpg`,
      storageKey: `knowledge/${base}`,
      width: meta.width || validated.value.width,
      height: meta.height || validated.value.height,
      format: 'webp',
      sourceDimensions: { width: validated.value.width, height: validated.value.height },
      sourceFormat: validated.value.format,
    });
  } catch (error) {
    console.error('Knowledge image upload error:', error);
    return badRequest('Could not process image', 500);
  }
}
