export type GardenWishLang = 'en' | 'ur' | 'rh';

export interface SecretFlowerWishConfig {
  readonly enabled: boolean;
  readonly showSubtleEntryHint: boolean;
  readonly entryHintText: string;
  readonly climaxHeadlineUrdu: string;
  readonly climaxSublineUrdu: string;
  readonly climaxSublineEn: string;
  readonly replayLabel: string;
  readonly continueLabel: string;
  readonly autoReleaseCameraSec: number;
}

export interface ButterflyWishEntry {
  readonly id: string;
  readonly colorHex: string;
  readonly lang: GardenWishLang;
  readonly badge: string;
  readonly text: string;
}

export interface CreatureWishEntry {
  readonly id: string;
  readonly lang: GardenWishLang;
  readonly text: string;
}

export interface GardenWishesManifest {
  readonly schemaVersion: number;
  readonly recipientName: string;
  readonly recipientNameUrdu: string;
  readonly secretFlower: SecretFlowerWishConfig;
  readonly butterflies: readonly ButterflyWishEntry[];
  readonly pigeons: readonly CreatureWishEntry[];
  readonly parakeets: readonly CreatureWishEntry[];
  readonly koels: readonly CreatureWishEntry[];
  readonly frogs: readonly CreatureWishEntry[];
  readonly swans: { readonly showText: boolean };
  readonly sparrows: { readonly showText: boolean };
  readonly bulbuls: { readonly showText: boolean };
  readonly sunbirds: { readonly showText: boolean };
}

