import heroStudioImg from './assets/images/hero_agency_studio_1797874509889.jpg';
import videoProductionImg from './assets/images/portfolio_video_production_1797874508634.jpg';
import brandIdentityImg from './assets/images/portfolio_brand_identity_1797874508472.jpg';
import webEcommerceImg from './assets/images/portfolio_web_ecommerce_1797874510952.jpg';
import aiAutomationImg from './assets/images/portfolio_ai_automation_1797874509940.jpg';
import aboutWorkspaceImg from './assets/images/about_creative_workspace_1797874509748.jpg';

export const MEDIA = {
  heroStudio: heroStudioImg,
  aboutWorkspace: aboutWorkspaceImg,
} as const;

export type ServiceId =
  | 'video-production'
  | 'digital-marketing'
  | 'social-media'
  | 'branding-design'
  | 'website-development'
  | 'ai-automation'
  | 'ecommerce';

export interface ServiceItem {
  id: ServiceId;
  index: string;
  title: string;
  shortLabel: string;
  summary: string;
  deliverables: string[];
  featured?: boolean;
  iconSvg: string;
}

export type PortfolioCategory = 'all' | 'video-brand' | 'web-commerce' | 'marketing-ai';

export interface PortfolioStudy {
  id: string;
  title: string;
  discipline: string;
  category: Exclude<PortfolioCategory, 'all'>;
  serviceId: ServiceId;
  summary: string;
  challenge: string;
  approach: string;
  deliverables: string[];
  tools: string[];
  image?: string;
  imageAlt: string;
  graphicType?: 'marketing' | 'social';
  studyNote: string;
}

export interface ProcessStep {
  index: string;
  title: string;
  description: string;
}

export interface ReviewCriteria {
  title: string;
  description: string;
}

export const SERVICES: ServiceItem[] = [
  {
    id: 'video-production',
    index: '01',
    title: 'Video Editing & Production',
    shortLabel: 'Video Editing & Production',
    summary:
      'Commercial cuts, product films, documentary edits, motion graphics, and platform-native vertical reels shaped for clarity and pacing.',
    deliverables: [
      'Brand & commercial film editing',
      'Color grading and sound mixing',
      'Short-form reels and ad variations',
      'Titles, captions, and motion graphics',
    ],
    featured: true,
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="14" height="14" rx="2"/><path d="m16.5 10 5-3v10l-5-3"/></svg>`,
  },
  {
    id: 'website-development',
    index: '02',
    title: 'Website Development',
    shortLabel: 'Website Development',
    summary:
      'Fast, accessible, mobile-first websites engineered with clean semantic markup, technical SEO foundations, and effortless maintenance.',
    deliverables: [
      'Custom responsive marketing websites',
      'Performance & Core Web Vitals optimization',
      'Structured SEO and schema markup',
      'CMS setup and static deployment handoff',
    ],
    featured: true,
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  },
  {
    id: 'digital-marketing',
    index: '03',
    title: 'Digital Marketing',
    shortLabel: 'Digital Marketing',
    summary:
      'Structured acquisition campaigns across search, paid social, and email funnels with transparent reporting tied to real inquiries.',
    deliverables: [
      'Search & paid social campaign setup',
      'Conversion-focused landing pages',
      'On-page SEO and content planning',
      'Clear monthly attribution reporting',
    ],
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/></svg>`,
  },
  {
    id: 'social-media',
    index: '04',
    title: 'Social Media Management',
    shortLabel: 'Social Media Management',
    summary:
      'Consistent editorial calendars, short-form creative direction, and thoughtful audience engagement tailored to each platform.',
    deliverables: [
      'Monthly content strategy and calendars',
      'Platform-native carousels and reels',
      'Copywriting and publishing workflows',
      'Community moderation guidelines',
    ],
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  },
  {
    id: 'branding-design',
    index: '05',
    title: 'Branding & Graphic Design',
    shortLabel: 'Branding & Graphic Design',
    summary:
      'Distinct visual identity systems, typography guidelines, pitch decks, and print-ready assets built to hold together everywhere.',
    deliverables: [
      'Logo systems and usage guidelines',
      'Color, type, and layout systems',
      'Pitch decks and sales collateral',
      'Packaging and print-ready templates',
    ],
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  },
  {
    id: 'ai-automation',
    index: '06',
    title: 'AI Automation Solutions',
    shortLabel: 'AI Automation Solutions',
    summary:
      'Practical workflow automations that eliminate repetitive manual tasks across lead intake, support routing, reporting, and operations.',
    deliverables: [
      'Lead qualification and CRM routing',
      'Internal document and inbox workflows',
      'Custom assistant integration planning',
      'Documentation and staff handoff training',
    ],
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v2M15 2v2M9 20v2M15 20v2M2 9h2M2 15h2M20 9h2M20 15h2"/></svg>`,
  },
  {
    id: 'ecommerce',
    index: '07',
    title: 'E-commerce Solutions',
    shortLabel: 'E-commerce Solutions',
    summary:
      'Streamlined online storefronts focused on clear product storytelling, frictionless checkout flows, and scalable catalog operations.',
    deliverables: [
      'Storefront design and catalog architecture',
      'Product photography direction & copy',
      'Checkout, shipping, and tax setup',
      'Retention email flow templates',
    ],
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
  },
];

