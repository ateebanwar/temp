import type {
  ActiveGardenWishMessage,
  ButterflyInteractionPhase,
  ClimaxPhase,
} from '../garden-wildlife-interactions';

export type GulshanFlowerSpecies =
  | 'velvet-crimson-rose'
  | 'blush-pink-peony'
  | 'ivory-stargazer-lily'
  | 'royal-violet-tulip'
  | 'golden-amber-dahlia'
  | 'midnight-sapphire-iris'
  | 'coral-peach-hibiscus'
  | 'champagne-magnolia'
  | 'dusty-rose-camellia';

export type GulshanFlowerMistPhase = 'idle' | 'emerging' | 'floating' | 'retracting';

export interface GulshanFlowerEntry {
  readonly id: string;
  readonly species: GulshanFlowerSpecies;
  readonly colorHex: string;
  readonly glowHex: string;
  readonly urduText: string;
  readonly romanFallback: string;
  readonly slotIndex: number;
  readonly subtitle?: string;
}

export interface GulshanFlowersManifest {
  readonly version: number;
  readonly roomTitleUrdu: string;
  readonly roomSubtitleUrdu: string;
  readonly flowers: readonly GulshanFlowerEntry[];
}

export interface GulshanActiveMistMessage {
  readonly flowerId: string;
  readonly entry: GulshanFlowerEntry;
  readonly flowerPhase: GulshanFlowerMistPhase;
  readonly coneProgress01: number;
  readonly projectedX: number;
  readonly projectedY: number;
  readonly flowerOriginX: number;
  readonly flowerOriginY: number;
}

export interface GulshanConservatoryHudSnapshot {
  readonly active: boolean;
  readonly roomTitleUrdu: string;
  readonly activeFlowerId: string | null;
  readonly flowerPhase: GulshanFlowerMistPhase;
  readonly coneProgress01: number;
  readonly projectedX: number;
  readonly projectedY: number;
  readonly flowerOriginX: number;
  readonly flowerOriginY: number;
  readonly activeEntry: GulshanFlowerEntry | null;
  readonly activeMessages?: readonly GulshanActiveMistMessage[];
  readonly nearWaterfall: boolean;
  readonly waterfallDistM: number;
  readonly audioEnvelope01?: number;
  readonly heroFlowerCount: number;
  readonly butterflyCount?: number;
  readonly koelCount?: number;
  readonly pigeonCount?: number;
  readonly parakeetCount?: number;
  readonly bulbulCount?: number;
  readonly sunbirdCount?: number;
  readonly swanCount?: number;
  readonly sparrowCount?: number;
  readonly frogCount?: number;
  readonly footstepCount?: number;
  readonly inPuddle?: boolean;
  readonly activeWishMessage?: ActiveGardenWishMessage | null;
  readonly activeButterflyId?: string | null;
  readonly activeButterflyPhase?: ButterflyInteractionPhase | null;
  readonly activeButterflyScreenX?: number;
  readonly activeButterflyScreenY?: number;
  readonly climaxPhase?: ClimaxPhase;
  readonly climaxElapsedSec?: number;
  readonly climaxHeadlineUrdu?: string;
  readonly climaxSublineUrdu?: string;
  readonly climaxSublineEn?: string;
  readonly climaxReplayLabel?: string;
  readonly climaxContinueLabel?: string;
  readonly climaxCameraReleased?: boolean;
}

export const GULSHAN_ROOM_ID = 'ROOM_5' as const;
export const GULSHAN_ACT_ID = 'act-5' as const;
export const GULSHAN_TITLE_URDU = 'گُلشنِ معذرت — رخسار کے نام' as const;
export const GULSHAN_SUBTITLE_URDU = 'کچھ لفظ زبان پر نہیں آتے، بس دل میں رہ جاتے ہیں…' as const;

export const GULSHAN_SPECIES_LIST: readonly GulshanFlowerSpecies[] = [
  'velvet-crimson-rose',
  'blush-pink-peony',
  'ivory-stargazer-lily',
  'royal-violet-tulip',
  'golden-amber-dahlia',
  'midnight-sapphire-iris',
  'coral-peach-hibiscus',
  'champagne-magnolia',
  'dusty-rose-camellia',
];

const VALID_SPECIES = new Set<string>(GULSHAN_SPECIES_LIST);