export const DEFAULT_GARDEN_WISHES_MANIFEST: GardenWishesManifest = {
  schemaVersion: 1,
  recipientName: 'Rukhsar',
  recipientNameUrdu: 'رخسار',
  secretFlower: {
    enabled: true,
    showSubtleEntryHint: false,
    entryHintText: '',
    climaxHeadlineUrdu: 'مجھے معاف کر دو، رخسار',
    climaxSublineUrdu: 'کچھ لفظ زبان پر نہیں آتے، بس دل میں رہ جاتے ہیں… اور میرا دل سچے جذبے سے تمہاری معافی چاہتا ہے۔',
    climaxSublineEn: '',
    replayLabel: 'دوبارہ پڑھیں',
    continueLabel: 'خاموشی سے باغ دیکھیں',
    autoReleaseCameraSec: 12.0,
  },
  butterflies: [
    { id: 'bf-01', colorHex: '#ff7315', lang: 'ur', badge: 'معذرت', text: 'رخسار، میری ہر نادانی پر دل کی گہرائیوں سے معذرت۔' },
    { id: 'bf-02', colorHex: '#1ca7ff', lang: 'ur', badge: 'التجا', text: 'میں جانتا ہوں الفاظ زخم نہیں بھرتے، مگر ندامت سچی ہے۔' },
    { id: 'bf-03', colorHex: '#ffde24', lang: 'ur', badge: 'ندامت', text: 'تمہارا دکھ دیکھ کر آج بھی میرا دل بوجھل ہو جاتا ہے۔' },
    { id: 'bf-04', colorHex: '#ff4fa3', lang: 'ur', badge: 'اعتراف', text: 'غلطی میری تھی، کاش میں نے وقت رہتے خود کو سنبھالا ہوتا۔' },
    { id: 'bf-05', colorHex: '#1ee0a8', lang: 'ur', badge: 'دُعا', text: 'بس اتنی دعا ہے کہ تمہارے دل کا سکون پھر لوٹ آئے۔' },
    { id: 'bf-06', colorHex: '#a855ff', lang: 'ur', badge: 'معذرت', text: 'کبھی نہ چاہا تھا کہ میری وجہ سے تمہیں چوٹ پہنچے۔' },
    { id: 'bf-07', colorHex: '#ff2e4c', lang: 'ur', badge: 'التجا', text: 'اگر ممکن ہو تو ایک بار دل بڑا کر کے بخش دینا۔' },
    { id: 'bf-08', colorHex: '#ff9e2c', lang: 'ur', badge: 'ندامت', text: 'خاموش راتیں بار بار میری کمزوری مجھے یاد دلاتی ہیں۔' },
    { id: 'bf-09', colorHex: '#38e8ff', lang: 'ur', badge: 'اعتراف', text: 'میں تمہاری خاموشی کی اصل قیمت اب سمجھ پایا ہوں۔' },
    { id: 'bf-10', colorHex: '#f472b6', lang: 'ur', badge: 'معذرت', text: 'تمہاری ہر ناراضگی سر آنکھوں پر… بس معاف کر دو۔' },
    { id: 'bf-11', colorHex: '#a3e635', lang: 'ur', badge: 'التجا', text: 'آج کوئی صفائی نہیں، بس جھکی ہوئی نظر سے معافی مانگتا ہوں۔' },
    { id: 'bf-12', colorHex: '#fbbf24', lang: 'ur', badge: 'دُعا', text: 'تمہیں ہمیشہ وہ احترام ملے جس کی تم حقیقی حقدار ہو۔' },
    { id: 'bf-13', colorHex: '#fb7185', lang: 'ur', badge: 'ندامت', text: 'جلد بازی میں کہے ہوئے لفظوں کا مجھے عمر بھر قلق رہے گا۔' },
    { id: 'bf-14', colorHex: '#818cf8', lang: 'ur', badge: 'اعتراف', text: 'تم سچ میں بہتر رویے کی مستحق تھیں، رخسار۔' },
    { id: 'bf-15', colorHex: '#fff3d1', lang: 'ur', badge: 'معذرت', text: 'اس پورے باغ میں ہر خاموش روش تم سے معافی کی طالب ہے۔' },
    { id: 'bf-16', colorHex: '#ff5f8d', lang: 'ur', badge: 'التجا', text: 'جب بھی دل راضی ہو، بس اتنا بتا دینا کہ گلہ کم ہوا ہے۔' },
    { id: 'bf-17', colorHex: '#00e5a3', lang: 'ur', badge: 'دُعا', text: 'تمہاری آنکھوں میں کبھی میری وجہ سے اداسی نہ آئے۔' },
    { id: 'bf-18', colorHex: '#ffe156', lang: 'ur', badge: 'اعتراف', text: 'میں اپنی کوتاہی تسلیم کرتا ہوں، پوری سچائی کے ساتھ۔' },
    { id: 'bf-19', colorHex: '#c084fc', lang: 'ur', badge: 'معذرت', text: 'کاش آنسووں سے پہلے میں تمہارے لہجے کا دکھ پڑھ لیتا۔' },
    { id: 'bf-20', colorHex: '#ff6b35', lang: 'ur', badge: 'التجا', text: 'ایک بار پھر اعتماد کا چھوٹا سا در کھول دو، رخسار۔' },
    { id: 'bf-21', colorHex: '#56cfe1', lang: 'ur', badge: 'ندامت', text: 'بے رخی کی ہر ساعت نے مجھے بہت کچھ سکھا دیا ہے۔' },
    { id: 'bf-22', colorHex: '#f72585', lang: 'ur', badge: 'معذرت', text: 'تمہارا دل توڑ کر میں خود بھی چین سے نہیں رہ سکا۔' },
    { id: 'bf-23', colorHex: '#80ffdb', lang: 'ur', badge: 'دُعا', text: 'رخسار، تمہیں ہر پل سکون، رحمت اور آسودگی نصیب ہو۔' },
    { id: 'bf-24', colorHex: '#ffd166', lang: 'ur', badge: 'التجا', text: 'میرے گناہ بے شمار سہی، مگر یہ معذرت دل سے ہے۔' },
  ],
  pigeons: [
    { id: 'pg-01', lang: 'ur', text: 'ان سفید پروں پر صرف ایک ہی پیغام ہے: مجھے معاف کر دو، رخسار۔' },
    { id: 'pg-02', lang: 'ur', text: 'میں صلح کی یہ التجا خاموشی سے تمہارے نام بھیج رہا ہوں۔' },
    { id: 'pg-03', lang: 'ur', text: 'جو دل سے مانگی جائے، وہ معافی کبھی دیر سے نہیں آتی۔' },
    { id: 'pg-04', lang: 'ur', text: 'کوئی بحث نہیں، کوئی شکوہ نہیں… صرف سچی ندامت ہے۔' },
    { id: 'pg-05', lang: 'ur', text: 'تمہارے دل کا ہر بوجھ اتر جائے، بس یہی میری آرزو ہے۔' },
    { id: 'pg-06', lang: 'ur', text: 'اگر کبھی وقت ملے تو میرے پچھتاوے پر یقین کر لینا۔' },
    { id: 'pg-07', lang: 'ur', text: 'رخسار، تمہاری عزت ہمیشہ میرے دل میں محفوظ رہی ہے۔' },
    { id: 'pg-08', lang: 'ur', text: 'یہ ہوا بھی گواہ ہے کہ میں دل سے شرمندہ ہوں۔' },
  ],
  parakeets: [
    { id: 'pk-01', lang: 'ur', text: 'نرم لہجے میں بس ایک ہی گزارش ہے… اب ناراضگی چھوڑ دو، رخسار۔' },
    { id: 'pk-02', lang: 'ur', text: 'میری غلطیوں کی معافی آج اس خاموش باغ کی ہر شاخ مانگ رہی ہے۔' },
    { id: 'pk-03', lang: 'ur', text: 'ہمیشہ ہنستی رہو، میری نادانیوں کا سایہ تم پر کبھی نہ پڑے۔' },
    { id: 'pk-04', lang: 'ur', text: 'بس ایک دھیمی سی مسکراہٹ بتا دے گی کہ دل کچھ نرم ہوا۔' },
  ],
  koels: [
    { id: 'kl-01', lang: 'ur', text: 'اس درد بھری پکار میں میری ساری ندامت گھلی ہوئی ہے، رخسار۔' },
    { id: 'kl-02', lang: 'ur', text: 'رات ڈھلتی جا رہی ہے، مگر میری معافی کی صدا اب بھی باقی ہے۔' },
    { id: 'kl-03', lang: 'ur', text: 'خدا گواہ ہے، تمہیں دکھی دیکھنے کی ہمت مجھ میں نہیں۔' },
  ],
  frogs: [
    { id: 'fr-01', lang: 'ur', text: 'معاف کر دو ناں، رخسار… اب واقعی بہت شرمندہ ہوں۔' },
    { id: 'fr-02', lang: 'ur', text: 'کبھی کبھی دل بچہ بن جاتا ہے اور غلطی کر بیٹھتا ہے… معذرت۔' },
    { id: 'fr-03', lang: 'ur', text: 'اتنی خاموشی مت رکھو، بس ایک بار سن لو میری التجا۔' },
    { id: 'fr-04', lang: 'ur', text: 'پانی ٹھنڈا سہی، مگر میری معذرت پوری طرح گرم اور سچی ہے۔' },
    { id: 'fr-05', lang: 'ur', text: 'اب سے ہر لفظ تول کر بولوں گا… یہ پکا وعدہ ہے۔' },
    { id: 'fr-06', lang: 'ur', text: 'رخسار، ایک ہلکا سا معاف کہہ دو تو یہ دل بھی سنبھل جائے۔' },
    { id: 'fr-07', lang: 'ur', text: 'میری خطا بڑی ہے، مگر کیا تمہارا دل اس سے بڑا نہیں؟' },
  ],
  swans: { showText: false },
  sparrows: { showText: false },
  bulbuls: { showText: false },
  sunbirds: { showText: false },
};

