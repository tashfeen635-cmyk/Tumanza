import mongoose, { Schema } from 'mongoose';
import type { Document, Model } from 'mongoose';
import {
  CONTRIBUTOR_ROLES,
  cleanArticleString,
  isValidArticleImageUrl,
  isValidHttpUrl,
  ARTICLE_LIMITS,
} from '@/lib/article-validation';
import type { ContributorRole } from '@/lib/article-validation';

export interface IContributor extends Document {
  name: string;
  slug: string;
  biography: string;
  profileImage: string;
  credentials: string[];
  role: ContributorRole;
  profileUrl: string;
  verified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const contributorSchema = new Schema<IContributor>(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, lowercase: true, trim: true, maxlength: ARTICLE_LIMITS.slug },
    biography: { type: String, default: '', maxlength: 3000 },
    profileImage: { type: String, default: '', maxlength: ARTICLE_LIMITS.url },
    credentials: { type: [String], default: [] },
    role: { type: String, enum: CONTRIBUTOR_ROLES, default: 'Author' },
    profileUrl: { type: String, default: '', maxlength: ARTICLE_LIMITS.url },
    verified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

contributorSchema.path('profileImage').validate(function (value: string) {
  return !value || isValidArticleImageUrl(value);
}, 'Invalid contributor profile image URL');

contributorSchema.path('profileUrl').validate(function (value: string) {
  return !value || isValidHttpUrl(value);
}, 'Invalid contributor profile URL');

contributorSchema.index({ slug: 1 }, { unique: true });
contributorSchema.index({ role: 1, verified: 1 });

export function normalizeContributorInput(body: any) {
  const credentials = Array.isArray(body?.credentials)
    ? body.credentials
        .filter((item: unknown): item is string => typeof item === 'string')
        .map((item: string) => cleanArticleString(item, 200))
        .filter(Boolean)
        .slice(0, 20)
    : [];

  return {
    name: cleanArticleString(body?.name, 160),
    slug: cleanArticleString(body?.slug, ARTICLE_LIMITS.slug).toLowerCase(),
    biography: cleanArticleString(body?.biography, 3000),
    profileImage: cleanArticleString(body?.profileImage, ARTICLE_LIMITS.url),
    credentials,
    role: CONTRIBUTOR_ROLES.includes(body?.role) ? (body.role as ContributorRole) : 'Author',
    profileUrl: cleanArticleString(body?.profileUrl, ARTICLE_LIMITS.url),
    verified: body?.verified === true,
  };
}

export const Contributor: Model<IContributor> =
  (mongoose.models.Contributor as Model<IContributor>) ||
  mongoose.model<IContributor>('Contributor', contributorSchema);
