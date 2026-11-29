export interface StoreConfig {
  appStoreUrl: string | null;
  googlePlayUrl: string | null;
}

export interface SocialLinkConfig {
  label: string;
  key: 'instagram' | 'x' | 'linkedin' | 'youtube';
  url: string | null;
}

export interface FaqItem {
  category: 'General' | 'Gym Owners' | 'Members' | 'BMI & Privacy';
  question: string;
  answer: string;
}

export interface NavItem {
  label: string;
  href: string;
  key: string;
}

export const SITE = {
  brandName: 'FitMate',
  tagline: 'Seamless Gym Operations & Community.',
  siteUrl: 'https://fitmate.fit',
  title: 'FitMate — Gym Management App, Attendance, Chat & BMI',
  description:
    'Gym management app for owners and free companion app for members on iOS and Android: QR attendance, plans, group & 1-to-1 chat, and BMI.',
  stores: {
    // Replace null with live store URLs once published on Apple App Store and Google Play.
    appStoreUrl: null,
    googlePlayUrl: null,
  } as StoreConfig,
  contact: {
    placeholderLabel: 'Official FitMate public support and onboarding links will be published here at launch.',
    gymInquiryNote: 'Gym owners can register directly in the FitMate app on iOS and Android. Members connect by scanning their gym’s QR code.',
  },
  socials: [
    { label: 'Instagram', key: 'instagram', url: null },
    { label: 'X (Twitter)', key: 'x', url: null },
    { label: 'LinkedIn', key: 'linkedin', url: null },
    { label: 'YouTube', key: 'youtube', url: null },
  ] as SocialLinkConfig[],
  navLinks: [
    { label: 'Features', href: '/#features', key: 'features' },
    { label: 'For Gyms', href: '/for-gyms/', key: 'for-gyms' },
    { label: 'For Members', href: '/for-members/', key: 'for-members' },
    { label: 'BMI Calculator', href: '/bmi-calculator/', key: 'bmi-calculator' },
    { label: 'Pricing', href: '/#pricing', key: 'pricing' },
    { label: 'FAQ', href: '/faq/', key: 'faq' },
  ] as NavItem[],
} as const;

export const HERO_CONTENT = {
  eyebrow: 'iOS & Android · Gym & Member App',
  headlineLead: 'Run Your Gym Smarter.',
  headlineAccent: 'Train Better Together.',
  description:
    'One mobile platform for QR gym attendance, membership plans, group and 1-to-1 gym chat, and BMI insights. Free for members. Simple monthly plan for gyms.',
  primaryCta: 'Get the App',
  secondaryCta: 'For Gym Owners',
  badgesNote: 'Free forever for gym members · Built for iPhone & Android',
} as const;

export const VALUE_STRIP_ITEMS = [
  { label: 'For Gym Members', value: '100% Free Forever', accent: 'lime' },
  { label: 'For Gym Owners', value: 'Simple Monthly Plan', accent: 'blue' },
  { label: 'Attendance', value: '30s Rotating QR + Manual', accent: 'blue' },
  { label: 'Community', value: 'Group + 1-to-1 Chat', accent: 'blue' },
] as const;

export interface CoreFeature {
  id: string;
  eyebrow: string;
  title: string;
  summary: string;
  whyItMatters: string;
  highlights: string[];
  icon: 'qr' | 'membership' | 'chat' | 'bmi';
}

