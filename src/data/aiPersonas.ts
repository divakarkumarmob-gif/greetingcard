import { OccasionId } from '../types/card';

export type SuggestMode = 'romantic' | 'pickup' | 'shayari' | 'caption' | 'wishes';
export type RefineMood =
  | 'more_romantic'
  | 'deep_emotional'
  | 'flirty_pickup'
  | 'poetic_shayari'
  | 'playful_funny'
  | 'short_sweet';
export type AiLanguage = 'hinglish' | 'english' | 'hindi';

export interface CardAiPersona {
  occasion: OccasionId;
  name: string;
  role: string;
  badge: string;
  accentGradient: string;
  accentBorder: string;
  tagline: string;
  thoughtPlaceholder: string;
  quickSuggestButtons: Array<{ mode: SuggestMode; label: string }>;
}

export const CARD_AI_PERSONAS: Record<OccasionId, CardAiPersona> = {
  love: {
    occasion: 'love',
    name: 'Aarav • Midnight Shayar',
    role: 'Romantic Soulmate Muse',
    badge: 'ROMANTIC MUSE',
    accentGradient: 'linear-gradient(135deg, #be185d, #e11d48)',
    accentBorder: '#fda4af',
    tagline: 'Shayari, pickup lines & dil ki gehri baatein aapke Love Letter ke liye.',
    thoughtPlaceholder:
      'Apni mann ki baat likho... jaise: "Tumhari smile dekh ke mera pura din ban jata h, hamesha saath rehna"',
    quickSuggestButtons: [
      { mode: 'romantic', label: 'Romantic' },
      { mode: 'pickup', label: 'Pickup Line' },
      { mode: 'shayari', label: 'Shayari' },
    ],
  },
  album: {
    occasion: 'album',
    name: 'Zoya • Memory Keeper',
    role: 'Nostalgic Photo Storyteller',
    badge: 'MEMORY MUSE',
    accentGradient: 'linear-gradient(135deg, #9d174d, #db2777)',
    accentBorder: '#f9a8d4',
    tagline: 'Har photo ke niche dil ko chhoo jaane wali memory captions likhwao.',
    thoughtPlaceholder:
      'Photo ki memory batao... jaise: "Ye barish wali shaam aur coffee dono humesha yaad rahenge"',
    quickSuggestButtons: [
      { mode: 'caption', label: 'Photo Memory' },
      { mode: 'romantic', label: 'Sweet Line' },
      { mode: 'pickup', label: 'Cute Flirt' },
    ],
  },
  'new-year': {
    occasion: 'new-year',
    name: 'Orion • 2027 Vision Muse',
    role: 'Celebratory Vision & Warmth Guide',
    badge: '2027 MUSE',
    accentGradient: 'linear-gradient(135deg, #0f766e, #0284c7)',
    accentBorder: '#7dd3fc',
    tagline: 'Naye saal ke sapne, gratitude aur pyaare vaade ekdum classy andaaz me.',
    thoughtPlaceholder:
      '2027 ke liye apni feeling likho... jaise: "Naye saal me bhi har safar tumhare saath karna hai"',
    quickSuggestButtons: [
      { mode: 'wishes', label: '2027 Wish' },
      { mode: 'romantic', label: 'Warm Promise' },
      { mode: 'pickup', label: 'Charm Line' },
    ],
  },
  birthday: {
    occasion: 'birthday',
    name: 'Ria • Celebration Bestie',
    role: 'Birthday Toast & Cheer Curator',
    badge: 'BIRTHDAY MUSE',
    accentGradient: 'linear-gradient(135deg, #b45309, #e11d48)',
    accentBorder: '#fcd34d',
    tagline: 'Birthday star ke liye dil se wishes, cute teasing aur celebration notes.',
    thoughtPlaceholder:
      'Birthday wish ki feeling likho... jaise: "Tu duniya ki sabse special ladki h, hamesha khush rehna"',
    quickSuggestButtons: [
      { mode: 'wishes', label: 'Birthday Wish' },
      { mode: 'pickup', label: 'Birthday Rizz' },
      { mode: 'romantic', label: 'Heartfelt Note' },
    ],
  },
  friendship: {
    occasion: 'friendship',
    name: 'Kabir • Ride-or-Die',
    role: 'Witty & Loyal Bestie Wordsmith',
    badge: 'BESTIE MUSE',
    accentGradient: 'linear-gradient(135deg, #4338ca, #7c3aed)',
    accentBorder: '#c4b5fd',
    tagline: 'Dosti ka swag, inside jokes aur loyal emotional notes bina cringe ke.',
    thoughtPlaceholder:
      'Bestie ke liye dil ki baat likho... jaise: "Har mushkil me tu saath khada raha, bro tu family hai"',
    quickSuggestButtons: [
      { mode: 'wishes', label: 'Bestie Note' },
      { mode: 'pickup', label: 'Funny Compliment' },
      { mode: 'shayari', label: 'Dosti Shayari' },
    ],
  },
};

export const REFINE_MOOD_OPTIONS: Array<{ id: RefineMood; label: string }> = [
  { id: 'more_romantic', label: 'More Romantic' },
  { id: 'deep_emotional', label: 'Deep Emotional' },
  { id: 'flirty_pickup', label: 'Pickup / Flirty' },
  { id: 'poetic_shayari', label: 'Poetic Shayari' },
  { id: 'playful_funny', label: 'Cute / Playful' },
  { id: 'short_sweet', label: 'Short & Crisp' },
];
