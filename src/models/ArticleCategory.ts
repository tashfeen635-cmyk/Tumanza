import mongoose, { Schema } from 'mongoose';
import type { Document, Model } from 'mongoose';
import { cleanArticleString, isValidArticleImageUrl, ARTICLE_LIMITS } from '@/lib/article-validation';
import { isSafeCanonicalPath } from '@/lib/article-urls';

export interface IArticleCategoryImage {
  url: string;
  alt: string;
  caption: string;
  source: string;
  licence: string;
  width: number | null;
  height: number | null;
  format: string;
}

export interface IArticleCategorySeo {
  metaTitle: string;
  metaDescription: string;
  canonical: string;
  ogImage: string;
}

export interface IArticleCategory extends Document {
  name: string;
  slug: string;
  description: string;
  image: IArticleCategoryImage | null;
  seo: IArticleCategorySeo;
  parentId: mongoose.Types.ObjectId | null;
  displayOrder: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const categoryImageSchema = new Schema<IArticleCategoryImage>(
  {
    url: { type: String, required: true, maxlength: ARTICLE_LIMITS.url },
    alt: { type: String, default: '', maxlength: ARTICLE_LIMITS.alt },
    caption: { type: String, default: '', maxlength: ARTICLE_LIMITS.caption },
    source: { type: String, default: '', maxlength: ARTICLE_LIMITS.source },
    licence: { type: String, default: '', maxlength: ARTICLE_LIMITS.licence },
    width: { type: Number, default: null, min: 1 },
    height: { type: Number, default: null, min: 1 },
    format: { type: String, default: '', maxlength: 20 },
  },
  { _id: false }
);

const categorySeoSchema = new Schema<IArticleCategorySeo>(
  {
    metaTitle: { type: String, default: '', maxlength: ARTICLE_LIMITS.metaTitle },
    metaDescription: { type: String, default: '', maxlength: ARTICLE_LIMITS.metaDescription },
    canonical: { type: String, default: '', maxlength: ARTICLE_LIMITS.url },
    ogImage: { type: String, default: '', maxlength: ARTICLE_LIMITS.url },
  },
  { _id: false }
);

const articleCategorySchema = new Schema<IArticleCategory>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, lowercase: true, trim: true, maxlength: ARTICLE_LIMITS.slug },
    description: { type: String, default: '', maxlength: 3000 },
    image: { type: categoryImageSchema, default: null },
    seo: { type: categorySeoSchema, default: () => ({}) },
    parentId: { type: Schema.Types.ObjectId, ref: 'ArticleCategory', default: null },
    displayOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

articleCategorySchema.path('image').validate(function (value: IArticleCategoryImage | null) {
  return !value || isValidArticleImageUrl(value.url);
}, 'Invalid category image URL');

articleCategorySchema.index({ slug: 1 }, { unique: true });
articleCategorySchema.index({ active: 1, displayOrder: 1 });

export function normalizeArticleCategoryInput(body: any) {
  const rawImage = body?.image;
  let image: IArticleCategoryImage | null = null;
  if (rawImage && typeof rawImage === 'object' && isValidArticleImageUrl(cleanArticleString(rawImage.url, ARTICLE_LIMITS.url))) {
    image = {
      url: cleanArticleString(rawImage.url, ARTICLE_LIMITS.url),
      alt: cleanArticleString(rawImage.alt, ARTICLE_LIMITS.alt),
      caption: cleanArticleString(rawImage.caption, ARTICLE_LIMITS.caption),
      source: cleanArticleString(rawImage.source, ARTICLE_LIMITS.source),
      licence: cleanArticleString(rawImage.licence, ARTICLE_LIMITS.licence),
      width: Number.isFinite(Number(rawImage.width)) && Number(rawImage.width) > 0 ? Math.floor(Number(rawImage.width)) : null,
      height: Number.isFinite(Number(rawImage.height)) && Number(rawImage.height) > 0 ? Math.floor(Number(rawImage.height)) : null,
      format: cleanArticleString(rawImage.format, 20),
    };
  }

  return {
    name: cleanArticleString(body?.name, 120),
    slug: cleanArticleString(body?.slug, ARTICLE_LIMITS.slug).toLowerCase(),
    description: cleanArticleString(body?.description, 3000),
    image,
    seo: {
      metaTitle: cleanArticleString(body?.seo?.metaTitle, ARTICLE_LIMITS.metaTitle),
      metaDescription: cleanArticleString(body?.seo?.metaDescription, ARTICLE_LIMITS.metaDescription),
      canonical: (() => {
        const canonical = cleanArticleString(body?.seo?.canonical, ARTICLE_LIMITS.url);
        return isSafeCanonicalPath(canonical) ? canonical : '';
      })(),
      ogImage: (() => {
        const ogImage = cleanArticleString(body?.seo?.ogImage, ARTICLE_LIMITS.url);
        return !ogImage || isValidArticleImageUrl(ogImage) ? ogImage : '';
      })(),
    },
    parentId:
      typeof body?.parentId === 'string' && mongoose.isValidObjectId(body.parentId)
        ? body.parentId
        : null,
    displayOrder: Number.isFinite(Number(body?.displayOrder)) ? Math.floor(Number(body.displayOrder)) : 0,
    active: body?.active !== false,
  };
}

export const ArticleCategory: Model<IArticleCategory> =
  (mongoose.models.ArticleCategory as Model<IArticleCategory>) ||
  mongoose.model<IArticleCategory>('ArticleCategory', articleCategorySchema);