export const DEFAULT_GULSHAN_FLOWERS_MANIFEST: GulshanFlowersManifest = {
  version: 1,
  roomTitleUrdu: GULSHAN_TITLE_URDU,
  roomSubtitleUrdu: GULSHAN_SUBTITLE_URDU,
  flowers: [
    {
      id: 'gul-01',
      species: 'velvet-crimson-rose',
      colorHex: '#b31b38',
      glowHex: '#ff7a90',
      urduText: 'رخسار، میری نادانیوں نے تمہارا دل دکھایا ہے، اور مجھے اس بات کا بے حد افسوس ہے۔',
      romanFallback: 'رخسار، میری نادانیوں نے تمہارا دل دکھایا ہے، اور مجھے اس بات کا بے حد افسوس ہے۔',
      slotIndex: 0,
      subtitle: 'مخملی سرخ گلاب',
    },
    {
      id: 'gul-02',
      species: 'ivory-stargazer-lily',
      colorHex: '#f8f2e8',
      glowHex: '#ffecc7',
      urduText: 'میں وقت کو پیچھے تو نہیں لے جا سکتا، مگر سچے دل سے معافی مانگ سکتا ہوں۔',
      romanFallback: 'میں وقت کو پیچھے تو نہیں لے جا سکتا، مگر سچے دل سے معافی مانگ سکتا ہوں۔',
      slotIndex: 1,
      subtitle: 'سفید ستارہ سوسن',
    },
    {
      id: 'gul-03',
      species: 'blush-pink-peony',
      colorHex: '#f3a1b7',
      glowHex: '#ffd1df',
      urduText: 'تمہاری ناراضگی بھی جائز ہے… میں صرف ایک موقع چاہتا ہوں سب کچھ ٹھیک کرنے کا۔',
      romanFallback: 'تمہاری ناراضگی بھی جائز ہے… میں صرف ایک موقع چاہتا ہوں سب کچھ ٹھیک کرنے کا۔',
      slotIndex: 2,
      subtitle: 'گلابی پیونی',
    },
    {
      id: 'gul-04',
      species: 'midnight-sapphire-iris',
      colorHex: '#355fb8',
      glowHex: '#8db4ff',
      urduText: 'خاموشی سے بڑھ کر کوئی سزا نہیں، کاش میں نے پہلے سمجھ لیا ہوتا۔',
      romanFallback: 'خاموشی سے بڑھ کر کوئی سزا نہیں، کاش میں نے پہلے سمجھ لیا ہوتا۔',
      slotIndex: 3,
      subtitle: 'نیلا آئرس',
    },
    {
      id: 'gul-05',
      species: 'golden-amber-dahlia',
      colorHex: '#e6a234',
      glowHex: '#ffe18c',
      urduText: 'ہر پھول کی طرح تمہاری مسکراہٹ بھی قیمتی ہے… مجھے معاف کر دو۔',
      romanFallback: 'ہر پھول کی طرح تمہاری مسکراہٹ بھی قیمتی ہے… مجھے معاف کر دو۔',
      slotIndex: 4,
      subtitle: 'سنہری ڈاہلیا',
    },
    {
      id: 'gul-06',
      species: 'royal-violet-tulip',
      colorHex: '#8a46a8',
      glowHex: '#d5a8ff',
      urduText: 'مجھ سے غلطی ہوئی، میں کوئی بہانہ نہیں کروں گا… بس تمہاری بخشش کا منتظر ہوں۔',
      romanFallback: 'مجھ سے غلطی ہوئی، میں کوئی بہانہ نہیں کروں گا… بس تمہاری بخشش کا منتظر ہوں۔',
      slotIndex: 5,
      subtitle: 'بنفشی لالہ',
    },
    {
      id: 'gul-07',
      species: 'coral-peach-hibiscus',
      colorHex: '#e86f5c',
      glowHex: '#ffbba8',
      urduText: 'کاش میرے الفاظ اُس دکھ کو کم کر سکیں جو میرے رویے نے تمہیں دیا۔',
      romanFallback: 'کاش میرے الفاظ اُس دکھ کو کم کر سکیں جو میرے رویے نے تمہیں دیا۔',
      slotIndex: 6,
      subtitle: 'مرجانی گڑہل',
    },
    {
      id: 'gul-08',
      species: 'champagne-magnolia',
      colorHex: '#f2e0c4',
      glowHex: '#fff3da',
      urduText: 'تمہارا احترام میرے لیے سب سے بڑھ کر ہے… میری ہر لغزش پر معذرت خواہ ہوں۔',
      romanFallback: 'تمہارا احترام میرے لیے سب سے بڑھ کر ہے… میری ہر لغزش پر معذرت خواہ ہوں۔',
      slotIndex: 7,
      subtitle: 'نوری چمپا',
    },
    {
      id: 'gul-09',
      species: 'dusty-rose-camellia',
      colorHex: '#cf6b7e',
      glowHex: '#ffbeca',
      urduText: 'رخسار، اگر میری باتوں نے کبھی تمہاری آنکھوں میں نمی دی ہو، تو مجھے بخش دینا۔',
      romanFallback: 'رخسار، اگر میری باتوں نے کبھی تمہاری آنکھوں میں نمی دی ہو، تو مجھے بخش دینا۔',
      slotIndex: 8,
      subtitle: 'کیمیلیا گل',
    },
    {
      id: 'gul-10',
      species: 'royal-violet-tulip',
      colorHex: '#6c3896',
      glowHex: '#c69eff',
      urduText: 'دل سے شرمندہ ہوں… آج الفاظ کم ہیں اور ندامت بہت گہری ہے۔',
      romanFallback: 'دل سے شرمندہ ہوں… آج الفاظ کم ہیں اور ندامت بہت گہری ہے۔',
      slotIndex: 9,
      subtitle: 'شاہی بنفشی لالہ',
    },
    {
      id: 'gul-11',
      species: 'golden-amber-dahlia',
      colorHex: '#f0b84a',
      glowHex: '#ffeb9e',
      urduText: 'میں جان گیا ہوں کہ جلد بازی اور بے خیالی کتنی گہری چوٹ دے جاتی ہے۔',
      romanFallback: 'میں جان گیا ہوں کہ جلد بازی اور بے خیالی کتنی گہری چوٹ دے جاتی ہے۔',
      slotIndex: 10,
      subtitle: 'زرّیں ڈاہلیا',
    },
    {
      id: 'gul-12',
      species: 'velvet-crimson-rose',
      colorHex: '#941432',
      glowHex: '#ff6f8c',
      urduText: 'جتنا دکھ تم نے سہا ہے، اس کا احساس اب ہر لمحہ مجھے کچوکے لگاتا ہے۔',
      romanFallback: 'جتنا دکھ تم نے سہا ہے، اس کا احساس اب ہر لمحہ مجھے کچوکے لگاتا ہے۔',
      slotIndex: 11,
      subtitle: 'یاقوتی گلاب',
    },
    {
      id: 'gul-13',
      species: 'champagne-magnolia',
      colorHex: '#f6ebd7',
      glowHex: '#fff9eb',
      urduText: 'پانی کی اس مدھم آواز میں بھی یہی التجا ہے کہ تمہارا دل پھر سے پرسکون ہو جائے۔',
      romanFallback: 'پانی کی اس مدھم آواز میں بھی یہی التجا ہے کہ تمہارا دل پھر سے پرسکون ہو جائے۔',
      slotIndex: 12,
      subtitle: 'موتی کنول',
    },
    {
      id: 'gul-14',
      species: 'coral-peach-hibiscus',
      colorHex: '#f28770',
      glowHex: '#ffc5b3',
      urduText: 'رخسار، تمہیں ناراض دیکھ کر سب سے زیادہ تکلیف مجھے اپنی غلطی پر ہوتی ہے۔',
      romanFallback: 'رخسار، تمہیں ناراض دیکھ کر سب سے زیادہ تکلیف مجھے اپنی غلطی پر ہوتی ہے۔',
      slotIndex: 13,
      subtitle: 'شفق گڑہل',
    },
    {
      id: 'gul-15',
      species: 'midnight-sapphire-iris',
      colorHex: '#4b7cd4',
      glowHex: '#a3c6ff',
      urduText: 'کوئی دعویٰ نہیں، کوئی ضد نہیں… صرف ایک جھکی ہوئی نگاہ اور سچی معافی ہے۔',
      romanFallback: 'کوئی دعویٰ نہیں، کوئی ضد نہیں… صرف ایک جھکی ہوئی نگاہ اور سچی معافی ہے۔',
      slotIndex: 14,
      subtitle: 'شبنم آئرس',
    },
    {
      id: 'gul-16',
      species: 'blush-pink-peony',
      colorHex: '#e688a6',
      glowHex: '#ffc2d6',
      urduText: 'میرا وعدہ ہے کہ آئندہ میں سننے اور سمجھنے میں کبھی کمی نہیں چھوڑوں گا۔',
      romanFallback: 'میرا وعدہ ہے کہ آئندہ میں سننے اور سمجھنے میں کبھی کمی نہیں چھوڑوں گا۔',
      slotIndex: 15,
      subtitle: 'گلنار پیونی',
    },
    {
      id: 'gul-17',
      species: 'ivory-stargazer-lily',
      colorHex: '#fcf6ec',
      glowHex: '#fff3d6',
      urduText: 'تمہاری قدر میرے دل میں آج بھی اتنی ہی ہے، بس میں اسے نبھانے میں چوک گیا۔',
      romanFallback: 'تمہاری قدر میرے دل میں آج بھی اتنی ہی ہے، بس میں اسے نبھانے میں چوک گیا۔',
      slotIndex: 16,
      subtitle: 'سفید سوسن',
    },
    {
      id: 'gul-18',
      species: 'dusty-rose-camellia',
      colorHex: '#ba5067',
      glowHex: '#ffadc0',
      urduText: 'بس اتنی سی التجا ہے، رخسار… جب دل مانے تو ایک بار معاف کر دینا۔',
      romanFallback: 'بس اتنی سی التجا ہے، رخسار… جب دل مانے تو ایک بار معاف کر دینا۔',
      slotIndex: 17,
      subtitle: 'آخری التجا',
    },
  ],
};