const VALID_LANGS = new Set<GardenWishLang>(['en', 'ur', 'rh']);

function sanitizeLang(raw: unknown, fallback: GardenWishLang): GardenWishLang {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase() as GardenWishLang;
    if (VALID_LANGS.has(clean)) return clean;
  }
  return fallback;
}

function sanitizeHex(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

function sanitizeNonEmptyString(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim();
  }
  return fallback;
}

function sanitizeCreatureList(
  rawList: unknown,
  defaults: readonly CreatureWishEntry[]
): readonly CreatureWishEntry[] {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return defaults;
  }
  const out: CreatureWishEntry[] = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    const def = defaults[i % defaults.length]!;
    if (!item || typeof item !== 'object') {
      continue;
    }
    const obj = item as Record<string, unknown>;
    out.push({
      id: sanitizeNonEmptyString(obj.id, def.id),
      lang: sanitizeLang(obj.lang, def.lang),
      text: typeof obj.text === 'string' ? obj.text.trim() : def.text,
    });
  }
  return out.length > 0 ? out : defaults;
}

function sanitizeButterflyList(
  rawList: unknown,
  defaults: readonly ButterflyWishEntry[]
): readonly ButterflyWishEntry[] {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return defaults;
  }
  const out: ButterflyWishEntry[] = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    const def = defaults[i % defaults.length]!;
    if (!item || typeof item !== 'object') {
      continue;
    }
    const obj = item as Record<string, unknown>;
    out.push({
      id: sanitizeNonEmptyString(obj.id, def.id),
      colorHex: sanitizeHex(obj.colorHex, def.colorHex),
      lang: sanitizeLang(obj.lang, def.lang),
      badge: typeof obj.badge === 'string' ? obj.badge.trim() : def.badge,
      text: typeof obj.text === 'string' ? obj.text.trim() : def.text,
    });
  }
  return out.length > 0 ? out : defaults;
}