export const CORE_FEATURES: CoreFeature[] = [
  {
    id: 'attendance',
    eyebrow: '01 · Gym Attendance App',
    title: 'Instant QR Check-Ins. Zero Paper Registers.',
    summary:
      'Gyms launch a live attendance session with a 30-second rotating QR code and manual entry fallback. Members scan once at the front desk to log every visit.',
    whyItMatters:
      'Why it matters: Owners get accurate daily headcounts without messy spreadsheets, while members turn every check-in into visible weekly streaks.',
    highlights: [
      '30-second refreshing QR code stops screenshot sharing',
      'Manual check-in fallback with reason note when needed',
      'Member visit streaks and monthly attendance calendar',
    ],
    icon: 'qr',
  },
  {
    id: 'memberships',
    eyebrow: '02 · Membership Management',
    title: 'Clear Plans, Renewals & Active Member Status.',
    summary:
      'Create custom gym membership plans, onboard walk-ins with a printable QR poster, filter active vs. expiring members, and keep payment history organized.',
    whyItMatters:
      'Why it matters: No missed renewals or awkward front-desk guesswork. Both your team and your members always know exact plan status and days remaining.',
    highlights: [
      'Instant Active, Expiring Soon, and Expired visibility',
      'One-tap plan renewals and transaction history',
      'Gym notices & announcements pushed to member home screens',
    ],
    icon: 'membership',
  },
  {
    id: 'chat',
    eyebrow: '03 · Fitness Community & Messaging',
    title: 'Gym Group Chat & Personal 1-to-1 Messaging.',
    summary:
      'Every gym gets a dedicated community group room for everyone in the club, alongside private one-to-one chats between owners and members.',
    whyItMatters:
      'Why it matters: Keep gym updates, schedule changes, and quick questions inside your gym’s own space instead of scattered messaging threads.',
    highlights: [
      'Club-wide group chat unlocked automatically for active members',
      'Direct 1-to-1 chat with typing, read status, photos & voice notes',
      'Keeps members connected to the gym between workouts',
    ],
    icon: 'chat',
  },
  {
    id: 'bmi',
    eyebrow: '04 · Body Metrics & BMI Calculator',
    title: 'Built-In BMI Calculator & Weight Awareness.',
    summary:
      'Track height, weight logs, target weight, and Body Mass Index with clear adult screening ranges and healthy weight reference bounds.',
    whyItMatters:
      'Why it matters: Simple numbers build lasting self-awareness without overwhelming charts—helping members pair consistent gym attendance with personal awareness.',
    highlights: [
      'Instant BMI calculation using Weight (kg) / Height (m)²',
      'Healthy weight range for your height & trend sparklines',
      'Clear educational context—never presented as a medical diagnosis',
    ],
    icon: 'bmi',
  },
];

export const GYM_OWNER_BENEFITS = [
  {
    title: 'Less Front-Desk Paperwork',
    description: 'Replace paper attendance registers and manual spreadsheets with a 30-second QR check-in session and instant member logs.',
    icon: 'organized' as const,
  },
  {
    title: 'No Missed Renewals',
    description: 'Spot members marked Expiring Soon at a glance, check days remaining, and renew plans in seconds before revenue slips.',
    icon: 'clock' as const,
  },
  {
    title: 'Clear View of Who Is Active',
    description: 'See total members, active plans, today’s check-ins, and live floor counts from one mobile dashboard.',
    icon: 'attendance' as const,
  },
  {
    title: 'Accurate Member & Payment Records',
    description: 'Keep every member profile, plan history, and transaction record searchable from your phone.',
    icon: 'membership' as const,
  },
  {
    title: 'Direct Communication That Reaches Everyone',
    description: 'Broadcast notices to member home screens, keep energy high in the gym group chat, or message members 1-to-1.',
    icon: 'chat' as const,
  },
  {
    title: 'Stronger Member Retention',
    description: 'When members see their streaks, plan clarity, and club community in one free app, they show up more consistently.',
    icon: 'progress' as const,
  },
] as const;

export const MEMBER_BENEFITS = [
  {
    title: 'Free Forever for Members',
    description: 'Zero app fees and zero hidden member subscriptions. Download FitMate on iOS or Android and connect to your gym for free.',
    icon: 'shield' as const,
  },
  {
    title: 'Fast QR Check-Ins',
    description: 'Open the scanner, point at the front-desk QR code, and your visit is recorded in under a second.',
    icon: 'qr' as const,
  },
  {
    title: 'Track Streaks & Consistency',
    description: 'Follow your weekly dots, monthly attendance rate, and active visit streaks so showing up becomes second nature.',
    icon: 'consistency' as const,
  },
  {
    title: 'Always Know Your Plan Status',
    description: 'Check your active membership tier, start and expiry dates, remaining days, and past gym payments anytime.',
    icon: 'membership' as const,
  },
  {
    title: 'Stay Connected Through Gym Chat',
    description: 'Join your gym’s shared community chat and message owners or fellow gym members directly 1-to-1.',
    icon: 'chat' as const,
  },
  {
    title: 'Honest BMI & Weight Insight',
    description: 'Log your weight, set a personal target, and check your BMI category with straightforward educational context.',
    icon: 'body' as const,
  },
] as const;