export const PORTFOLIO_STUDIES: PortfolioStudy[] = [
  {
    id: 'cinema-grading-suite',
    title: 'Editorial Product Film System',
    discipline: 'Video Editing & Production',
    category: 'video-brand',
    serviceId: 'video-production',
    summary:
      'A modular post-production workflow that turns one studio shoot into a flagship brand film, ad cutdowns, and vertical social chapters.',
    challenge:
      'Many international launches film high-value footage once, then struggle to adapt it consistently across websites, paid social, and sales decks.',
    approach:
      'We structure the edit around reusable narrative blocks, calibrated color LUTs, clean sound design, and aspect-ratio templates (16:9, 4:5, 9:16).',
    deliverables: [
      'Primary 90-second launch film edit',
      'Six 15-to-30-second ad variations',
      'Consistent color grade and audio master',
      'Subtitle files in multiple languages',
    ],
    tools: ['DaVinci Resolve', 'Premiere Pro', 'After Effects'],
    image: videoProductionImg,
    imageAlt: 'Color grading suite monitor displaying moody landscape footage',
    studyNote: 'Concept study illustrating our production capability',
  },
  {
    id: 'monolith-identity',
    title: 'Tactile Brand Identity Kit',
    discipline: 'Branding & Graphic Design',
    category: 'video-brand',
    serviceId: 'branding-design',
    summary:
      'A disciplined dark-and-emerald visual system spanning stationery, embossed print collateral, digital typography, and presentation templates.',
    challenge:
      'Growing service companies often outgrow ad-hoc visuals and need a coherent identity that feels grounded on both paper and screen.',
    approach:
      'Starting from typography hierarchy and a strict neutral-to-accent palette, we build modular layout grids and documented print/digital specifications.',
    deliverables: [
      'Primary mark and monochrome lockups',
      'Print-ready stationery and packaging files',
      'Digital brand book and color specifications',
      'Editable presentation and proposal decks',
    ],
    tools: ['Figma', 'Illustrator', 'InDesign'],
    image: brandIdentityImg,
    imageAlt: 'Minimalist matte black stationery with emerald foil edges on stone',
    studyNote: 'Concept study illustrating our design capability',
  },
  {
    id: 'commerce-storefront',
    title: 'Minimalist Flagship Storefront',
    discipline: 'Website & E-commerce',
    category: 'web-commerce',
    serviceId: 'ecommerce',
    summary:
      'A fast, editorial product catalog and responsive web storefront structured for intuitive browsing, transparent pricing, and clean mobile checkout.',
    challenge:
      'Cluttered e-commerce templates slow down mobile buyers and distract from the craft and specifications of the product itself.',
    approach:
      'We pair clear typographic hierarchy with lightweight static-first front-end architecture, structured metadata, and streamlined cart interactions.',
    deliverables: [
      'Responsive homepage and collection templates',
      'Product detail layouts with clear specs',
      'Mobile-first navigation and cart flow',
      'Technical SEO and accessibility checks',
    ],
    tools: ['HTML & CSS', 'JavaScript', 'Shopify / WooCommerce'],
    image: webEcommerceImg,
    imageAlt: 'Matte black laptop showing a dark minimalist storefront interface',
    studyNote: 'Concept study illustrating our web and commerce capability',
  },
  {
    id: 'workflow-orchestration',
    title: 'Automated Lead & Ops Pipeline',
    discipline: 'AI Automation Solutions',
    category: 'marketing-ai',
    serviceId: 'ai-automation',
    summary:
      'An end-to-end automation blueprint connecting website inquiries to structured qualification notes, calendar scheduling, and internal team alerts.',
    challenge:
      'Manual copy-pasting between inboxes, spreadsheets, and chat tools slows down response times and lets qualified inquiries slip through.',
    approach:
      'We map existing workflows first, automate repetitive triage and formatting steps with human-in-the-loop review, and document every rule clearly.',
    deliverables: [
      'Workflow audit and automation blueprint',
      'Form-to-CRM intake and tagging setup',
      'Automated summary and follow-up drafts',
      'Fallback handling and team handoff guide',
    ],
    tools: ['Make / n8n', 'CRM APIs', 'Structured LLM Prompts'],
    image: aiAutomationImg,
    imageAlt: 'Stacked smoked glass prisms with subtle refracted emerald light lines',
    studyNote: 'Concept study illustrating our automation capability',
  },
  {
    id: 'search-campaign-architecture',
    title: 'Cross-Channel Acquisition Plan',
    discipline: 'Digital Marketing',
    category: 'marketing-ai',
    serviceId: 'digital-marketing',
    summary:
      'A structured paid search, landing page, and SEO roadmap designed to separate discovery traffic from high-intent buyer inquiries.',
    challenge:
      'Uncoordinated ad campaigns often mix broad awareness queries with conversion budgets, making it difficult to evaluate what actually drives leads.',
    approach:
      'We align ad copy, dedicated landing pages, and clean event tracking around clear business goals before scaling any single channel.',
    deliverables: [
      'Channel architecture and keyword taxonomy',
      'Dedicated conversion landing page specs',
      'Analytics event and UTM tracking plan',
      'Monthly review checklist and reporting template',
    ],
    tools: ['Search Ads', 'GA4', 'Search Console'],
    imageAlt: 'Structured campaign architecture diagram showing search, landing page, and inquiry flow',
    graphicType: 'marketing',
    studyNote: 'Concept study illustrating our marketing capability',
  },
  {
    id: 'editorial-social-calendar',
    title: 'Multi-Platform Content Cadence',
    discipline: 'Social Media Management',
    category: 'video-brand',
    serviceId: 'social-media',
    summary:
      'A repeatable editorial framework balancing educational carousels, behind-the-scenes short-form video, and timely founder commentary.',
    challenge:
      'Posting reactively leads to inconsistent visual identity and uneven publishing frequency across LinkedIn, Instagram, and YouTube Shorts.',
    approach:
      'We organize monthly themes into pillar assets that adapt natively to each platform, cutting production friction while preserving brand tone.',
    deliverables: [
      'Content pillar matrix and voice guide',
      'Reusable carousel and short-form templates',
      'Monthly scheduling and approval tracker',
      'Plain-language engagement reporting',
    ],
    tools: ['Figma', 'Notion', 'Native Studio Schedulers'],
    imageAlt: 'Editorial social calendar grid illustrating balanced weekly content pillars',
    graphicType: 'social',
    studyNote: 'Concept study illustrating our social media capability',
  },
];

