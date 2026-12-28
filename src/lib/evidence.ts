import type { EvidenceLevel } from '@/lib/article-validation';

/** Plain-language limitations shown beside evidence labels (docs/blog-plan.md Section 8.2). */
export const EVIDENCE_LIMITATIONS: Record<EvidenceLevel, string> = {
  'Traditional use':
    'Long-standing culinary or traditional practice; not proof of clinical efficacy.',
  'Laboratory research':
    'In vitro or chemical analysis; does not demonstrate an effect in humans.',
  'Animal research':
    'Non-human studies; dose and metabolism may not translate to humans.',
  'Human clinical research':
    'Controlled human research; small or single trials are signals, not proof, and apply to the studied population and product form only.',
};

/** Required editorial guidance when dose evidence is insufficient (docs/blog-plan.md Section 8.3). */
export const INSUFFICIENT_DOSE_GUIDANCE =
  'No established safe dose can be recommended from the available evidence. Consult a qualified healthcare professional.';

export function evidenceLabelClass(level: EvidenceLevel): string {
  switch (level) {
    case 'Human clinical research':
      return 'is-human';
    case 'Animal research':
      return 'is-animal';
    case 'Laboratory research':
      return 'is-lab';
    default:
      return 'is-traditional';
  }
}