export function normalizeGardenWishesManifest(raw: unknown): GardenWishesManifest {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_GARDEN_WISHES_MANIFEST;
  }
  const rec = raw as Record<string, unknown>;
  const defSec = DEFAULT_GARDEN_WISHES_MANIFEST.secretFlower;
  const rawSec =
    rec.secretFlower && typeof rec.secretFlower === 'object'
      ? (rec.secretFlower as Record<string, unknown>)
      : {};
  const rawSwans =
    rec.swans && typeof rec.swans === 'object'
      ? (rec.swans as Record<string, unknown>)
      : {};
  const rawSparrows =
    rec.sparrows && typeof rec.sparrows === 'object'
      ? (rec.sparrows as Record<string, unknown>)
      : {};
  const rawBulbuls =
    rec.bulbuls && typeof rec.bulbuls === 'object'
      ? (rec.bulbuls as Record<string, unknown>)
      : {};
  const rawSunbirds =
    rec.sunbirds && typeof rec.sunbirds === 'object'
      ? (rec.sunbirds as Record<string, unknown>)
      : {};

  const releaseSec =
    typeof rawSec.autoReleaseCameraSec === 'number' &&
    Number.isFinite(rawSec.autoReleaseCameraSec)
      ? Math.max(4.0, Math.min(30.0, rawSec.autoReleaseCameraSec))
      : defSec.autoReleaseCameraSec;

  return {
    schemaVersion:
      typeof rec.schemaVersion === 'number' && Number.isFinite(rec.schemaVersion)
        ? rec.schemaVersion
        : 1,
    recipientName: sanitizeNonEmptyString(
      rec.recipientName,
      DEFAULT_GARDEN_WISHES_MANIFEST.recipientName
    ),
    recipientNameUrdu: sanitizeNonEmptyString(
      rec.recipientNameUrdu,
      DEFAULT_GARDEN_WISHES_MANIFEST.recipientNameUrdu
    ),
    secretFlower: {
      enabled: typeof rawSec.enabled === 'boolean' ? rawSec.enabled : defSec.enabled,
      showSubtleEntryHint:
        typeof rawSec.showSubtleEntryHint === 'boolean'
          ? rawSec.showSubtleEntryHint
          : defSec.showSubtleEntryHint,
      entryHintText:
        typeof rawSec.entryHintText === 'string'
          ? rawSec.entryHintText.trim()
          : defSec.entryHintText,
      climaxHeadlineUrdu:
        typeof rawSec.climaxHeadlineUrdu === 'string'
          ? rawSec.climaxHeadlineUrdu.trim()
          : defSec.climaxHeadlineUrdu,
      climaxSublineUrdu:
        typeof rawSec.climaxSublineUrdu === 'string'
          ? rawSec.climaxSublineUrdu.trim()
          : defSec.climaxSublineUrdu,
      climaxSublineEn:
        typeof rawSec.climaxSublineEn === 'string'
          ? rawSec.climaxSublineEn.trim()
          : defSec.climaxSublineEn,
      replayLabel: sanitizeNonEmptyString(rawSec.replayLabel, defSec.replayLabel),
      continueLabel: sanitizeNonEmptyString(rawSec.continueLabel, defSec.continueLabel),
      autoReleaseCameraSec: releaseSec,
    },
    butterflies: sanitizeButterflyList(
      rec.butterflies,
      DEFAULT_GARDEN_WISHES_MANIFEST.butterflies
    ),
    pigeons: sanitizeCreatureList(rec.pigeons, DEFAULT_GARDEN_WISHES_MANIFEST.pigeons),
    parakeets: sanitizeCreatureList(rec.parakeets, DEFAULT_GARDEN_WISHES_MANIFEST.parakeets),
    koels: sanitizeCreatureList(rec.koels, DEFAULT_GARDEN_WISHES_MANIFEST.koels),
    frogs: sanitizeCreatureList(rec.frogs, DEFAULT_GARDEN_WISHES_MANIFEST.frogs),
    swans: {
      showText: typeof rawSwans.showText === 'boolean' ? rawSwans.showText : false,
    },
    sparrows: {
      showText: typeof rawSparrows.showText === 'boolean' ? rawSparrows.showText : false,
    },
    bulbuls: {
      showText: typeof rawBulbuls.showText === 'boolean' ? rawBulbuls.showText : false,
    },
    sunbirds: {
      showText: typeof rawSunbirds.showText === 'boolean' ? rawSunbirds.showText : false,
    },
  };
}

