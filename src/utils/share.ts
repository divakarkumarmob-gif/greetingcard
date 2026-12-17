import {
  ALL_MONTHS,
  COVER_THEMES,
  CoverColorId,
  CoverIconType,
  LOVE_COVER_STYLES,
  LoveCoverStyleId,
  LoveLeftPageType,
  LoveSpreadItem,
  OccasionId,
  PassportCardData,
} from '../types/card';
import {
  DEFAULT_ALBUM_DETAILS,
  DEFAULT_COMPLIMENTS,
  DEFAULT_LOVE_DETAILS,
  PRESET_CARDS,
  deriveInitials,
} from '../data/presets';

const MAX_STR = 500;
const MAX_TITLE = 80;
const MAX_PHOTO_LEN = 750000;
const MAX_LOVE_SPREADS = 12;
const VALID_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;
const VALID_OCCASIONS: OccasionId[] = ['love', 'album', 'new-year', 'birthday', 'friendship'];
const VALID_ICONS: CoverIconType[] = ['spark', 'cake', 'heart', 'gift'];
const VALID_LEFT_TYPES: LoveLeftPageType[] = ['blank', 'quote', 'photo', 'compliments'];
const VALID_MONTHS = new Set<string>(ALL_MONTHS);

function cleanPhotoUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_PHOTO_LEN) return '';
  if (VALID_DATA_IMAGE_RE.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/love/') && !trimmed.includes('..')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function cleanString(value: unknown, fallback: string, maxLen = MAX_TITLE): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

function cleanOptionalString(value: unknown, maxLen = MAX_STR): string {
  if (typeof value !== 'string') return '';
  return value.slice(0, maxLen);
}

function cleanNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function sanitizeCardData(raw: unknown): PassportCardData {
  const record = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const occasion: OccasionId = VALID_OCCASIONS.includes(record.occasion as OccasionId)
    ? (record.occasion as OccasionId)
    : 'love';
  const base = structuredClone(PRESET_CARDS[occasion]);

  const cover = (record.cover && typeof record.cover === 'object'
    ? record.cover
    : {}) as Record<string, unknown>;
  const coverColor =
    typeof cover.coverColor === 'string' && cover.coverColor in COVER_THEMES
      ? (cover.coverColor as CoverColorId)
      : base.cover.coverColor;
  const iconType = VALID_ICONS.includes(cover.iconType as CoverIconType)
    ? (cover.iconType as CoverIconType)
    : base.cover.iconType;

  const identity = (record.identity && typeof record.identity === 'object'
    ? record.identity
    : {}) as Record<string, unknown>;
  const recipientName = cleanString(identity.recipientName, base.identity.recipientName, 48);
  const rawMonths = Array.isArray(identity.activeMonths)
    ? identity.activeMonths.filter((m): m is string => typeof m === 'string' && VALID_MONTHS.has(m))
    : base.identity.activeMonths;

  const heroStat = (record.heroStat && typeof record.heroStat === 'object'
    ? record.heroStat
    : {}) as Record<string, unknown>;
  const rawBreakdown = Array.isArray(heroStat.breakdown) ? heroStat.breakdown : [];
  const breakdown: PassportCardData['heroStat']['breakdown'] = [0, 1, 2].map((idx) => {
    const item = (rawBreakdown[idx] && typeof rawBreakdown[idx] === 'object'
      ? rawBreakdown[idx]
      : {}) as Record<string, unknown>;
    return {
      value: cleanString(item.value, base.heroStat.breakdown[idx].value, 12),
      label: cleanString(item.label, base.heroStat.breakdown[idx].label, 48),
    };
  }) as PassportCardData['heroStat']['breakdown'];

  const marathon = (record.marathon && typeof record.marathon === 'object'
    ? record.marathon
    : {}) as Record<string, unknown>;

  const highlights = (record.highlights && typeof record.highlights === 'object'
    ? record.highlights
    : {}) as Record<string, unknown>;
  const rawSkills = Array.isArray(highlights.skills) ? highlights.skills : [];
  const skills: PassportCardData['highlights']['skills'] = [0, 1, 2, 3].map((idx) => {
    const item = (rawSkills[idx] && typeof rawSkills[idx] === 'object'
      ? rawSkills[idx]
      : {}) as Record<string, unknown>;
    return {
      name: cleanString(item.name, base.highlights.skills[idx].name, 32),
      score: cleanNumber(item.score, base.highlights.skills[idx].score, 10, 100),
    };
  }) as PassportCardData['highlights']['skills'];

  const rhythm = (record.rhythm && typeof record.rhythm === 'object'
    ? record.rhythm
    : {}) as Record<string, unknown>;

  const finale = (record.finale && typeof record.finale === 'object'
    ? record.finale
    : {}) as Record<string, unknown>;

  const gift = (record.gift && typeof record.gift === 'object'
    ? record.gift
    : {}) as Record<string, unknown>;

  const loveRaw = (record.loveDetails && typeof record.loveDetails === 'object'
    ? record.loveDetails
    : {}) as Record<string, unknown>;
  const defaultNotebook = occasion === 'album' ? DEFAULT_ALBUM_DETAILS : DEFAULT_LOVE_DETAILS;
  const coverStyle =
    typeof loveRaw.coverStyle === 'string' && loveRaw.coverStyle in LOVE_COVER_STYLES
      ? (loveRaw.coverStyle as LoveCoverStyleId)
      : defaultNotebook.coverStyle;

  const senderPhoto = cleanPhotoUrl(loveRaw.senderPhoto);
  const senderPhotoOpacity =
    typeof loveRaw.senderPhotoOpacity === 'number' && Number.isFinite(loveRaw.senderPhotoOpacity)
      ? Math.min(0.45, Math.max(0.08, Number(loveRaw.senderPhotoOpacity.toFixed(2))))
      : undefined;

  return {
    occasion,
    cover: {
      topLabel: cleanString(cover.topLabel, base.cover.topLabel, 32),
      yearTag: cleanString(cover.yearTag, base.cover.yearTag, 12),
      title: cleanString(cover.title, base.cover.title, 48),
      subtitle: cleanString(cover.subtitle, base.cover.subtitle, 48),
      coverColor,
      iconType,
    },
    identity: {
      recipientName,
      initials: cleanString(identity.initials, deriveInitials(recipientName), 4),
      senderName: cleanString(identity.senderName, base.identity.senderName, 48),
      stat1Label: cleanString(identity.stat1Label, base.identity.stat1Label, 24),
      stat1Value: cleanString(identity.stat1Value, base.identity.stat1Value, 12),
      stat2Label: cleanString(identity.stat2Label, base.identity.stat2Label, 24),
      stat2Value: cleanString(identity.stat2Value, base.identity.stat2Value, 12),
      stampsTitle: cleanString(identity.stampsTitle, base.identity.stampsTitle, 48),
      stampsSubtitle: cleanString(identity.stampsSubtitle, base.identity.stampsSubtitle, 120),
      activeMonths: rawMonths.slice(0, 12),
      stickerGreeting: cleanString(identity.stickerGreeting, base.identity.stickerGreeting, 18),
    },
    heroStat: {
      bigNumber: cleanString(heroStat.bigNumber, base.heroStat.bigNumber, 10),
      bigLabel: cleanString(heroStat.bigLabel, base.heroStat.bigLabel, 48),
      breakdown,
      stampText: cleanString(heroStat.stampText, base.heroStat.stampText, 28),
    },
    marathon: {
      leftBigNumber: cleanString(marathon.leftBigNumber, base.marathon.leftBigNumber, 16),
      leftBigLabel: cleanString(marathon.leftBigLabel, base.marathon.leftBigLabel, 48),
      leftSubNumber: cleanString(marathon.leftSubNumber, base.marathon.leftSubNumber, 16),
      leftSubLabel: cleanString(marathon.leftSubLabel, base.marathon.leftSubLabel, 64),
      quotePill: cleanString(marathon.quotePill, base.marathon.quotePill, 120),
      badgeLabel: cleanString(marathon.badgeLabel, base.marathon.badgeLabel, 40),
      rightBigNumber: cleanString(marathon.rightBigNumber, base.marathon.rightBigNumber, 16),
      rightBigLabel: cleanString(marathon.rightBigLabel, base.marathon.rightBigLabel, 64),
      rightHighlightTitle: cleanString(
        marathon.rightHighlightTitle,
        base.marathon.rightHighlightTitle,
        32,
      ),
      rightHighlightValue: cleanString(
        marathon.rightHighlightValue,
        base.marathon.rightHighlightValue,
        48,
      ),
    },
    highlights: {
      leftHeroNumber: cleanString(highlights.leftHeroNumber, base.highlights.leftHeroNumber, 12),
      leftHeroText: cleanString(highlights.leftHeroText, base.highlights.leftHeroText, 120),
      leftSecondaryNumber: cleanString(
        highlights.leftSecondaryNumber,
        base.highlights.leftSecondaryNumber,
        12,
      ),
      leftSecondaryText: cleanString(
        highlights.leftSecondaryText,
        base.highlights.leftSecondaryText,
        120,
      ),
      rightHeading: cleanString(highlights.rightHeading, base.highlights.rightHeading, 48),
      skills,
    },
    rhythm: {
      leftHeading: cleanString(rhythm.leftHeading, base.rhythm.leftHeading, 48),
      leftHighlightDay: cleanString(rhythm.leftHighlightDay, base.rhythm.leftHighlightDay, 48),
      peakWindow: cleanString(rhythm.peakWindow, base.rhythm.peakWindow, 24),
      peakSliceStart: cleanNumber(rhythm.peakSliceStart, base.rhythm.peakSliceStart, 0, 23),
      rightHeading: cleanString(rhythm.rightHeading, base.rhythm.rightHeading, 48),
      streakNumber: cleanString(rhythm.streakNumber, base.rhythm.streakNumber, 10),
      streakLabel: cleanString(rhythm.streakLabel, base.rhythm.streakLabel, 48),
      stampCaption: cleanString(rhythm.stampCaption, base.rhythm.stampCaption, 20),
    },
    finale: {
      summaryHeading: cleanString(finale.summaryHeading, base.finale.summaryHeading, 48),
      rightHeadline: cleanString(finale.rightHeadline, base.finale.rightHeadline, 40),
      exitStamp: cleanString(finale.exitStamp, base.finale.exitStamp, 24),
      sealText: cleanString(finale.sealText, base.finale.sealText, 10),
    },
    gift: {
      promptTitle: cleanString(gift.promptTitle, base.gift.promptTitle, 48),
      editionCorner: cleanString(gift.editionCorner, base.gift.editionCorner, 24),
      giftSubtitle: cleanString(gift.giftSubtitle, base.gift.giftSubtitle, 64),
      ctaLabel: cleanString(gift.ctaLabel, base.gift.ctaLabel, 32),
      secretTitle: cleanString(gift.secretTitle, base.gift.secretTitle, 64),
      secretMessage: cleanString(gift.secretMessage, base.gift.secretMessage, MAX_STR),
      voucherCode: cleanString(gift.voucherCode, base.gift.voucherCode, 80),
    },
    loveDetails: {
      coverStyle,
      coverHeading: cleanString(loveRaw.coverHeading, defaultNotebook.coverHeading, 40),
      coverSubnote: cleanOptionalString(loveRaw.coverSubnote, 48),
      ...(senderPhoto ? { senderPhoto } : {}),
      ...(senderPhotoOpacity !== undefined ? { senderPhotoOpacity } : {}),
      spreads: (() => {
        const rawSpreads = Array.isArray(loveRaw.spreads) ? loveRaw.spreads : null;
        if (!rawSpreads || rawSpreads.length === 0) {
          return structuredClone(defaultNotebook.spreads);
        }
        return rawSpreads.slice(0, MAX_LOVE_SPREADS).map((item, idx): LoveSpreadItem => {
          const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
          const fallback =
            defaultNotebook.spreads[idx] ?? {
              leftType: 'blank',
              leftText: '',
              leftPhoto: '',
              rightText: '',
            };
          const leftType = VALID_LEFT_TYPES.includes(obj.leftType as LoveLeftPageType)
            ? (obj.leftType as LoveLeftPageType)
            : fallback.leftType;
          const rawComps = Array.isArray(obj.compliments) ? obj.compliments : null;
          const compliments =
            leftType === 'compliments'
              ? ([0, 1, 2, 3].map((cIdx) =>
                  cleanString(rawComps?.[cIdx], DEFAULT_COMPLIMENTS[cIdx], 120),
                ) as [string, string, string, string])
              : undefined;
          const rightPhoto =
            typeof obj.rightPhoto === 'string'
              ? cleanPhotoUrl(obj.rightPhoto)
              : fallback.rightPhoto ?? '';
          return {
            leftType,
            leftText:
              typeof obj.leftText === 'string'
                ? obj.leftText.slice(0, 300)
                : fallback.leftText,
            leftPhoto:
              typeof obj.leftPhoto === 'string' ? cleanPhotoUrl(obj.leftPhoto) : fallback.leftPhoto,
            ...(rightPhoto ? { rightPhoto } : {}),
            rightText: cleanOptionalString(obj.rightText, MAX_STR),
            ...(compliments ? { compliments } : {}),
          };
        });
      })(),
    },
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeCardToHash(data: PassportCardData): string {
  const defaultNotebook =
    data.occasion === 'album' ? DEFAULT_ALBUM_DETAILS : DEFAULT_LOVE_DETAILS;
  const payload =
    data.occasion === 'love' || data.occasion === 'album'
      ? {
          occasion: data.occasion,
          identity: {
            recipientName: data.identity.recipientName,
            senderName: data.identity.senderName,
          },
          gift: data.gift,
          loveDetails: {
            ...data.loveDetails,
            spreads: data.loveDetails.spreads.map((sp, idx) => {
              const def = defaultNotebook.spreads[idx];
              const hasCustomCompliments =
                sp.leftType === 'compliments' &&
                sp.compliments &&
                sp.compliments.some((c, i) => c !== DEFAULT_COMPLIMENTS[i]);
              return {
                leftType: sp.leftType,
                ...(sp.leftText || def?.leftText ? { leftText: sp.leftText } : {}),
                ...(sp.leftPhoto || def?.leftPhoto ? { leftPhoto: sp.leftPhoto } : {}),
                ...(sp.rightPhoto || def?.rightPhoto ? { rightPhoto: sp.rightPhoto ?? '' } : {}),
                ...(sp.rightText || def?.rightText ? { rightText: sp.rightText } : {}),
                ...(hasCustomCompliments ? { compliments: sp.compliments } : {}),
              };
            }),
          },
        }
      : data;
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return `#p=${bytesToBase64Url(bytes)}`;
}

export function decodeCardFromHash(hash: string): PassportCardData | null {
  if (!hash || !hash.startsWith('#p=')) return null;
  const payload = hash.slice(3);
  if (!payload || payload.length > 3000000) return null;
  try {
    const bytes = base64UrlToBytes(payload);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as unknown;
    return sanitizeCardData(parsed);
  } catch {
    return null;
  }
}

export function buildShareUrl(data: PassportCardData): string {
  const url = new URL(window.location.href);
  url.hash = encodeCardToHash(data);
  return url.toString();
}
