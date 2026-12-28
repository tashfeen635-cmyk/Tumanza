/**
 * Single source of truth for the Aftabi Shilajit usage instructions
 * ("HOW TO USE SHILAJIT" for men and women, Dec 27, 2026 · @Tumanza).
 * Used by the Knowledge Library guide and the Shilajit product pages.
 */

export const SHILAJIT_USAGE_SLUG = 'how-to-use-shilajit-men-and-women';
export const SHILAJIT_USAGE_HREF = `/blog/${SHILAJIT_USAGE_SLUG}`;

export interface UsageTable {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface UsageCallout {
  tone: 'note' | 'warning' | 'evidence';
  title: string;
  text: string;
}

export const shilajitUsageTitle = 'Aftabi Shilajit usage guide for men and women';
export const shilajitUsageDate = 'Dec 27, 2026';
export const shilajitUsageAuthor = '@Tumanza';

export const shilajitBeforeYouStart: string[] = [
  'Start no earlier than 18, and use only purified, lab-tested shilajit. “Aftabi” (sun-dried) does not by itself prove it is free of heavy metals. See your own doctor first.',
  'Amounts below are for purified shilajit extract. The studies did not test Aftabi resin specifically, so follow the product label too. The timing, water or milk, and amounts for unstudied ages are cautious guidance, not trial-proven rules.',
];

export const shilajitMenTable: UsageTable = {
  caption: 'Men: amounts by age',
  headers: ['Age', 'Daily amount', 'How to take', 'Evidence'],
  rows: [
    ['Under 18', 'Do not use', 'Not applicable', 'No safety data'],
    [
      '18–44',
      '500 mg once',
      'Fully dissolved in lukewarm water or milk, after breakfast',
      'Limited: 8-week trial of 500 or 1000 mg a day in active young men',
    ],
    ['45–55', '1000 mg twice (2000 mg total)', 'Morning and evening, after food', '90-day trial showed higher testosterone'],
    ['56+', '1000 mg once, only with doctor approval', 'After breakfast', 'Not established for this age'],
  ],
};

export const shilajitWomenTable: UsageTable = {
  caption: 'Women: amounts by age',
  headers: ['Age', 'Daily amount', 'How to take', 'Evidence'],
  rows: [
    ['Under 18', 'Do not use', 'Not applicable', 'No safety data'],
    [
      '18–44',
      '800 mg once, only with doctor approval',
      'Fully dissolved in lukewarm water or milk, after breakfast',
      'No proven dose for this group',
    ],
    [
      '45–65, after menopause',
      '1000 mg once or twice (1000–2000 mg total)',
      'After food',
      '48-week trial in women with low bone density (osteopenia)',
    ],
    ['66+', 'Only if your doctor advises', 'As directed', 'Not established'],
  ],
};

export const shilajitMedicalClearanceIntro =
  'Do not take it without a doctor’s clearance if you have:';

export const shilajitMedicalClearance: string[] = [
  'Pregnancy or breastfeeding (avoid completely)',
  'Iron overload (haemochromatosis)',
  'Gout or high uric acid',
  'Kidney, liver or heart disease',
  'Blood pressure medicine or blood thinners',
  'A hormone-sensitive cancer',
];

export const shilajitStopAndSeeDoctor =
  'Stop and see a doctor if you get a rash, itching, dizziness, a racing heart or stomach upset.';

export const shilajitEmergencyCare =
  'For breathing difficulty or swelling of the face or throat, go to emergency care immediately.';

export const shilajitSafetyCallout: UsageCallout = {
  tone: 'warning',
  title: 'Safety first',
  text: shilajitEmergencyCare,
};

export const shilajitBeforeYouStartCallout: UsageCallout = {
  tone: 'note',
  title: 'About “Aftabi” and product labels',
  text: '“Aftabi” (sun-dried) does not by itself prove a product is free of heavy metals. These amounts are for purified shilajit extract; always follow your product label and see your own doctor first.',
};