function resolveByIdOrIndex<T extends { readonly id: string }>(
  list: readonly T[],
  fallbackList: readonly T[],
  idOrIndex?: string | number | null
): T {
  const safeList = list.length > 0 ? list : fallbackList;
  if (typeof idOrIndex === 'string' && idOrIndex.trim().length > 0) {
    const clean = idOrIndex.trim();
    const direct = safeList.find((e) => e.id === clean);
    if (direct) return direct;
    // Allow matching runtime wildlife IDs like "butterfly-03" -> "bf-03", "pigeon-fly-2" -> index 1
    const matchDigits = clean.match(/(\d+)$/);
    if (matchDigits) {
      const idx = Math.max(0, Number.parseInt(matchDigits[1]!, 10) - 1);
      return safeList[idx % safeList.length]!;
    }
  }
  if (typeof idOrIndex === 'number' && Number.isFinite(idOrIndex)) {
    const safeIdx = ((Math.floor(idOrIndex) % safeList.length) + safeList.length) % safeList.length;
    return safeList[safeIdx]!;
  }
  return safeList[0]!;
}

export function resolveButterflyWish(
  manifest: GardenWishesManifest,
  idOrIndex?: string | number | null
): ButterflyWishEntry {
  return resolveByIdOrIndex(
    manifest.butterflies,
    DEFAULT_GARDEN_WISHES_MANIFEST.butterflies,
    idOrIndex
  );
}

export function resolvePigeonWish(
  manifest: GardenWishesManifest,
  idOrIndex?: string | number | null
): CreatureWishEntry {
  return resolveByIdOrIndex(
    manifest.pigeons,
    DEFAULT_GARDEN_WISHES_MANIFEST.pigeons,
    idOrIndex
  );
}

export function resolveParakeetWish(
  manifest: GardenWishesManifest,
  idOrIndex?: string | number | null
): CreatureWishEntry {
  return resolveByIdOrIndex(
    manifest.parakeets,
    DEFAULT_GARDEN_WISHES_MANIFEST.parakeets,
    idOrIndex
  );
}

export function resolveKoelWish(
  manifest: GardenWishesManifest,
  idOrIndex?: string | number | null
): CreatureWishEntry {
  return resolveByIdOrIndex(
    manifest.koels,
    DEFAULT_GARDEN_WISHES_MANIFEST.koels,
    idOrIndex
  );
}

export function resolveFrogWish(
  manifest: GardenWishesManifest,
  idOrIndex?: string | number | null
): CreatureWishEntry {
  return resolveByIdOrIndex(
    manifest.frogs,
    DEFAULT_GARDEN_WISHES_MANIFEST.frogs,
    idOrIndex
  );
}
