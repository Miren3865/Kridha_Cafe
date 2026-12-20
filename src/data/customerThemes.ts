/**
 * The seasons and festivals the customer website can be dressed in (see services/customerTheme.ts).
 * Names and wishes are written here in English, Gujarati and Hindi; THEME_WORDS hands them to i18n.
 * Within a group, themes follow the year from January. Days of mourning are left out on purpose.
 */

/** What is in the air. gulal and firework burst, kites fly on their strings, twinkle shines in its place, sparks rise; the rest fall. */
export type Falling =
  | 'snow' | 'petal' | 'marigold' | 'drop' | 'kite' | 'heart' | 'gulal' | 'firework' | 'confetti' | 'spark' | 'twinkle' | 'feather' | 'bel' | 'leaf';
/** What hangs from the top of the welcome and home pages: only things that are really hung up. Diyas never: they stand on the floor. */
export type Garland =
  | 'lights' | 'toran' | 'leaves' | 'bunting' | 'lanterns' | 'snowcap' | 'bells' | 'kandil' | 'dhwaj' | 'prayerFlags' | 'matki' | 'jhula';
/** What covers the ground. diyas: a row of lamps in front of everything. */
export type Floor = 'rangoli' | 'pookalam' | 'river' | 'field' | 'snow' | 'hill' | 'mountains' | 'mosque' | 'diyas';
/** What stands on the ground, one to three side by side. */
export type Prop =
  | 'snowman' | 'mug' | 'palm' | 'juice' | 'umbrella' | 'firki' | 'sweets' | 'modak' | 'sugarcane' | 'pongal' | 'lamp' | 'kalash' | 'veena' | 'book'
  | 'trishul' | 'gulalPlate' | 'bonfire' | 'pichkari' | 'balloons' | 'heartBalloons' | 'gudi' | 'thali' | 'rakhiThali' | 'bow' | 'gada' | 'axe' | 'dhol'
  | 'goldPot' | 'banyan' | 'rath' | 'javara' | 'lotus' | 'flute' | 'butterPot' | 'gear' | 'garbo' | 'dandiya' | 'ravan' | 'kheer' | 'chalni' | 'anar'
  | 'soop' | 'tulsi' | 'conch' | 'charkha' | 'flagpole' | 'eggs' | 'tree' | 'gifts' | 'bouquet' | 'bathukamma';
export type Sky = 'sun' | 'moon' | 'crescent';

/** How the front of the café is decorated, the way the festival is really celebrated. */
interface Decoration {
  falling?: Falling;
  garland?: Garland;
  floor?: Floor[];
  props?: Prop[];
  sky?: Sky;
  /** Celebrated after dark: the photo of the café turns to night. */
  dark?: boolean;
  /** Colours of what is in the air and what hangs. */
  colours: string[];
}

/** A colour family's new hue (0 to 360) and how strong its colour is (1 = as in Default). */
export type Tint = [hue: number, strength: number];
export type ThemeKind = 'default' | 'season' | 'hindu' | 'national' | 'other' | 'day';

export interface CustomerTheme extends Decoration {
  id: string;
  name: string;
  /** When it fits, shown to the admin. */
  when: string;
  kind: ThemeKind;
  /** A line on the customer's welcome and home pages. */
  greeting?: string;
  /** Missing: the colours stay as in Default. */
  tint?: { night: Tint; glow: Tint; paper: Tint };
}

/** English, Gujarati, Hindi. */
type Text = readonly [en: string, gu: string, hi: string];
const words: Text[] = [];
const say = (text: Text) => {
  words.push(text);
  return text[0];
};

const MONTHS: Text[] = [
  ['January', 'જાન્યુઆરી', 'जनवरी'], ['February', 'ફેબ્રુઆરી', 'फरवरी'], ['March', 'માર્ચ', 'मार्च'], ['April', 'એપ્રિલ', 'अप्रैल'],
  ['May', 'મે', 'मई'], ['June', 'જૂન', 'जून'], ['July', 'જુલાઈ', 'जुलाई'], ['August', 'ઓગસ્ટ', 'अगस्त'],
  ['September', 'સપ્ટેમ્બર', 'सितंबर'], ['October', 'ઓક્ટોબર', 'अक्टूबर'], ['November', 'નવેમ્બર', 'नवंबर'], ['December', 'ડિસેમ્બર', 'दिसंबर'],
];
/** A festival by the moon calendar: in one month or the next. */
const month = (m: number, or?: number): Text => {
  const [a, b] = [MONTHS[m - 1], or ? MONTHS[or - 1] : undefined];
  return b ? [`${a[0]} or ${b[0]}`, `${a[1]} કે ${b[1]}`, `${a[2]} या ${b[2]}`] : a;
};
/** The same date every year. */
const date = (day: number, m: number): Text => {
  const [en, gu, hi] = MONTHS[m - 1];
  return [`${day} ${en}`, `${day} ${gu}`, `${day} ${hi}`];
};
const BY_MOON: Text = ['By the moon', 'ચાંદ પ્રમાણે', 'चांद के अनुसार'];

interface Look extends Decoration {
  night: Tint;
  glow: Tint;
  /** Instead of "Happy <name>!". */
  wish?: Text;
}

const theme = (kind: ThemeKind, id: string, name: Text, when: Text, { night, glow, wish, ...decoration }: Look): CustomerTheme => ({
  ...decoration,
  id,
  kind,
  name: say(name),
  when: say(when),
  greeting: say(wish ?? [`Happy ${name[0]}!`, `${name[1]}ની શુભેચ્છા!`, `${name[2]} की शुभकामनाएं!`]),
  tint: { night, glow, paper: [glow[0], 1.2] },
});

