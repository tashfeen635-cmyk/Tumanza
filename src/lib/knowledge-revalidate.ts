import { revalidatePath, revalidateTag } from 'next/cache';
import { categoryHref } from '@/lib/article-urls';

export const KNOWLEDGE_CACHE_TAG = 'knowledge-articles';

/** Invalidate public Knowledge Library surfaces after a verified status change. */
export function revalidateKnowledge(article?: { slug?: string; categorySlug?: string }): void {
  revalidateTag(KNOWLEDGE_CACHE_TAG, 'max');
  revalidatePath('/blog');
  if (article?.categorySlug) revalidatePath(categoryHref(article.categorySlug));
  revalidatePath('/blog/category/[slug]', 'page');
  if (article?.slug) {
    revalidatePath(`/blog/${article.slug}`);
    revalidatePath('/blog/[slug]', 'page');
  }
  revalidatePath('/sitemap.xml');
}

/** Never fail a committed DB status change because cache invalidation failed. */
export function safeRevalidateKnowledge(article?: { slug?: string; categorySlug?: string }): boolean {
  try {
    revalidateKnowledge(article);
    return true;
  } catch (error) {
    console.error('[Knowledge] Cache revalidation failed:', error);
    return false;
  }
}