export const HOW_IT_WORKS = {
  gyms: [
    {
      step: '01',
      title: 'Register Your Gym',
      description: 'Sign up as a Gym Owner in the FitMate app, add your club profile and hours, and choose the simple monthly gym subscription.',
    },
    {
      step: '02',
      title: 'Set Plans & Print QR Poster',
      description: 'Create your gym’s membership plans and export a ready-to-print A4 QR join poster directly from the app.',
    },
    {
      step: '03',
      title: 'Start Live QR Attendance',
      description: 'Open an attendance session at the front desk with a 30-second rotating QR code, or mark members manually in two taps.',
    },
    {
      step: '04',
      title: 'Engage & Renew Effortlessly',
      description: 'Post club notices, chat in your gym group or 1-to-1, and catch expiring plans early so members stay active.',
    },
  ],
  members: [
    {
      step: '01',
      title: 'Download FitMate Free',
      description: 'Install FitMate on iPhone or Android and sign in quickly with Google—always 100% free for members.',
    },
    {
      step: '02',
      title: 'Scan Your Gym’s QR Code',
      description: 'Scan your gym’s onboarding QR poster or let your gym add your profile to link your membership.',
    },
    {
      step: '03',
      title: 'Check In & Join Gym Chat',
      description: 'Scan at the door to mark attendance, stay updated on gym notices, and connect in group or 1-to-1 chat.',
    },
    {
      step: '04',
      title: 'Build Streaks & Track BMI',
      description: 'Watch your monthly consistency grow while tracking weight updates and BMI screening ranges at your own pace.',
    },
  ],
} as const;

export const BMI_CATEGORIES = [
  {
    key: 'underweight',
    label: 'Underweight',
    range: 'Below 18.5',
    min: 0,
    max: 18.499,
    summary: 'A BMI below 18.5 falls into the standard adult underweight screening range.',
    colorVar: 'var(--bmi-underweight)',
  },
  {
    key: 'normal',
    label: 'Normal range',
    range: '18.5–24.9',
    min: 18.5,
    max: 24.999,
    summary: 'A BMI between 18.5 and 24.9 falls within the standard adult healthy reference range.',
    colorVar: 'var(--bmi-normal)',
  },
  {
    key: 'overweight',
    label: 'Overweight',
    range: '25.0–29.9',
    min: 25,
    max: 29.999,
    summary: 'A BMI between 25.0 and 29.9 falls into the standard adult overweight screening range.',
    colorVar: 'var(--bmi-overweight)',
  },
  {
    key: 'obesity',
    label: 'Obesity',
    range: '30.0 and above',
    min: 30,
    max: Infinity,
    summary: 'A BMI of 30.0 or higher falls within the standard adult obesity screening range.',
    colorVar: 'var(--bmi-obesity)',
  },
] as const;

export const SHOWCASE_SCREENS = [
  {
    id: 'member-home',
    label: 'Member Home & Check-In',
    title: 'Daily Streak & QR Scan',
    caption: 'Members see today’s check-in status, weekly attendance dots, and active streak the moment they open FitMate.',
  },
  {
    id: 'gym-chat',
    label: 'Group & 1-to-1 Chat',
    title: 'Gym Network Messaging',
    caption: 'One shared group chat for the whole gym plus private 1-to-1 conversations with real-time typing and voice notes.',
  },
  {
    id: 'membership-plan',
    label: 'Membership Pass',
    title: 'Clear Plan & Validity',
    caption: 'Active plan name, start and expiry dates, and exact days remaining—visible anytime without calling the front desk.',
  },
  {
    id: 'bmi-metrics',
    label: 'BMI & Body Metrics',
    title: 'Weight Logs & BMI Gauge',
    caption: 'Interactive BMI screening bar, target weight progress, and recent weight trend inside a calm dark layout.',
  },
  {
    id: 'owner-command',
    label: 'Gym Owner Console',
    title: 'Live Attendance & Expiring Plans',
    caption: 'Owners launch the 30-second rotating QR check-in code, filter expiring memberships, and track floor activity.',
  },
] as const;

