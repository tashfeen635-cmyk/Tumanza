export interface ArticleSource {
  label: string;
  publisher: string;
  url: string;
  note: string;
}

import {
  SHILAJIT_USAGE_SLUG,
  shilajitBeforeYouStart,
  shilajitBeforeYouStartCallout,
  shilajitEmergencyCare,
  shilajitMedicalClearance,
  shilajitMedicalClearanceIntro,
  shilajitMenTable,
  shilajitSafetyCallout,
  shilajitStopAndSeeDoctor,
  shilajitWomenTable,
} from '@/lib/shilajit-usage';

export interface Article {
  slug: string;
  title: string;
  h1: string;
  description: string;
  excerpt: string;
  category: string;
  publishedAt: string;
  updatedAt: string;
  evidenceReviewedAt: string;
  readingTime: string;
  author: string;
  image: string;
  keywords: string[];
  keyTakeaways: string[];
  sections: {
    heading: string;
    paragraphs: string[];
    bullets?: string[];
    tables?: { caption: string; headers: string[]; rows: string[][] }[];
    callouts?: { tone: 'note' | 'warning' | 'evidence'; title: string; text: string }[];
  }[];
  faqs: { question: string; answer: string }[];
  sources: ArticleSource[];
}

export const articles: Article[] = [
  {
    slug: SHILAJIT_USAGE_SLUG,
    title: 'HOW TO USE SHILAJIT: Usage Guide for Men and Women',
    h1: 'Aftabi Shilajit usage guide for men and women',
    description:
      'Aftabi Shilajit usage guide for men and women: age-based daily amounts, how to dissolve it, who needs doctor clearance, and when to stop.',
    excerpt:
      'A practical, age-by-age guide to using purified Shilajit for men and women, with evidence notes, safety warnings and medical clearance advice.',
    category: 'Herbs & Supplements',
    publishedAt: '2026-12-27',
    updatedAt: '2026-12-27',
    evidenceReviewedAt: '2026-12-27',
    readingTime: '6 min',
    author: '@Tumanza',
    image: '/images/product-pack.jpg',
    keywords: [
      'how to use shilajit',
      'Aftabi Shilajit usage guide',
      'Shilajit dosage for men',
      'Shilajit dosage for women',
      'Shilajit for men and women',
      'Shilajit safety and doctor clearance',
    ],
    keyTakeaways: [
      'Start no earlier than 18, and use only purified, lab-tested shilajit; follow the product label too.',
      'Amounts are for purified shilajit extract, fully dissolved in lukewarm water or milk, after food.',
      'Pregnancy or breastfeeding, iron overload, gout, organ disease, certain medicines and hormone-sensitive cancer require medical clearance (avoid completely if pregnant or breastfeeding).',
      'Stop and see a doctor for rash, itching, dizziness, a racing heart or stomach upset; seek emergency care for breathing difficulty or face/throat swelling.',
    ],
    sections: [
      {
        heading: 'Before you start',
        paragraphs: shilajitBeforeYouStart,
        callouts: [shilajitBeforeYouStartCallout],
      },
      {
        heading: 'Men: amounts by age',
        paragraphs: [
          'Amounts below are for purified shilajit extract. Dissolve fully in lukewarm water or milk, and follow the product label as well.',
        ],
        tables: [shilajitMenTable],
      },
      {
        heading: 'Women: amounts by age',
        paragraphs: [
          'Amounts below are for purified shilajit extract. Dissolve fully in lukewarm water or milk, and follow the product label as well.',
        ],
        tables: [shilajitWomenTable],
      },
      {
        heading: 'Who needs medical clearance',
        paragraphs: [shilajitMedicalClearanceIntro],
        bullets: shilajitMedicalClearance,
      },
      {
        heading: 'When to stop and get medical help',
        paragraphs: [shilajitStopAndSeeDoctor, shilajitEmergencyCare],
        callouts: [shilajitSafetyCallout],
      },
    ],
    faqs: [
      {
        question: 'Can anyone under 18 use Shilajit?',
        answer: 'No. The guide says not to use Shilajit under 18 because there is no safety data for that age group.',
      },
      {
        question: 'Does “Aftabi” (sun-dried) guarantee Shilajit is free of heavy metals?',
        answer:
          'No. “Aftabi” by itself does not prove the resin is free of heavy metals. Use only purified, lab-tested shilajit and follow the product label.',
      },
      {
        question: 'Who should avoid Shilajit completely?',
        answer:
          'Avoid it completely if you are pregnant or breastfeeding. Do not take it without a doctor’s clearance if you have iron overload, gout or high uric acid, kidney, liver or heart disease, take blood pressure medicine or blood thinners, or have a hormone-sensitive cancer.',
      },
      {
        question: 'What should I do if I feel unwell after taking Shilajit?',
        answer:
          'Stop and see a doctor if you get a rash, itching, dizziness, a racing heart or stomach upset. For breathing difficulty or swelling of the face or throat, go to emergency care immediately.',
      },
    ],
    sources: [
      {
        label: 'Shilajit supplementation and fatigue-induced strength loss: randomized placebo-controlled trial',
        publisher: 'PubMed Central · Journal of the International Society of Sports Nutrition (2019)',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6364418/',
        note: '63 recreationally active men; 500 mg/day for 8 weeks.',
      },
      {
        label: 'Clinical evaluation of purified Shilajit on testosterone levels in healthy volunteers',
        publisher: 'PubMed · Andrologia (2016)',
        url: 'https://pubmed.ncbi.nlm.nih.gov/26395129/',
        note: 'Randomized, double-blind, placebo-controlled trial using 250 mg twice daily for 90 days in men aged 45–55.',
      },
      {
        label: 'Shilajit extract and bone mineral density in postmenopausal women with osteopenia',
        publisher: 'PubMed · Phytomedicine (2022)',
        url: 'https://pubmed.ncbi.nlm.nih.gov/35933897/',
        note: 'Randomized, double-blind, placebo-controlled trial in postmenopausal women with osteopenia.',
      },
      {
        label: 'Quantifying thallium in Shilajit and its supplements',
        publisher: 'PubMed Central · BMC Chemistry (2025)',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11743217/',
        note: 'Detected thallium in raw resin and supplements; supports the need for lab-tested purified products.',
      },
      {
        label: 'Using Dietary Supplements Wisely',
        publisher: 'NIH National Center for Complementary and Integrative Health',
        url: 'https://www.nccih.nih.gov/health/using-dietary-supplements-wisely',
        note: 'Explains supplement regulation, contamination risk, interactions and why to consult a healthcare professional.',
      },
    ],
  },
  {
    slug: 'shilajit-complete-guide-benefits-uses',
    title: 'Shilajit in Pakistan: Benefits, Uses, Dosage & Quality Guide',
    h1: 'Shilajit: The Complete Guide to Benefits, Uses & Quality in Pakistan',
    description:
      'An evidence-reviewed guide to Shilajit: what human trials show, typical studied doses, quality tests, contamination risks, and how to buy purified resin in Pakistan.',
    excerpt:
      'What does the research actually say about Shilajit? We review human trials, safety data, and purity testing so you can choose a purified resin with confidence.',
    category: 'Herbs & Supplements',
    publishedAt: '2026-11-15',
    updatedAt: '2026-11-18',
    evidenceReviewedAt: '2026-11-18',
    readingTime: '12 min',
    author: 'Tumanza Editorial Team',
    image: '/images/product-pack.jpg',
    keywords: [
      'Shilajit benefits Pakistan',
      'pure Shilajit resin',
      'how to use Shilajit',
      'Shilajit dosage',
      'Shilajit quality test',
      'Shilajit heavy metals',
      'evidence-based Shilajit',
    ],
    keyTakeaways: [
      'Shilajit is a mineral-organic resin rich in fulvic acid, dibenzo-alpha-pyrones, and trace minerals.',
      'Small human trials suggest possible benefits for fatigue resilience, hormonal markers, and bone health, but the evidence is still limited.',
      'Studied doses are usually 250-500 mg per day of a purified, standardized resin.',
      'Raw or poorly purified Shilajit may contain contaminants, including thallium and other heavy metals.',
      'Ask a healthcare professional before use if you take medicines, have a medical condition, or are pregnant or breastfeeding.',
    ],
    sections: [
      {
        heading: 'What is Shilajit?',
        paragraphs: [
          'Shilajit is a sticky resin that seeps from mountain rocks, especially across the Himalayan and Central Asian ranges. It forms over long periods as plant matter and minerals break down, producing a complex matrix of fulvic acid, humic substances, dibenzo-alpha-pyrones, amino acids, and trace elements.',
          'In Pakistan, Shilajit has a long traditional reputation as a vitality tonic. Modern research is more cautious: laboratory and animal studies are promising, but the number of well-designed human trials remains small. A 2014 safety and efficacy review in Phytotherapy Research reached the same conclusion, calling for larger studies with standardized products.',
        ],
      },
      {
        heading: 'What the human studies actually show',
        paragraphs: [
          'It helps to separate traditional claims from outcomes that have been measured in people. The strongest publicly available evidence is still modest in size, so results should be read as signals rather than final proof.',
        ],
        bullets: [
          'Muscle fatigue: A randomized, double-blind, placebo-controlled trial of 63 recreationally active men found that 500 mg per day of a purified Shilajit extract for 8 weeks reduced the loss of maximal strength after a fatiguing leg-extension protocol compared with placebo. The effect was most clear in the stronger subgroup, and the study was funded by the supplement manufacturer.',
          'Hormonal markers: A randomized, double-blind, placebo-controlled trial of healthy men aged 45-55 reported that 250 mg of purified Shilajit twice daily for 90 days increased total testosterone, free testosterone, and DHEAS compared with placebo. This does not mean Shilajit is a treatment for hormone disorders.',
          'Bone health: A randomized, double-blind, placebo-controlled trial in postmenopausal women with osteopenia found that a Shilajit extract helped preserve bone mineral density over 12 months, partly through effects on bone turnover, inflammation, and oxidative stress markers.',
        ],
      },
      {
        heading: 'Energy, fatigue and connective tissue',
        paragraphs: [
          'The fatigue findings are the most relevant to active people. In the University of Nebraska trial published in the Journal of the International Society of Sports Nutrition, researchers measured maximal voluntary isometric contraction before and after 100 maximal leg extensions. The 500 mg group lost less strength after the fatiguing task than the placebo group.',
          'The same study also measured hydroxyproline, an indirect marker of collagen turnover. In the stronger subgroup, the 500 mg group had lower baseline hydroxyproline after supplementation. The authors interpreted this as a possible connective-tissue effect, but they were careful to note the study only included young, healthy men and did not include eccentric exercise or a structured training programme.',
        ],
      },
      {
        heading: 'Hormonal and bone health evidence',
        paragraphs: [
          'The testosterone study used 250 mg twice daily for 90 days and measured total testosterone, free testosterone, DHEAS, LH, and FSH. LH and FSH remained well maintained. Because the trial was small and specific to men aged 45-55, it cannot be generalized to younger men, women, or people with endocrine conditions.',
          'The bone-health trial studied postmenopausal women with osteopenia, a group at increased risk of bone loss. Its findings are interesting, but Shilajit should not replace established bone-health care such as adequate calcium and vitamin D, resistance exercise, and medical follow-up.',
        ],
      },
      {
        heading: 'Quality, purity and contamination risk',
        paragraphs: [
          'This is the most important section for anyone buying Shilajit in Pakistan or online. Shilajit is not a standardized drug. Its composition varies by mountain, rock, season, and purification method. A 2025 study in BMC Chemistry measured thallium, a highly toxic trace metal, in raw Shilajit samples and commercial supplements. Some supplements contained more thallium per gram than the raw material, and the packages did not disclose heavy-metal testing.',
          'Other reviews have also flagged the risk of lead, arsenic, mercury, and microbial contamination in raw or poorly processed resin. This is why "raw" and "unprocessed" are not signs of superiority. A trustworthy product should be purified, lab-tested, and sold with a batch-specific certificate of analysis.',
        ],
        bullets: [
          'Look for testing of heavy metals: lead, arsenic, mercury, cadmium, and thallium.',
          'Check that the product states the amount of fulvic acid or uses a standardized extract.',
          'Avoid black powders or capsules with no batch number, no origin, and no lab report.',
          'Pure resin should dissolve fully in warm water or milk without gritty sediment.',
        ],
      },
      {
        heading: 'How to use Shilajit safely',
        paragraphs: [
          'In human studies, the most common purified-resin dose has been 250-500 mg per day. Traditional practice often uses a pea-sized amount dissolved in warm water or milk once daily. Start with the lower end, use it consistently for several weeks, and stop if you notice unwanted effects.',
          'Shilajit is not for everyone. Avoid it during pregnancy and breastfeeding unless a clinician advises otherwise. Speak to your doctor first if you take blood thinners, diabetes medicines, blood-pressure medicines, or hormone-related treatments, or if you have kidney disease, liver disease, gout, or an autoimmune condition.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Is Shilajit safe?',
        answer:
          'Purified, tested Shilajit has been tolerated in short-term human studies, but raw or contaminated products can be risky. Long-term safety data in humans are still limited, so product quality and medical guidance matter.',
      },
      {
        question: 'What is the studied dose of Shilajit?',
        answer:
          'Human trials commonly use 250-500 mg per day of a purified, standardized extract. A pea-sized resin portion is a practical traditional approximation, but a lab-tested product with clear dosing is preferable.',
      },
      {
        question: 'Can women take Shilajit?',
        answer:
          'A published trial studied postmenopausal women with osteopenia, but that does not establish safety or benefit for all women. Pregnant or breastfeeding women should avoid Shilajit unless advised by a healthcare professional.',
      },
      {
        question: 'How do I know if Shilajit is pure?',
        answer:
          'Pure resin dissolves completely in warm liquid without hard sediment and has a distinct earthy smell. The only reliable check, however, is a batch-specific lab report for heavy metals, microbes, and marker compounds.',
      },
      {
        question: 'How quickly does Shilajit work?',
        answer:
          'Trials reporting benefits generally ran for 8 weeks to 12 months, depending on the outcome. Short-term use is not the same as long-term safety or sustained benefit.',
      },
    ],
    sources: [
      {
        label: 'Shilajit supplementation and fatigue-induced strength loss: randomized placebo-controlled trial',
        publisher: 'PubMed Central · Journal of the International Society of Sports Nutrition (2019)',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6364418/',
        note: '63 recreationally active men; 500 mg/day for 8 weeks reduced post-fatigue strength loss in the stronger subgroup.',
      },
      {
        label: 'Clinical evaluation of purified Shilajit on testosterone levels in healthy volunteers',
        publisher: 'PubMed · Andrologia (2016)',
        url: 'https://pubmed.ncbi.nlm.nih.gov/26395129/',
        note: 'Randomized, double-blind, placebo-controlled trial using 250 mg twice daily for 90 days in men aged 45-55.',
      },
      {
        label: 'Shilajit extract and bone mineral density in postmenopausal women with osteopenia',
        publisher: 'PubMed · Phytomedicine (2022)',
        url: 'https://pubmed.ncbi.nlm.nih.gov/35933897/',
        note: 'Randomized, double-blind, placebo-controlled trial reporting bone-density support over 12 months.',
      },
      {
        label: 'Quantifying thallium in Shilajit and its supplements',
        publisher: 'PubMed Central · BMC Chemistry (2025)',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11743217/',
        note: 'Detected thallium in raw resin and supplements; calls for standardized testing and transparent labelling.',
      },
      {
        label: 'Safety and efficacy of shilajit (mumie, moomiyo)',
        publisher: 'PubMed · Phytotherapy Research (2014)',
        url: 'https://pubmed.ncbi.nlm.nih.gov/23733436/',
        note: 'Peer-reviewed review summarizing antioxidant, adaptogenic, and safety evidence and highlighting research gaps.',
      },
      {
        label: 'Using Dietary Supplements Wisely',
        publisher: 'NIH National Center for Complementary and Integrative Health',
        url: 'https://www.nccih.nih.gov/health/using-dietary-supplements-wisely',
        note: 'Explains supplement regulation, contamination risk, interactions, and why "natural" does not always mean safe.',
      },
    ],
  },
  {
    slug: 'tumuru-tea-benefits-brewing',
    title: 'Tumuru (Wild Thyme) Tea: Benefits, Brewing & Buying Guide',
    h1: 'Tumuru (Wild Thyme) Tea: The Hidden Gem of Gilgit-Baltistan',
    description:
      'An evidence-reviewed guide to Tumuru tea: what wild thyme research shows, how to brew it, traditional uses, safety notes, and how to buy clean, aromatic herbs.',
    excerpt:
      'Tumuru is a fragrant wild thyme from Gilgit-Baltistan. Explore the research, traditional uses, brewing method, and quality checks in one practical guide.',
    category: 'Teas',
    publishedAt: '2026-11-15',
    updatedAt: '2026-11-18',
    evidenceReviewedAt: '2026-11-18',
    readingTime: '9 min',
    author: 'Tumanza Editorial Team',
    image: '/images/showcase.png',
    keywords: [
      'Tumuru tea benefits',
      'wild thyme Pakistan',
      'Gilgit-Baltistan tea',
      'how to brew Tumuru',
      'Thymus serpyllum research',
      'caffeine-free herbal tea',
      'evidence-based herbal tea',
    ],
    keyTakeaways: [
      'Tumuru is a wild thyme herb harvested in the high-altitude regions of Gilgit-Baltistan.',
      'It is a true herbal infusion, naturally free of the caffeine found in green and black tea.',
      'Research on wild thyme suggests antioxidant, anti-inflammatory, and digestive potential, though strong human trials are still limited.',
      'A 2026 randomized trial found a standardized wild thyme extract reduced self-reported gastrointestinal discomfort over 8 weeks.',
      'Buy from suppliers who test for heavy metals and pesticides, because herbal teas can accumulate contaminants.',
    ],
    sections: [
      {
        heading: 'What is Tumuru Tea?',
        paragraphs: [
          'Tumuru tea is an infusion made from the aerial parts of a wild thyme herb associated with the mountains of Gilgit-Baltistan. It is not made from Camellia sinensis, the plant behind green, black, and oolong tea, so it is naturally caffeine-free.',
          'A 2024 peer-reviewed review of Thymus serpyllum, or wild thyme, describes a long tradition of culinary, aromatic, and medicinal use across Eurasia. The plant contains volatile compounds such as thymol and carvacrol, plus non-volatile phenolic acids including rosmarinic, salvianolic, and caffeic acids, and flavonoids such as luteolin and apigenin derivatives.',
        ],
      },
      {
        heading: 'What modern research suggests',
        paragraphs: [
          'The evidence is promising but uneven. Much of it comes from laboratory and animal work, and the authors of the 2024 review specifically call for better-designed clinical trials using well-characterized plant material.',
        ],
        bullets: [
          'Digestive comfort: A multicenter, randomized, placebo-controlled 2026 trial gave 178 adults with persistent gastrointestinal discomfort either a standardized wild thyme extract or placebo for 8 weeks. The extract group reported greater improvement in overall symptom burden and quality of life, with no product-related adverse events reported.',
          'Antioxidant activity: Laboratory studies repeatedly show that thyme and wild thyme infusions scavenge free radicals and protect LDL particles from oxidation in vitro. This supports the plant’s polyphenol content, but it does not prove the same effect in humans.',
          'Traditional respiratory use: The European Medicines Agency recognizes thyme preparations for productive cough associated with colds, based on long-standing use rather than strong clinical-trial evidence.',
        ],
      },
      {
        heading: 'Traditional use and the EMA position',
        paragraphs: [
          'In local practice, Tumuru is brewed for comfort during cold weather, after heavy meals, and when the throat feels irritated. The European Medicines Agency’s Committee on Herbal Medicinal Products reached a cautious conclusion about related thyme preparations: they may be used for productive cough associated with colds on the basis of traditional use, with symptoms lasting longer than one week warranting medical advice.',
          'This distinction matters. Traditional use can support plausible, low-risk use, but it is not the same as proof that a herb treats a disease.',
        ],
      },
      {
        heading: 'How to brew Tumuru tea',
        paragraphs: [
          'Because the aroma comes from delicate volatile compounds, the goal is to extract flavour without aggressively boiling the herb for a long time.',
        ],
        bullets: [
          'Use 1-2 teaspoons of dried Tumuru per cup of water.',
          'Heat water until it is just off the boil, around 90-95°C.',
          'Pour over the herb, cover, and steep for 5-7 minutes.',
          'Strain and drink warm. Add honey or lemon if desired.',
          'For a stronger infusion, increase the steeping time rather than the number of cups per day.',
        ],
      },
      {
        heading: 'Buying and storing Tumuru',
        paragraphs: [
          'A good Tumuru tea smells clean, herbal, and slightly warm or peppery, with visible dried leaves and flowering tops rather than dust. Store it in an airtight, dark container away from heat and sunlight, and use it within 6-12 months for the best aroma.',
          'A systematic review of herbal teas found that they can contain essential and toxic metals, and that contamination risk depends heavily on growing conditions and processing. Choose a supplier who can provide sourcing details and third-party testing for heavy metals and pesticides.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Does Tumuru tea contain caffeine?',
        answer:
          'No. Tumuru is a thyme herb, not Camellia sinensis, so a pure Tumuru infusion is naturally caffeine-free and can be enjoyed in the evening.',
      },
      {
        question: 'Is Tumuru tea the same as common thyme tea?',
        answer:
          'They are close relatives and share many aromatic compounds, but Tumuru is a wild thyme associated with the northern mountains of Pakistan. Its exact species and flavour can vary by harvest area.',
      },
      {
        question: 'Can I drink Tumuru tea every day?',
        answer:
          'Many people enjoy herbal infusions daily, but clinical safety data for concentrated wild thyme extracts are still limited. Use moderate strength, rotate herbs, and ask a clinician if you take medicines or have a chronic condition.',
      },
      {
        question: 'Who should avoid Tumuru tea?',
        answer:
          'Avoid thyme products if you are allergic to thyme or other Lamiaceae herbs such as mint, basil, sage, or oregano. Pregnant and breastfeeding women should seek medical advice before using concentrated thyme extracts.',
      },
      {
        question: 'What does Tumuru tea taste like?',
        answer:
          'Expect a warm, earthy, slightly peppery herbal flavour with a clean aromatic finish. A shorter steep gives a gentler cup; a covered 7-minute steep gives a fuller infusion.',
      },
    ],
    sources: [
      {
        label: 'Wild thyme (Thymus serpyllum L.): a review of current evidence',
        publisher: 'PubMed · peer-reviewed review (2024)',
        url: 'https://pubmed.ncbi.nlm.nih.gov/38846542/',
        note: 'Summarizes phytochemistry, traditional use, preclinical findings, limited clinical evidence, and safety.',
      },
      {
        label: 'Wild thyme extract and gastrointestinal symptoms: multicenter randomized placebo-controlled trial',
        publisher: 'PubMed · Medical Sciences (2026)',
        url: 'https://pubmed.ncbi.nlm.nih.gov/42930530/',
        note: '178 adults; 8 weeks of standardized wild thyme extract improved self-reported GI symptom burden and was well tolerated.',
      },
      {
        label: 'Thymi herba — herbal medicinal product',
        publisher: 'European Medicines Agency',
        url: 'https://www.ema.europa.eu/en/medicines/herbal/thymi-herba',
        note: 'HMPC conclusion on thyme preparations for productive cough associated with colds, based on long-standing use.',
      },
      {
        label: 'Essential oils and aqueous tea infusions of thyme and wild thyme on LDL oxidation',
        publisher: 'PubMed · International Journal of Food Sciences and Nutrition (2007)',
        url: 'https://pubmed.ncbi.nlm.nih.gov/17469764/',
        note: 'In vitro evidence that polyphenol-rich infusions can protect LDL from oxidation; not a human outcome trial.',
      },
      {
        label: 'Essential and toxic metals in herbal teas: a systematic review',
        publisher: 'PubMed · Biological Trace Element Research (2024)',
        url: 'https://pubmed.ncbi.nlm.nih.gov/37198356/',
        note: 'Reviews contamination risk across common herbal teas and highlights the importance of sourcing quality.',
      },
      {
        label: 'Using Dietary Supplements Wisely',
        publisher: 'NIH National Center for Complementary and Integrative Health',
        url: 'https://www.nccih.nih.gov/health/using-dietary-supplements-wisely',
        note: 'Explains supplement regulation, contamination, interactions, and label accuracy concerns.',
      },
    ],
  },
];