const MARIGOLD = ['#ff9f1c', '#ffcf33', '#ff5d3b'];
const ROSE = ['#ff5c8a', '#ffd1dc', '#e63964'];
const LOTUS = ['#ff8fb8', '#ffd0e0', '#ffc93c'];
const GOLD = ['#ffc93c', '#ffe89a', '#f2a71b'];
const FESTIVE = ['#ffd23f', '#ff5fa2', '#36cfc9', '#ff8a3d', '#8be04e'];
const TRICOLOUR = ['#ff9933', '#ffffff', '#2fae4e'];
const GREENS = ['#8be04e', '#4cae5b', '#d5f29b'];
const WHITES = ['#ffffff', '#fff3c9', '#e6ecff'];

export const DEFAULT_THEME: CustomerTheme = {
  id: 'default', name: say(['Default', 'ડિફોલ્ટ', 'डिफ़ॉल्ट']), when: say(['All year', 'આખું વર્ષ', 'पूरे साल']), kind: 'default', colours: [],
};

export const CUSTOMER_THEMES: CustomerTheme[] = [
  DEFAULT_THEME,

  /* ───────── seasons ───────── */
  theme('season', 'winter', ['Winter', 'શિયાળો', 'सर्दी'], ['November to February', 'નવેમ્બરથી ફેબ્રુઆરી', 'नवंबर से फरवरी'], {
    night: [250, 2], glow: [225, 0.6], falling: 'snow', garland: 'snowcap', floor: ['snow'], props: ['snowman', 'mug'],
    colours: ['#ffffff', '#dcefff', '#b9dcf7'],
    wish: ['Warm up with something hot', 'કંઈક ગરમાગરમ લઈને હૂંફ મેળવો', 'कुछ गरमागरम लेकर गर्माहट पाएं'],
  }),
  theme('season', 'summer', ['Summer', 'ઉનાળો', 'गर्मी'], ['March to June', 'માર્ચથી જૂન', 'मार्च से जून'], {
    night: [200, 2], glow: [98, 1.25], falling: 'petal', garland: 'bunting', props: ['palm', 'juice'], sky: 'sun',
    colours: ['#ffd23f', '#ff7f5c', '#4fd1c5', '#ffffff'],
    wish: ['Cool down with something chilled', 'કંઈક ઠંડું લઈને તાજગી મેળવો', 'कुछ ठंडा लेकर ताज़गी पाएं'],
  }),
  theme('season', 'monsoon', ['Monsoon', 'ચોમાસું', 'बरसात'], ['June to September', 'જૂનથી સપ્ટેમ્બર', 'जून से सितंबर'], {
    night: [232, 1.8], glow: [140, 0.9], falling: 'drop', garland: 'leaves', props: ['umbrella', 'mug'],
    colours: ['#a8d8f5', '#c6e6f8'],
    wish: ['Rain outside, hot snacks inside', 'બહાર વરસાદ, અંદર ગરમ નાસ્તો', 'बाहर बारिश, अंदर गरम नाश्ता'],
  }),

  /* ───────── Hindu festivals ───────── */
  theme('hindu', 'uttarayan', ['Uttarayan', 'ઉત્તરાયણ', 'उत्तरायण'], date(14, 1), {
    night: [245, 3], glow: [68, 1.2], falling: 'kite', props: ['firki', 'sweets'], sky: 'sun',
    colours: ['#ff6b4a', '#ffd23f', '#4fc3f7', '#ff8ac2', '#7ed957'],
  }),
  theme('hindu', 'pongal', ['Pongal', 'પોંગલ', 'पोंगल'], date(15, 1), {
    night: [50, 2.6], glow: [88, 1.3], falling: 'marigold', garland: 'toran', floor: ['rangoli'], props: ['sugarcane', 'pongal', 'sugarcane'], sky: 'sun',
    colours: GOLD,
  }),
  theme('hindu', 'thaipusam', ['Thaipusam', 'થાઈપૂસમ', 'थाईपुसम'], month(1, 2), {
    night: [60, 2.6], glow: [85, 1.4], falling: 'feather', garland: 'toran', props: ['lamp', 'kalash', 'lamp'],
    colours: ['#ffc93c', '#ff9f1c'],
  }),
  theme('hindu', 'vasant-panchami', ['Vasant Panchami', 'વસંત પંચમી', 'वसंत पंचमी'], month(1, 2), {
    night: [105, 2.2], glow: [98, 1.45], falling: 'marigold', garland: 'toran', floor: ['field'], props: ['veena', 'book'],
    colours: ['#ffd93b', '#ffb81c', '#fff0a3'],
  }),
  theme('hindu', 'narmada-jayanti', ['Narmada Jayanti', 'નર્મદા જયંતી', 'नर्मदा जयंती'], month(1, 2), {
    night: [215, 2.6], glow: [75, 1.1], falling: 'petal', garland: 'toran', floor: ['river'], sky: 'crescent', dark: true,
    colours: LOTUS,
  }),
  theme('hindu', 'maha-shivratri', ['Maha Shivratri', 'મહા શિવરાત્રી', 'महाशिवरात्रि'], month(2, 3), {
    night: [265, 2.4], glow: [220, 0.7], falling: 'bel', garland: 'bells', props: ['lamp', 'trishul', 'lamp'], sky: 'crescent', dark: true,
    colours: GREENS,
    wish: ['Har Har Mahadev!', 'હર હર મહાદેવ!', 'हर हर महादेव!'],
  }),
  theme('hindu', 'holi', ['Holi', 'હોળી', 'होली'], month(3), {
    night: [312, 3.4], glow: [350, 1.15], falling: 'gulal', garland: 'bunting', props: ['gulalPlate', 'bonfire', 'pichkari'],
    colours: ['#ff2e8a', '#ffcf1f', '#19c5dd', '#5fd13a', '#9a4dff', '#ff6a1f'],
  }),
  theme('hindu', 'dhuleti', ['Dhuleti', 'ધુળેટી', 'धुलेंडी'], month(3), {
    night: [350, 3], glow: [80, 1.3], falling: 'gulal', garland: 'bunting', props: ['pichkari', 'gulalPlate', 'balloons'],
    colours: ['#ff6a1f', '#ff2e8a', '#5fd13a', '#19c5dd', '#ffcf1f'],
  }),
  theme('hindu', 'gudi-padwa', ['Gudi Padwa', 'ગુડી પડવો', 'गुड़ी पड़वा'], month(3, 4), {
    night: [40, 3], glow: [85, 1.3], falling: 'marigold', garland: 'toran', floor: ['rangoli'], props: ['gudi', 'kalash'],
    colours: MARIGOLD,
  }),
  theme('hindu', 'ugadi', ['Ugadi', 'ઉગાદી', 'उगादि'], month(3, 4), {
    night: [140, 2.4], glow: [90, 1.3], falling: 'marigold', garland: 'toran', floor: ['rangoli'], props: ['kalash', 'thali'],
    colours: ['#ffcf33', '#ff9f1c', '#8be04e'],
  }),
  theme('hindu', 'cheti-chand', ['Cheti Chand', 'ચેટીચંડ', 'चेटीचंड'], month(3, 4), {
    night: [235, 2.8], glow: [80, 1.1], falling: 'petal', garland: 'toran', floor: ['river'], props: ['lamp'], sky: 'crescent', dark: true,
    colours: WHITES,
    wish: ['Jhulelal Jayanti greetings!', 'ઝુલેલાલ જયંતીની શુભેચ્છા!', 'झूलेलाल जयंती की शुभकामनाएं!'],
  }),
  theme('hindu', 'chaitra-navratri', ['Chaitra Navratri', 'ચૈત્રી નવરાત્રિ', 'चैत्र नवरात्रि'], month(3, 4), {
    night: [15, 3.4], glow: [80, 1.3], falling: 'petal', garland: 'toran', props: ['lamp', 'kalash', 'lamp'],
    colours: ['#ff4d4d', '#ffcf33', '#ff9f1c'],
    wish: ['Jai Mata Di!', 'જય માતા દી!', 'जय माता दी!'],
  }),
  theme('hindu', 'ram-navami', ['Ram Navami', 'રામ નવમી', 'राम नवमी'], month(3, 4), {
    night: [48, 3.2], glow: [72, 1.4], falling: 'marigold', garland: 'dhwaj', props: ['lamp', 'bow', 'lamp'],
    colours: ['#ff9933', '#ffcf33', '#ff7a1a'],
    wish: ['Jai Shri Ram!', 'જય શ્રી રામ!', 'जय श्री राम!'],
  }),
  theme('hindu', 'swaminarayan-jayanti', ['Swaminarayan Jayanti', 'સ્વામિનારાયણ જયંતી', 'स्वामीनारायण जयंती'], month(3, 4), {
    night: [30, 2.8], glow: [78, 1.25], falling: 'petal', garland: 'toran', props: ['lamp', 'lotus', 'lamp'],
    colours: ['#ff9933', '#ffe08a', '#ff5c8a'],
    wish: ['Jai Swaminarayan!', 'જય સ્વામિનારાયણ!', 'जय स्वामीनारायण!'],
  }),
  theme('hindu', 'hanuman-jayanti', ['Hanuman Jayanti', 'હનુમાન જયંતી', 'हनुमान जयंती'], month(4), {
    night: [32, 3.6], glow: [62, 1.4], falling: 'petal', garland: 'dhwaj', props: ['lamp', 'gada', 'sweets'],
    colours: ['#ff7a1a', '#ffb347', '#e63922'],
    wish: ['Jai Bajrangbali!', 'જય બજરંગબલી!', 'जय बजरंगबली!'],
  }),
  theme('hindu', 'vishu', ['Vishu', 'વિષુ', 'विषु'], month(4), {
    night: [130, 2.2], glow: [98, 1.45], falling: 'marigold', garland: 'toran', props: ['lamp', 'goldPot', 'lamp'],
    colours: ['#ffdf3b', '#ffc400'],
  }),
  theme('hindu', 'tamil-new-year', ['Tamil New Year', 'તમિલ નવું વર્ષ', 'तमिल नव वर्ष'], date(14, 4), {
    night: [20, 3], glow: [88, 1.3], falling: 'marigold', garland: 'toran', floor: ['rangoli'], props: ['lamp', 'kalash', 'lamp'],
    colours: MARIGOLD,
    wish: ['Happy Puthandu!', 'પુથાંડુની શુભેચ્છા!', 'पुथांडु की शुभकामनाएं!'],
  }),
  theme('hindu', 'bihu', ['Bihu', 'બિહુ', 'बिहू'], month(4), {
    night: [25, 3.2], glow: [95, 1.1], falling: 'petal', garland: 'bunting', floor: ['field'], props: ['dhol'],
    colours: ['#e63922', '#ffffff', '#ffcf33'],
  }),
  theme('hindu', 'poila-baisakh', ['Poila Baisakh', 'પોઈલા બૈશાખ', 'पोइला बैशाख'], month(4), {
    night: [18, 3.4], glow: [70, 0.9], falling: 'petal', garland: 'bunting', floor: ['rangoli'], props: ['kalash', 'sweets'],
    colours: ['#ff4d4d', '#ffffff', '#ffcf33'],
  }),
  theme('hindu', 'parshuram-jayanti', ['Parshuram Jayanti', 'પરશુરામ જયંતી', 'परशुराम जयंती'], month(4, 5), {
    night: [55, 2.8], glow: [75, 1.35], falling: 'marigold', garland: 'dhwaj', props: ['lamp', 'axe', 'lamp'],
    colours: MARIGOLD,
  }),
  theme('hindu', 'akshaya-tritiya', ['Akshaya Tritiya', 'અખાત્રીજ', 'अक्षय तृतीया'], month(4, 5), {
    night: [75, 2.4], glow: [90, 1.45], falling: 'marigold', garland: 'toran', floor: ['rangoli'], props: ['goldPot', 'kalash'],
    colours: GOLD,
  }),
  theme('hindu', 'ganga-dussehra', ['Ganga Dussehra', 'ગંગા દશેરા', 'गंगा दशहरा'], month(5, 6), {
    night: [225, 2.8], glow: [78, 1.1], falling: 'petal', garland: 'bells', floor: ['river'], dark: true,
    colours: LOTUS,
    wish: ['Har Har Gange!', 'હર હર ગંગે!', 'हर हर गंगे!'],
  }),
  theme('hindu', 'vat-savitri', ['Vat Savitri', 'વટ સાવિત્રી', 'वट सावित्री'], month(5, 6), {
    night: [150, 2.6], glow: [55, 1.1], falling: 'leaf', props: ['banyan', 'thali'],
    colours: GREENS,
  }),
  theme('hindu', 'rath-yatra', ['Rath Yatra', 'રથયાત્રા', 'रथ यात्रा'], month(6, 7), {
    night: [28, 3.4], glow: [92, 1.35], falling: 'marigold', garland: 'dhwaj', props: ['rath'],
    colours: ['#ffcf33', '#e63922', '#2fa65a'],
    wish: ['Jai Jagannath!', 'જય જગન્નાથ!', 'जय जगन्नाथ!'],
  }),
  theme('hindu', 'gauri-vrat', ['Gauri Vrat', 'ગૌરી વ્રત', 'गौरी व्रत'], month(7), {
    night: [345, 2.8], glow: [140, 0.9], falling: 'leaf', garland: 'leaves', props: ['javara', 'thali', 'javara'],
    colours: GREENS,
  }),
  theme('hindu', 'guru-purnima', ['Guru Purnima', 'ગુરુ પૂર્ણિમા', 'गुरु पूर्णिमा'], month(7), {
    night: [280, 2], glow: [82, 1.1], falling: 'petal', garland: 'toran', props: ['lamp', 'book', 'lotus'], sky: 'moon', dark: true,
    colours: ['#ffd0e0', '#ffe08a'],
  }),
  theme('hindu', 'shravan', ['Shravan', 'શ્રાવણ', 'सावन'], month(7, 8), {
    night: [160, 2.6], glow: [190, 0.8], falling: 'bel', garland: 'bells', props: ['lamp', 'trishul', 'lamp'],
    colours: GREENS,
    wish: ['Om Namah Shivay!', 'ૐ નમઃ શિવાય!', 'ॐ नमः शिवाय!'],
  }),
  theme('hindu', 'hariyali-teej', ['Hariyali Teej', 'હરિયાળી ત્રીજ', 'हरियाली तीज'], month(7, 8), {
    night: [145, 3.2], glow: [350, 0.9], falling: 'leaf', garland: 'jhula', floor: ['field'],
    colours: GREENS,
  }),
  theme('hindu', 'nag-panchami', ['Nag Panchami', 'નાગ પાંચમ', 'नाग पंचमी'], month(7, 8), {
    night: [175, 2.4], glow: [85, 1.2], falling: 'petal', garland: 'leaves', props: ['lamp', 'butterPot', 'lamp'],
    colours: ['#ffffff', '#ffe08a', '#b7e36b'],
  }),
  theme('hindu', 'raksha-bandhan', ['Raksha Bandhan', 'રક્ષાબંધન', 'रक्षाबंधन'], month(8), {
    night: [8, 3.2], glow: [78, 1.2], falling: 'petal', garland: 'toran', props: ['rakhiThali', 'sweets'],
    colours: ['#ff4d6d', '#ffcf33', '#ff9f1c'],
  }),
  theme('hindu', 'varalakshmi', ['Varalakshmi Vratam', 'વરલક્ષ્મી વ્રતમ', 'वरलक्ष्मी व्रतम'], month(8), {
    night: [355, 3.2], glow: [88, 1.35], falling: 'petal', garland: 'toran', floor: ['rangoli'], props: ['lotus', 'kalash', 'lotus'],
    colours: LOTUS,
  }),
  theme('hindu', 'randhan-chhath', ['Randhan Chhath', 'રાંધણ છઠ', 'रांधण छठ'], month(8, 9), {
    night: [35, 2.8], glow: [65, 1.3], falling: 'spark', garland: 'toran', props: ['sweets', 'pongal'],
    colours: MARIGOLD,
  }),
  theme('hindu', 'shitala-satam', ['Shitala Satam', 'શીતળા સાતમ', 'शीतला सातम'], month(8, 9), {
    night: [210, 2.2], glow: [170, 0.7], falling: 'petal', garland: 'leaves', props: ['kalash', 'thali'],
    colours: ['#ffffff', '#bfeee0', '#ffd0e0'],
  }),
  theme('hindu', 'janmashtami', ['Janmashtami', 'જન્માષ્ટમી', 'जन्माष्टमी'], month(8, 9), {
    night: [252, 3.6], glow: [95, 1.3], falling: 'feather', garland: 'matki', props: ['flute', 'butterPot'], sky: 'crescent', dark: true,
    colours: ['#ffc93c', '#ff9f1c', '#2fa6a0'],
    wish: ['Jai Shri Krishna!', 'જય શ્રી કૃષ્ણ!', 'जय श्री कृष्ण!'],
  }),
  theme('hindu', 'kevda-teej', ['Kevda Teej', 'કેવડા ત્રીજ', 'हरतालिका तीज'], month(8, 9), {
    night: [335, 3], glow: [100, 1.1], falling: 'leaf', garland: 'leaves', props: ['kalash', 'thali'],
    colours: ['#d5f29b', '#8be04e', '#ffe08a'],
  }),
  theme('hindu', 'ganesh', ['Ganesh Chaturthi', 'ગણેશ ચતુર્થી', 'गणेश चतुर्थी'], month(8, 9), {
    night: [42, 3], glow: [75, 1.35], falling: 'marigold', garland: 'toran', props: ['dhol', 'modak', 'kalash'],
    colours: MARIGOLD,
    wish: ['Ganpati Bappa Morya!', 'ગણપતિ બાપ્પા મોરયા!', 'गणपति बाप्पा मोरया!'],
  }),
  theme('hindu', 'onam', ['Onam', 'ઓણમ', 'ओणम'], month(8, 9), {
    night: [125, 2.4], glow: [92, 1.3], falling: 'marigold', garland: 'toran', floor: ['pookalam'], props: ['lamp', 'lamp'],
    colours: ['#ffcf33', '#ff7a1a', '#ffffff', '#e0439a'],
  }),
  theme('hindu', 'radha-ashtami', ['Radha Ashtami', 'રાધા અષ્ટમી', 'राधा अष्टमी'], month(8, 9), {
    night: [345, 3.2], glow: [355, 1], falling: 'petal', garland: 'jhula', props: ['lotus', 'flute'],
    colours: LOTUS,
    wish: ['Radhe Radhe!', 'રાધે રાધે!', 'राधे राधे!'],
  }),
  theme('hindu', 'anant-chaturdashi', ['Anant Chaturdashi', 'અનંત ચૌદસ', 'अनंत चतुर्दशी'], month(9), {
    night: [22, 3.4], glow: [70, 1.35], falling: 'gulal', garland: 'dhwaj', props: ['dhol', 'modak', 'dhol'],
    colours: ['#ff3b3b', '#ff9f1c', '#ffcf33'],
    wish: ['Ganpati Bappa, come early next year!', 'ગણપતિ બાપ્પા મોરયા, આવતા વર્ષે જલ્દી આવજો!', 'गणपति बाप्पा मोरया, अगले बरस तू जल्दी आ!'],
  }),
  theme('hindu', 'vishwakarma-puja', ['Vishwakarma Puja', 'વિશ્વકર્મા પૂજા', 'विश्वकर्मा पूजा'], date(17, 9), {
    night: [240, 2.2], glow: [70, 1.2], falling: 'kite', garland: 'toran', props: ['gear', 'thali'],
    colours: MARIGOLD,
  }),
  theme('hindu', 'navratri', ['Navratri', 'નવરાત્રિ', 'नवरात्रि'], month(9, 10), {
    night: [340, 3.4], glow: [72, 1.2], falling: 'twinkle', garland: 'bunting', props: ['dandiya', 'garbo', 'dandiya'], dark: true,
    colours: FESTIVE,
  }),
  theme('hindu', 'bathukamma', ['Bathukamma', 'બતુકમ્મા', 'बतुकम्मा'], month(9, 10), {
    night: [325, 3], glow: [85, 1.3], falling: 'marigold', garland: 'toran', props: ['lamp', 'bathukamma', 'lamp'],
    colours: ['#ff5fa2', '#ffcf33', '#ff8a3d', '#b57bff'],
  }),
  theme('hindu', 'durga-puja', ['Durga Puja', 'દુર્ગા પૂજા', 'दुर्गा पूजा'], month(9, 10), {
    night: [20, 3.8], glow: [60, 0.9], falling: 'petal', garland: 'lights', props: ['dhol', 'kalash', 'dhol'], dark: true,
    colours: ['#ff3b3b', '#ffffff', '#ffcf33'],
  }),
  theme('hindu', 'dussehra', ['Dussehra', 'દશેરા', 'दशहरा'], month(9, 10), {
    night: [38, 3.4], glow: [60, 1.4], falling: 'firework', garland: 'toran', props: ['bow', 'ravan'], dark: true,
    colours: ['#ff7a1a', '#ffcf33', '#ff3b3b'],
  }),
  theme('hindu', 'sharad-purnima', ['Sharad Purnima', 'શરદ પૂર્ણિમા', 'शरद पूर्णिमा'], month(10), {
    night: [270, 2.2], glow: [95, 0.6], falling: 'twinkle', garland: 'lights', props: ['dandiya', 'kheer', 'dandiya'], sky: 'moon', dark: true,
    colours: WHITES,
  }),
  theme('hindu', 'karwa-chauth', ['Karwa Chauth', 'કરવા ચોથ', 'करवा चौथ'], month(10, 11), {
    night: [12, 3.6], glow: [85, 1.1], falling: 'twinkle', garland: 'lights', props: ['chalni', 'thali'], sky: 'moon', dark: true,
    colours: ['#fff3c9', '#ffe08a'],
  }),
  theme('hindu', 'vagh-baras', ['Vagh Baras', 'વાઘ બારસ', 'वाघ बारस'], month(10, 11), {
    night: [65, 2.8], glow: [70, 1.4], falling: 'marigold', garland: 'toran', floor: ['rangoli', 'diyas'], dark: true,
    colours: MARIGOLD,
  }),
  theme('hindu', 'dhanteras', ['Dhanteras', 'ધનતેરસ', 'धनतेरस'], month(10, 11), {
    night: [5, 3], glow: [92, 1.5], falling: 'twinkle', garland: 'lights', floor: ['diyas'], props: ['goldPot', 'kalash'], dark: true,
    colours: GOLD,
  }),
  theme('hindu', 'kali-chaudas', ['Kali Chaudas', 'કાળી ચૌદસ', 'काली चौदस'], month(10, 11), {
    night: [290, 1.4], glow: [55, 1.4], falling: 'spark', garland: 'lights', floor: ['diyas'], dark: true,
    colours: ['#ff8a3d', '#ffc145'],
  }),
  theme('hindu', 'diwali', ['Diwali', 'દિવાળી', 'दिवाली'], month(10, 11), {
    night: [300, 2.8], glow: [74, 1.3], falling: 'firework', garland: 'kandil', floor: ['rangoli', 'diyas'], props: ['anar', 'anar'], dark: true,
    colours: ['#ffc145', '#ff5fa2', '#7fe3ff', '#ffe7a3', '#9dff8a'],
  }),
  theme('hindu', 'kali-puja', ['Kali Puja', 'કાળી પૂજા', 'काली पूजा'], month(10, 11), {
    night: [15, 2.6], glow: [35, 1.2], falling: 'firework', garland: 'lights', floor: ['diyas'], props: ['lamp', 'lamp'], dark: true,
    colours: ['#ff2f2f', '#ff6b4a', '#ffc145'],
  }),
  theme('hindu', 'gujarati-new-year', ['Gujarati New Year', 'બેસતું વર્ષ', 'गुजराती नया साल'], month(10, 11), {
    night: [10, 3.4], glow: [86, 1.4], falling: 'marigold', garland: 'toran', floor: ['rangoli'], props: ['book', 'sweets'],
    colours: ['#ffc93c', '#ff5d3b', '#ff9f1c'],
    wish: ['Nutan Varshabhinandan!', 'નૂતન વર્ષાભિનંદન!', 'नूतन वर्षाभिनंदन!'],
  }),
  theme('hindu', 'govardhan-puja', ['Govardhan Puja', 'ગોવર્ધન પૂજા', 'गोवर्धन पूजा'], month(10, 11), {
    night: [135, 2.8], glow: [88, 1.3], falling: 'feather', garland: 'toran', floor: ['hill'], props: ['sweets', 'thali'],
    colours: ['#ffc93c', '#8be04e'],
  }),
  theme('hindu', 'bhai-beej', ['Bhai Beej', 'ભાઈ બીજ', 'भाई दूज'], month(10, 11), {
    night: [330, 3], glow: [78, 1.25], falling: 'petal', garland: 'toran', floor: ['rangoli'], props: ['thali', 'sweets'],
    colours: ['#ff5fa2', '#ffcf33', '#ff9f1c'],
  }),
  theme('hindu', 'labh-pancham', ['Labh Pancham', 'લાભ પાંચમ', 'लाभ पंचमी'], month(10, 11), {
    night: [165, 2.6], glow: [90, 1.45], falling: 'marigold', garland: 'toran', floor: ['rangoli'], props: ['book', 'goldPot'],
    colours: GOLD,
  }),
  theme('hindu', 'chhath-puja', ['Chhath Puja', 'છઠ પૂજા', 'छठ पूजा'], month(10, 11), {
    night: [45, 3.2], glow: [58, 1.4], falling: 'petal', floor: ['river'], props: ['sugarcane', 'soop', 'sugarcane'], sky: 'sun',
    colours: ['#ffb347', '#ffd98a'],
  }),
  theme('hindu', 'jalaram-jayanti', ['Jalaram Jayanti', 'જલારામ જયંતી', 'जलाराम जयंती'], month(10, 11), {
    night: [52, 2.6], glow: [82, 1.2], falling: 'marigold', garland: 'dhwaj', props: ['lamp', 'sweets', 'lamp'],
    colours: MARIGOLD,
    wish: ['Jai Jalaram!', 'જય જલારામ!', 'जय जलाराम!'],
  }),
  theme('hindu', 'tulsi-vivah', ['Tulsi Vivah', 'તુલસી વિવાહ', 'तुलसी विवाह'], month(11), {
    night: [148, 2.8], glow: [350, 1], falling: 'petal', garland: 'toran', floor: ['diyas'], props: ['sugarcane', 'tulsi', 'sugarcane'], dark: true,
    colours: ['#ff5c8a', '#ffcf33', '#8be04e'],
  }),
  theme('hindu', 'dev-diwali', ['Dev Diwali', 'દેવ દિવાળી', 'देव दिवाली'], month(11), {
    night: [268, 3.2], glow: [72, 1.35], falling: 'firework', garland: 'lights', floor: ['river'], sky: 'moon', dark: true,
    colours: ['#ffc145', '#ff8a3d'],
  }),
  theme('hindu', 'karthigai-deepam', ['Karthigai Deepam', 'કાર્તિગઈ દીપમ', 'कार्तिगई दीपम'], month(11, 12), {
    night: [30, 2.4], glow: [68, 1.45], falling: 'spark', garland: 'toran', floor: ['rangoli', 'diyas'], props: ['lamp', 'lamp'], sky: 'moon', dark: true,
    colours: ['#ffb52e', '#ff8a3d'],
  }),
  theme('hindu', 'gita-jayanti', ['Gita Jayanti', 'ગીતા જયંતી', 'गीता जयंती'], month(12), {
    night: [240, 3.2], glow: [66, 1.3], falling: 'feather', garland: 'bells', props: ['conch', 'book', 'lamp'],
    colours: ['#ffc93c', '#ff9933'],
  }),
  theme('hindu', 'dattatreya-jayanti', ['Dattatreya Jayanti', 'દત્તાત્રેય જયંતી', 'दत्तात्रेय जयंती'], month(12), {
    night: [58, 3], glow: [76, 1.3], falling: 'petal', garland: 'dhwaj', props: ['lamp', 'kalash', 'lamp'],
    colours: MARIGOLD,
    wish: ['Jai Gurudev Datt!', 'જય ગુરુદેવ દત્ત!', 'जय गुरुदेव दत्त!'],
  }),
  theme('hindu', 'vaikuntha-ekadashi', ['Vaikuntha Ekadashi', 'વૈકુંઠ એકાદશી', 'वैकुंठ एकादशी'], month(12, 1), {
    night: [258, 3], glow: [90, 1.3], falling: 'petal', garland: 'toran', props: ['conch', 'lotus', 'lamp'],
    colours: LOTUS,
  }),

  /* ───────── national days ───────── */
  theme('national', 'republic-day', ['Republic Day', 'પ્રજાસત્તાક દિવસ', 'गणतंत्र दिवस'], date(26, 1), {
    night: [262, 2.8], glow: [62, 1.2], falling: 'confetti', garland: 'bunting', props: ['flagpole'],
    colours: TRICOLOUR,
  }),
  theme('national', 'gujarat-day', ['Gujarat Day', 'ગુજરાત દિવસ', 'गुजरात दिवस'], date(1, 5), {
    night: [35, 3], glow: [80, 1.35], falling: 'confetti', garland: 'bunting', props: ['dandiya', 'garbo', 'dandiya'],
    colours: FESTIVE,
    wish: ['Jai Jai Garvi Gujarat!', 'જય જય ગરવી ગુજરાત!', 'जय जय गरवी गुजरात!'],
  }),
  theme('national', 'independence-day', ['Independence Day', 'સ્વતંત્રતા દિવસ', 'स्वतंत्रता दिवस'], date(15, 8), {
    night: [150, 2.6], glow: [60, 1.25], falling: 'kite', garland: 'bunting', props: ['flagpole'],
    colours: TRICOLOUR,
    wish: ['Jai Hind!', 'જય હિન્દ!', 'जय हिन्द!'],
  }),
  theme('national', 'gandhi-jayanti', ['Gandhi Jayanti', 'ગાંધી જયંતી', 'गांधी जयंती'], date(2, 10), {
    night: [70, 1.6], glow: [85, 0.8], falling: 'petal', garland: 'bunting', props: ['charkha'],
    colours: TRICOLOUR,
  }),

  /* ───────── other festivals of India ───────── */
  theme('other', 'guru-gobind-jayanti', ['Guru Gobind Singh Jayanti', 'ગુરુ ગોવિંદ સિંહ જયંતી', 'गुरु गोबिंद सिंह जयंती'], month(12, 1), {
    night: [258, 3.2], glow: [66, 1.35], falling: 'petal', garland: 'lights', floor: ['diyas'], dark: true,
    colours: ['#ff9933', '#ffcf33', '#ffffff'],
  }),
  theme('other', 'lohri', ['Lohri', 'લોહરી', 'लोहड़ी'], date(13, 1), {
    night: [40, 3.2], glow: [58, 1.5], falling: 'spark', garland: 'lights', props: ['dhol', 'bonfire', 'sweets'], dark: true,
    colours: ['#ff7a1a', '#ffcf33', '#ff3b3b'],
  }),
  theme('other', 'losar', ['Losar', 'લોસર', 'लोसर'], month(2, 3), {
    night: [255, 2.6], glow: [85, 1.2], falling: 'snow', garland: 'prayerFlags', floor: ['mountains'],
    colours: ['#4fa3ff', '#ffffff', '#ff4d4d', '#4cc26b', '#ffd23f'],
  }),
  theme('other', 'navroz', ['Navroz', 'નવરોઝ', 'नवरोज़'], month(3, 8), {
    night: [320, 2.6], glow: [85, 1.1], falling: 'petal', garland: 'toran', floor: ['rangoli'], props: ['lamp', 'thali', 'bouquet'],
    colours: ROSE,
    wish: ['Navroz Mubarak!', 'નવરોઝ મુબારક!', 'नवरोज़ मुबारक!'],
  }),
  theme('other', 'eid', ['Eid ul-Fitr', 'ઈદ ઉલ-ફિત્ર', 'ईद उल-फ़ित्र'], BY_MOON, {
    night: [172, 2.2], glow: [92, 1.1], falling: 'twinkle', garland: 'lanterns', floor: ['mosque'], sky: 'crescent', dark: true,
    colours: ['#ffe08a', '#fff6d6', '#8fe3c0'],
    wish: ['Eid Mubarak!', 'ઈદ મુબારક!', 'ईद मुबारक!'],
  }),
  theme('other', 'mahavir-jayanti', ['Mahavir Jayanti', 'મહાવીર જયંતી', 'महावीर जयंती'], month(3, 4), {
    night: [88, 2], glow: [80, 1.1], falling: 'petal', garland: 'dhwaj', props: ['lamp', 'lotus', 'lamp'],
    colours: ['#ffd0e0', '#ffe08a', '#ffffff'],
    wish: ['Jai Jinendra!', 'જય જિનેન્દ્ર!', 'जय जिनेन्द्र!'],
  }),
  theme('other', 'easter', ['Easter', 'ઈસ્ટર', 'ईस्टर'], month(3, 4), {
    night: [295, 2], glow: [100, 0.9], falling: 'petal', garland: 'bunting', props: ['eggs', 'bouquet'],
    colours: ['#ffc2e2', '#c9f0b5', '#fff0a3', '#bfe3ff'],
  }),
  theme('other', 'baisakhi', ['Baisakhi', 'બૈસાખી', 'बैसाखी'], month(4), {
    night: [80, 2.6], glow: [85, 1.4], falling: 'petal', garland: 'bunting', floor: ['field'], props: ['dhol'],
    colours: ['#ffc93c', '#ff8a3d', '#8be04e'],
  }),
  theme('other', 'buddha-purnima', ['Buddha Purnima', 'બુદ્ધ પૂર્ણિમા', 'बुद्ध पूर्णिमा'], month(5), {
    night: [62, 2], glow: [88, 1], falling: 'petal', garland: 'lanterns', props: ['lamp', 'lotus', 'lamp'], sky: 'moon', dark: true,
    colours: ['#ffe08a', '#fff6d6', '#ffd0e0'],
  }),
  theme('other', 'bakri-eid', ['Eid ul-Adha', 'ઈદ ઉલ-અઝહા', 'ईद उल-अज़हा'], BY_MOON, {
    night: [190, 2.4], glow: [85, 0.9], falling: 'twinkle', garland: 'lanterns', floor: ['mosque'], sky: 'crescent', dark: true,
    colours: ['#ffe08a', '#fff6d6'],
    wish: ['Eid al-Adha Mubarak!', 'ઈદ અલ-અઝહા મુબારક!', 'ईद अल-अज़हा मुबारक!'],
  }),
  theme('other', 'paryushan', ['Paryushan', 'પર્યુષણ', 'पर्यूषण'], month(8, 9), {
    night: [72, 1.8], glow: [85, 0.8], falling: 'petal', garland: 'toran', props: ['lamp', 'book', 'lamp'],
    colours: ['#ffffff', '#ffe08a'],
    wish: ['Micchami Dukkadam', 'મિચ્છામિ દુક્કડમ', 'मिच्छामि दुक्कड़म'],
  }),
  theme('other', 'milad-un-nabi', ['Milad un-Nabi', 'ઈદ-એ-મિલાદ', 'ईद-ए-मिलाद'], BY_MOON, {
    night: [155, 2.8], glow: [95, 0.9], falling: 'twinkle', garland: 'lights', floor: ['mosque'], sky: 'crescent', dark: true,
    colours: ['#8fe3a0', '#fff6d6', '#ffe08a'],
    wish: ['Eid Milad un-Nabi Mubarak!', 'ઈદ-એ-મિલાદ મુબારક!', 'ईद-ए-मिलाद मुबारक!'],
  }),
  theme('other', 'guru-nanak-jayanti', ['Guru Nanak Jayanti', 'ગુરુ નાનક જયંતી', 'गुरु नानक जयंती'], month(11), {
    night: [250, 2.8], glow: [72, 1.35], falling: 'firework', garland: 'lights', floor: ['diyas'], sky: 'moon', dark: true,
    colours: ['#ffc145', '#ff9933', '#ffffff'],
  }),
  theme('other', 'hornbill', ['Hornbill Festival', 'હોર્નબિલ ફેસ્ટિવલ', 'हॉर्नबिल फेस्टिवल'], month(12), {
    night: [28, 2.6], glow: [75, 1], falling: 'spark', garland: 'bunting', props: ['dhol', 'bonfire', 'dhol'], dark: true,
    colours: ['#e63922', '#ffffff', '#ffcf33', '#3a3a3a'],
  }),
  theme('other', 'christmas', ['Christmas', 'ક્રિસમસ', 'क्रिसमस'], date(25, 12), {
    night: [22, 3.4], glow: [82, 1], falling: 'snow', garland: 'lights', floor: ['snow'], props: ['tree', 'gifts'], dark: true,
    colours: ['#ffffff', '#ff5b4d', '#ffd166', '#4cc26b'],
    wish: ['Merry Christmas!', 'મેરી ક્રિસમસ!', 'मेरी क्रिसमस!'],
  }),

  /* ───────── special days ───────── */
  theme('day', 'new-year', ['New Year', 'નવું વર્ષ', 'नया साल'], date(1, 1), {
    night: [285, 1.6], glow: [92, 1.15], falling: 'firework', garland: 'lights', props: ['balloons', 'gifts', 'balloons'], dark: true,
    colours: ['#ffd75e', '#fff3c9', '#c9a6ff', '#ff8fb8'],
    wish: ['Happy New Year!', 'નવા વર્ષની શુભેચ્છા!', 'नए साल की शुभकामनाएं!'],
  }),
  theme('day', 'valentine', ["Valentine's Day", 'વેલેન્ટાઇન ડે', 'वैलेंटाइन डे'], date(14, 2), {
    night: [5, 3.2], glow: [8, 0.95], falling: 'heart', garland: 'lights', props: ['heartBalloons', 'gifts'],
    colours: ['#ff7d95', '#ffc2cf', '#ff4d6d'],
  }),
  theme('day', 'womens-day', ["Women's Day", 'મહિલા દિવસ', 'महिला दिवस'], date(8, 3), {
    night: [308, 2.8], glow: [330, 0.9], falling: 'petal', garland: 'bunting', props: ['bouquet', 'balloons'],
    colours: ['#c77dff', '#ffd0e0', '#ffffff'],
  }),
  theme('day', 'mothers-day', ["Mother's Day", 'માતૃ દિવસ', 'मातृ दिवस'], month(5), {
    night: [350, 2.6], glow: [20, 0.9], falling: 'heart', garland: 'bunting', props: ['bouquet', 'gifts'],
    colours: ROSE,
  }),
  theme('day', 'fathers-day', ["Father's Day", 'પિતૃ દિવસ', 'पितृ दिवस'], month(6), {
    night: [240, 2.2], glow: [75, 1], falling: 'confetti', garland: 'bunting', props: ['balloons', 'gifts'],
    colours: ['#7fb8ff', '#ffd23f', '#ffffff'],
  }),
  theme('day', 'friendship-day', ['Friendship Day', 'ફ્રેન્ડશિપ ડે', 'फ्रेंडशिप डे'], month(8), {
    night: [205, 2.6], glow: [60, 1.2], falling: 'confetti', garland: 'bunting', props: ['balloons', 'juice', 'balloons'],
    colours: FESTIVE,
  }),
  theme('day', 'teachers-day', ["Teachers' Day", 'શિક્ષક દિવસ', 'शिक्षक दिवस'], date(5, 9), {
    night: [165, 2], glow: [90, 1.1], falling: 'petal', garland: 'bunting', props: ['book', 'bouquet'],
    colours: ['#ffd23f', '#8fe3c0', '#ffffff'],
  }),
  theme('day', 'childrens-day', ["Children's Day", 'બાળ દિવસ', 'बाल दिवस'], date(14, 11), {
    night: [225, 3], glow: [95, 1.3], falling: 'confetti', garland: 'bunting', props: ['balloons', 'gifts', 'balloons'],
    colours: FESTIVE,
  }),
];

/** For addWords in i18n, where ^ stands for any number. */
export const THEME_WORDS = words.map((text) => text.join(' | ').replace(/\d+/g, '^')).join('\n');