export const PROCESS_STEPS: ProcessStep[] = [
  {
    index: '01',
    title: 'Discovery & Scope',
    description:
      'We begin with a focused conversation to understand your audience, deliverables, timeline, and budget constraints—followed by a clear written scope.',
  },
  {
    index: '02',
    title: 'Direction & Design',
    description:
      'Before full production or development starts, we share concrete wireframes, visual references, or edit treatments so decisions stay aligned early.',
  },
  {
    index: '03',
    title: 'Production & Build',
    description:
      'Your video, brand assets, website, or automation workflows are built in structured milestones with transparent check-ins and room for feedback.',
  },
  {
    index: '04',
    title: 'Launch & Handoff',
    description:
      'We deliver organized source files, clean static or CMS builds, documentation, and direct support so your team owns everything from day one.',
  },
];

export const REVIEW_CRITERIA: ReviewCriteria[] = [
  {
    title: 'Communication & Clarity',
    description:
      'How clearly scope, timelines, revision rounds, and deliverables were communicated throughout the engagement.',
  },
  {
    title: 'Craft & Execution',
    description:
      'The visual, editorial, and technical quality of the finished assets across desktop, mobile, and broadcast formats.',
  },
  {
    title: 'Reliable Handoff',
    description:
      'Whether files, credentials, documentation, and live deployments arrived organized and ready for ongoing use.',
  },
];