function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

export function normalizeGulshanFlowersManifest(raw: unknown): GulshanFlowersManifest {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_GULSHAN_FLOWERS_MANIFEST;
  }
  const rec = raw as Record<string, unknown>;
  const rawList = Array.isArray(rec.flowers) ? rec.flowers : null;
  if (!rawList || rawList.length === 0) {
    return DEFAULT_GULSHAN_FLOWERS_MANIFEST;
  }

  const defaults = DEFAULT_GULSHAN_FLOWERS_MANIFEST.flowers;
  const parsed: GulshanFlowerEntry[] = [];
  const limit = Math.min(20, Math.max(16, rawList.length));

  for (let i = 0; i < limit; i += 1) {
    const def = defaults[i % defaults.length]!;
    const item = rawList[i];
    if (!item || typeof item !== 'object') {
      parsed.push({ ...def, slotIndex: i });
      continue;
    }
    const obj = item as Record<string, unknown>;
    const speciesRaw = typeof obj.species === 'string' ? obj.species.trim() : def.species;
    const species: GulshanFlowerSpecies = VALID_SPECIES.has(speciesRaw)
      ? (speciesRaw as GulshanFlowerSpecies)
      : def.species;
    const urduText =
      typeof obj.urduText === 'string' ? obj.urduText.trim() : def.urduText;
    const romanFallback =
      typeof obj.romanFallback === 'string' ? obj.romanFallback.trim() : def.romanFallback;
    const id =
      typeof obj.id === 'string' && obj.id.trim().length > 0 ? obj.id.trim() : `gul-${String(i + 1).padStart(2, '0')}`;
    const slotIndex =
      typeof obj.slotIndex === 'number' && Number.isFinite(obj.slotIndex)
        ? Math.max(0, Math.min(19, Math.round(obj.slotIndex)))
        : i;
    const subtitle =
      typeof obj.subtitle === 'string' && obj.subtitle.trim().length > 0 ? obj.subtitle.trim() : def.subtitle;

    parsed.push({
      id,
      species,
      colorHex: sanitizeHexColor(obj.colorHex, def.colorHex),
      glowHex: sanitizeHexColor(obj.glowHex, def.glowHex),
      urduText,
      romanFallback,
      slotIndex,
      subtitle,
    });
  }

  return {
    version: typeof rec.version === 'number' && Number.isFinite(rec.version) ? rec.version : 1,
    roomTitleUrdu:
      typeof rec.roomTitleUrdu === 'string' && rec.roomTitleUrdu.trim().length > 0
        ? rec.roomTitleUrdu.trim()
        : GULSHAN_TITLE_URDU,
    roomSubtitleUrdu:
      typeof rec.roomSubtitleUrdu === 'string' && rec.roomSubtitleUrdu.trim().length > 0
        ? rec.roomSubtitleUrdu.trim()
        : GULSHAN_SUBTITLE_URDU,
    flowers: parsed,
  };
}