export const PRICING_MODEL = {
  eyebrow: 'Transparent Pricing Model',
  headline: 'Free for Members. Simple Monthly Plan for Gyms.',
  subheadline: 'No per-member surcharges, no hidden app fees for gym-goers, and no bloated enterprise tiers.',
  memberCard: {
    badge: 'FOR GYM MEMBERS',
    title: 'Free Forever',
    subtitle: 'Zero app cost to download, check in, chat, or calculate BMI.',
    points: [
      'Free iOS and Android companion app',
      'Unlimited QR gym attendance check-ins & streaks',
      'Gym group chat and 1-to-1 direct messaging',
      'Live membership validity and payment history view',
      'Built-in BMI calculator and weight progress logs',
    ],
    ctaLabel: 'Get the App Free',
  },
  gymCard: {
    badge: 'FOR GYM OWNERS',
    title: 'Simple Monthly Subscription',
    subtitle: 'One straightforward monthly platform plan built for growing gyms.',
    points: [
      'Live 30s rotating QR attendance + manual entry fallback',
      'Unlimited membership plan creation & renewal tracking',
      'Active & Expiring Soon member filtering on mobile',
      'Gym community group chat, 1-to-1 chat & club notices',
      'Printable A4 QR join poster for your gym entrance',
    ],
    ctaPlaceholderTitle: 'Online Gym Subscription Checkout',
    ctaPlaceholderNote:
      'Self-serve web checkout is planned for an upcoming release. Gym owners currently select their subscription plan directly inside the FitMate app.',
    ctaLabel: 'Subscribe (Coming Soon)',
  },
} as const;

export const COMING_SOON_CONTENT = {
  eyebrow: 'Future Roadmap',
  headline: 'More Is Coming.',
  lead: 'FitMate launches intentionally lean—focused on getting daily gym operations and member connection right first.',
  body: 'New capabilities are already in quiet development behind the scenes. Stay connected as FitMate evolves.',
  whisper: 'This is just chapter one.',
} as const;

export const FAQS: FaqItem[] = [
  {
    category: 'General',
    question: 'What is FitMate?',
    answer:
      'FitMate is a gym management platform and mobile app for iOS and Android. It gives gym owners simple tools for QR attendance, membership plans, notices, and chat, while giving gym members a free companion app to check in, stay connected, and track BMI.',
  },
  {
    category: 'Members',
    question: 'Is FitMate really free for gym members?',
    answer:
      'Yes. FitMate is 100% free for individual gym members on both iPhone and Android—there is no FitMate app subscription fee for members. Your regular gym membership fees are handled separately by your gym.',
  },
  {
    category: 'Gym Owners',
    question: 'How does FitMate pricing work for gyms?',
    answer:
      'Gyms pay a simple monthly subscription for the FitMate platform instead of charging their members to use an app. Self-serve web subscription checkout is planned next; gym owners can currently register and select a plan inside the FitMate mobile app.',
  },
  {
    category: 'Gym Owners',
    question: 'How does the QR attendance system prevent fake check-ins?',
    answer:
      'When a gym starts an attendance session in FitMate, the check-in QR code automatically refreshes every 30 seconds. Members scan the live code at the gym to log their visit, and staff can also use manual entry with a reason note whenever needed.',
  },
  {
    category: 'Members',
    question: 'How does gym chat work in FitMate?',
    answer:
      'Active gym members automatically gain access to their gym’s community group chat to stay in sync with club updates and fellow members, plus private one-to-one chat with the gym owner or other connected members—complete with text, photos, and voice messages.',
  },
  {
    category: 'Gym Owners',
    question: 'Can FitMate help prevent missed membership renewals?',
    answer:
      'Yes. Gym owners can see active vs. expiring soon members in one filtered list, inspect remaining days on each member profile, and renew memberships in a few taps while keeping transaction history organized.',
  },
  {
    category: 'Members',
    question: 'Can I view my gym membership details on my phone?',
    answer:
      'Yes. Once connected to your gym, you can view your active plan name, start and expiry dates, remaining days, gym contact details, and payment history directly inside FitMate.',
  },
  {
    category: 'BMI & Privacy',
    question: 'How does the FitMate BMI calculator work?',
    answer:
      'Body Mass Index (BMI) is calculated using the formula BMI = Weight (kg) / Height (m)². FitMate maps your score against standard adult reference categories (Underweight, Normal range, Overweight, and Obesity) and shows a healthy weight range for your height.',
  },
  {
    category: 'BMI & Privacy',
    question: 'Is BMI a medical diagnosis?',
    answer:
      'No. BMI is a general screening indicator derived from height and weight—it does not directly measure body fat or muscle mass and is not a medical diagnosis. On this website, inputs entered into the interactive BMI calculator stay in your browser and are never transmitted or saved.',
  },
  {
    category: 'General',
    question: 'Is FitMate available on both iPhone and Android?',
    answer:
      'Yes. FitMate is built for both iOS (App Store) and Android (Google Play). Store download links on this site will go live immediately as public app store listings are published.',
  },
];