export interface GumroadProduct {
  index: string;
  name: string;
  price: string;
  description: string;
  url: string;
  imageUrl?: string;
  imageAlt?: string;
}

export interface AffiliatePick {
  label: string;
  name: string;
  description: string;
  priceText: string;
  ctaLabel: string;
  url: string;
}

export const GUMROAD_PRODUCTS: GumroadProduct[] = [
  {
    index: '01',
    name: 'Hugging Dolls & Floral Alphabet Keychain — Crochet Pattern Pack (PDF, Beginner Friendly, A–Z Letter Charts)',
    price: '$4.99',
    description:
      'Beginner-friendly PDF crochet pattern pack with A–Z letter charts for hugging dolls and floral alphabet keychains.',
    url: 'https://majidalik7.gumroad.com/l/jvseph',
    imageUrl: 'https://public-files.gumroad.com/qmf9vuoaivle4opi2jt7xbg9kcgv',
    imageAlt:
      'Cover image for Hugging Dolls and Floral Alphabet Keychain crochet pattern pack showing handmade crocheted hugging dolls and floral alphabet keychains',
  },
  {
    index: '02',
    name: 'Complete Faceless YouTube Creator Business Pack — 365-Day Content Calendar, Hooks, Money Tracker, CV Template & More',
    price: '$100',
    description:
      'Complete business pack for faceless YouTube creators featuring a 365-day content calendar, hooks, money tracker, CV template, and more.',
    url: 'https://majidalik7.gumroad.com/l/uiazq',
  },
  {
    index: '03',
    name: 'YouTube Creator Money & Content Tracker Spreadsheet — Income, Expenses & Video Tracker',
    price: '$13',
    description:
      'Spreadsheet for YouTube creators to track income, expenses, and video content.',
    url: 'https://majidalik7.gumroad.com/l/flkpc',
  },
];

export const AFFILIATE_PICKS: AffiliatePick[] = [
  {
    label: 'Affiliate Pick',
    name: "CURREN 8452 Ultra-Thin Minimalist Men's Watch",
    description: "Ultra-thin minimalist men's watch.",
    priceText: 'See current price on AliExpress',
    ctaLabel: 'View on AliExpress',
    url: 'https://s.click.aliexpress.com/e/_c4BujEdj',
  },
  {
    label: 'Affiliate Pick',
    name: 'Armaf Club De Nuit Intense Eau De Parfum for Men, 105ml',
    description: "Men's eau de parfum, 105ml.",
    priceText: 'USD 17.51 · price may change',
    ctaLabel: 'View on AliExpress',
    url: 'https://s.click.aliexpress.com/e/_c3ihbmvJ',
  },
];