export function createInactiveGulshanHudSnapshot(): GulshanConservatoryHudSnapshot {
  return {
    active: false,
    roomTitleUrdu: GULSHAN_TITLE_URDU,
    activeFlowerId: null,
    flowerPhase: 'idle',
    coneProgress01: 0,
    projectedX: 50,
    projectedY: 50,
    flowerOriginX: 50,
    flowerOriginY: 60,
    activeEntry: null,
    activeMessages: [],
    nearWaterfall: false,
    waterfallDistM: 18,
    audioEnvelope01: 0,
    heroFlowerCount: DEFAULT_GULSHAN_FLOWERS_MANIFEST.flowers.length,
    butterflyCount: 24,
    koelCount: 3,
    pigeonCount: 8,
    parakeetCount: 4,
    bulbulCount: 4,
    sunbirdCount: 4,
    swanCount: 4,
    sparrowCount: 18,
    frogCount: 7,
    footstepCount: 0,
    inPuddle: false,
    activeWishMessage: null,
    activeButterflyId: null,
    activeButterflyPhase: null,
    activeButterflyScreenX: 50,
    activeButterflyScreenY: 50,
    climaxPhase: 'IDLE',
    climaxElapsedSec: 0,
    climaxHeadlineUrdu: '',
    climaxSublineUrdu: '',
    climaxSublineEn: '',
    climaxReplayLabel: 'دوبارہ دیکھیں',
    climaxContinueLabel: 'باغ کی سیر جاری رکھیں',
    climaxCameraReleased: false,
  };
}
