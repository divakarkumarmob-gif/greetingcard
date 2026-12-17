export type OccasionId = 'love' | 'album' | 'new-year' | 'birthday' | 'friendship';

export type CoverColorId = 'cobalt' | 'crimson' | 'emerald' | 'midnight' | 'plum' | 'rose';

export type CoverIconType = 'spark' | 'cake' | 'heart' | 'gift';

export type LoveCoverStyleId =
  | 'sunset-couple'
  | 'ribbon-lace'
  | 'moonlit-bench'
  | 'leather-heart';

export interface BreakdownItem {
  value: string;
  label: string;
}

export interface SkillItem {
  name: string;
  score: number;
}

export type LoveLeftPageType = 'blank' | 'quote' | 'photo' | 'compliments';

export interface LoveSpreadItem {
  leftType: LoveLeftPageType;
  leftText: string;
  leftPhoto: string;
  rightPhoto?: string;
  rightText: string;
  compliments?: [string, string, string, string];
}

export interface LoveDetails {
  coverStyle: LoveCoverStyleId;
  coverHeading: string;
  coverSubnote: string;
  senderPhoto?: string;
  senderPhotoOpacity?: number;
  spreads: LoveSpreadItem[];
}

export interface PassportCardData {
  occasion: OccasionId;
  cover: {
    topLabel: string;
    yearTag: string;
    title: string;
    subtitle: string;
    coverColor: CoverColorId;
    iconType: CoverIconType;
  };
  identity: {
    recipientName: string;
    initials: string;
    senderName: string;
    stat1Label: string;
    stat1Value: string;
    stat2Label: string;
    stat2Value: string;
    stampsTitle: string;
    stampsSubtitle: string;
    activeMonths: string[];
    stickerGreeting: string;
  };
  heroStat: {
    bigNumber: string;
    bigLabel: string;
    breakdown: [BreakdownItem, BreakdownItem, BreakdownItem];
    stampText: string;
  };
  marathon: {
    leftBigNumber: string;
    leftBigLabel: string;
    leftSubNumber: string;
    leftSubLabel: string;
    quotePill: string;
    badgeLabel: string;
    rightBigNumber: string;
    rightBigLabel: string;
    rightHighlightTitle: string;
    rightHighlightValue: string;
  };
  highlights: {
    leftHeroNumber: string;
    leftHeroText: string;
    leftSecondaryNumber: string;
    leftSecondaryText: string;
    rightHeading: string;
    skills: [SkillItem, SkillItem, SkillItem, SkillItem];
  };
  rhythm: {
    leftHeading: string;
    leftHighlightDay: string;
    peakWindow: string;
    peakSliceStart: number;
    rightHeading: string;
    streakNumber: string;
    streakLabel: string;
    stampCaption: string;
  };
  finale: {
    summaryHeading: string;
    rightHeadline: string;
    exitStamp: string;
    sealText: string;
  };
  gift: {
    promptTitle: string;
    editionCorner: string;
    giftSubtitle: string;
    ctaLabel: string;
    secretTitle: string;
    secretMessage: string;
    voucherCode: string;
  };
  loveDetails: LoveDetails;
}

export const ALL_MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

export const LOVE_COVER_STYLES: Record<
  LoveCoverStyleId,
  { name: string; image: string; backImage: string; darkText: boolean }
> = {
  'sunset-couple': {
    name: 'Sunset Sakura Couple',
    image: '/love/cover-sunset-couple.jpg',
    backImage: '/love/back-envelope.jpg',
    darkText: true,
  },
  'ribbon-lace': {
    name: 'Satin Ribbon & Lace',
    image: '/love/cover-ribbon-lace.jpg',
    backImage: '/love/back-leather-heartbeat.jpg',
    darkText: true,
  },
  'moonlit-bench': {
    name: 'Moonlit Lantern Bench',
    image: '/love/cover-moonlit-bench.jpg',
    backImage: '/love/back-moon-stamp.jpg',
    darkText: false,
  },
  'leather-heart': {
    name: 'Pink Leather Heart',
    image: '/love/cover-leather-heart.jpg',
    backImage: '/love/back-leather-heartbeat.jpg',
    darkText: true,
  },
};

export const COVER_THEMES: Record<
  CoverColorId,
  { name: string; primary: string; dark: string; accent: string; ink: string }
> = {
  cobalt: {
    name: 'Passport Blue',
    primary: '#2e67f8',
    dark: '#1b47c2',
    accent: '#93c5fd',
    ink: '#1d4ed8',
  },
  rose: {
    name: 'Blush Sakura',
    primary: '#ec4899',
    dark: '#be185d',
    accent: '#fbcfe8',
    ink: '#be185d',
  },
  crimson: {
    name: 'Ruby Red',
    primary: '#d93848',
    dark: '#9e1c2b',
    accent: '#fda4af',
    ink: '#be123c',
  },
  emerald: {
    name: 'Emerald',
    primary: '#117a5b',
    dark: '#0a523c',
    accent: '#6ee7b7',
    ink: '#047857',
  },
  midnight: {
    name: 'Midnight Ink',
    primary: '#1f2937',
    dark: '#0f172a',
    accent: '#94a3b8',
    ink: '#334155',
  },
  plum: {
    name: 'Royal Plum',
    primary: '#6d28d9',
    dark: '#4c1d95',
    accent: '#c4b5fd',
    ink: '#6d28d9',
  },
};
