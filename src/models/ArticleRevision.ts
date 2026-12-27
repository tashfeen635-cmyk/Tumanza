import mongoose, { Schema } from 'mongoose';
import type { Document, Model } from 'mongoose';
import {
  ARTICLE_LIMITS,
  ARTICLE_STATUSES,
  cleanArticleString,
} from '@/lib/article-validation';
import type { ArticleStatus } from '@/lib/article-validation';

export interface IArticleRevision extends Document {
  articleId: mongoose.Types.ObjectId;
  version: number;
  status: ArticleStatus;
  snapshot: Record<string, unknown>;
  actor: string;
  note: string;
  createdAt: Date;
}

const articleRevisionSchema = new Schema<IArticleRevision>(
  {
    articleId: { type: Schema.Types.ObjectId, ref: 'Article', required: true },
    version: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ARTICLE_STATUSES, required: true },
    snapshot: { type: Schema.Types.Mixed, required: true },
    actor: { type: String, default: '', maxlength: 120 },
    note: { type: String, default: '', maxlength: ARTICLE_LIMITS.shortText },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

articleRevisionSchema.index({ articleId: 1, version: 1 }, { unique: true });
articleRevisionSchema.index({ articleId: 1, createdAt: -1 });

export function normalizeArticleRevisionInput(body: any) {
  return {
    status: ARTICLE_STATUSES.includes(body?.status) ? (body.status as ArticleStatus) : 'Draft',
    actor: cleanArticleString(body?.actor, 120),
    note: cleanArticleString(body?.note, ARTICLE_LIMITS.shortText),
  };
}

export const ArticleRevision: Model<IArticleRevision> =
  (mongoose.models.ArticleRevision as Model<IArticleRevision>) ||
  mongoose.model<IArticleRevision>('ArticleRevision', articleRevisionSchema);
