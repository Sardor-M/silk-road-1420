import { textIn } from '../ui/text.js';
import { t } from './words.js';

const at =
  (...places) =>
  ({ place }) =>
    places.includes(place);
const night = ({ hour }) => hour === 'night';
const wears = (robe) => (now) => now.robe === robe;

export const GREETING = t('Assalomu alaykum!', 'Assalomu alaykum!');
export const CHEERS = [
  t('Barakalla!', 'Barakalla!'),
  t('What an eye!', 'Koʻzi oʻtkir ekan!'),
  t('Well done!', 'Yashang!'),
  t('Peace be with you too!', 'Sizga ham tinchlik!'),
  t('A good road to you!', 'Oq yoʻl!'),
];
export const SCOLDING = [
  t('Slow down!', 'Sekinroq!'),
  t('Hey! This is not a race!', 'Hoy! Bu poyga emas!'),
  t('My turban!', 'Sallam!'),
  t('Mind the children!', 'Bolalarga qarang!'),
  t('Where is the fire?', 'Qayoqqa shoshyapsiz?'),
  t('Dust! All over my bread!', 'Nonim chang boʻldi!'),
];

/**
 * What people say as you pass. `when` gets { place, hour, robe, loads, alarm, onFoot, trip, tip, storm } and picks the moment;
 * a line without it fits any.
 */
export const LINES = [
  { text: t('Good health to your camel.', 'Tuyangizga salomatlik.') },
  { text: t('Have you eaten? You look thin.', 'Ovqatlandingizmi? Ozib ketibsiz.') },
  { text: t('My cousin went to China. He came back with a cold.', 'Jiyanim Xitoyga borgan edi. Shamollab qaytdi.') },
  { text: t('Bread first, then business.', 'Avval taom, keyin kalom.') },
  { text: t('That camel is judging me.', 'Bu tuya menga boshqacha qarayapti.') },
  { text: t('Three days without rain. Or was it four?', 'Uch kundan beri yomgʻir yoʻq. Yo toʻrt kunmi?') },
  { text: t('Never lend money to a man on a camel.', 'Tuyadagi odamga qarz berma.') },
  { text: t('My knees say the weather will change.', 'Tizzam ogʻriyapti, havo aynisa kerak.') },
  { when: ({ onFoot }) => !onFoot, text: t('What a fine animal!', 'Zoʻr tuya ekan!') },
  { when: ({ onFoot }) => onFoot, text: t('Did your camel throw you off?', 'Tuyangiz yiqitib yubordimi?') },
  { when: night, text: t('Still awake? The stars are not going anywhere.', 'Uxlamadingizmi? Yulduzlar qochib ketmaydi.') },
  { when: night, text: t('Walk where the lamps are.', 'Chiroq bor joydan yuring.') },
  { when: ({ hour }) => hour === 'dawn', text: t('Up before the sparrows, I see.', 'Chumchuqdan ham erta turibsiz.') },
  { when: ({ hour }) => hour === 'dusk', text: t('The day is done. My work is not.', 'Kun tugadi, ishim tugamadi.') },
  { when: wears('guard'), text: t('Nothing to see here, captain.', 'Bu yerda hammasi joyida, boshliq.') },
  { when: wears('guard'), text: t('I paid the toll. Twice!', 'Bojni toʻlaganman. Ikki marta!') },
  { when: wears('merchant'), text: t('Buying or selling, master?', 'Olasizmi, sotasizmi, xoʻjayin?') },
  { when: wears('scholar'), text: t('A scholar! Is the Earth really round?', 'Olim ekansiz! Yer rostdan dumaloqmi?') },
  { when: wears('lady'), text: t('That is good silk. Very good silk.', 'Ipagingiz zoʻr ekan. Juda zoʻr.') },
  { when: wears('steppe'), text: t('You smell of wind and horses.', 'Sizdan shamol va ot hidi kelyapti.') },
  { when: ({ loads }) => loads >= 5, text: t('So many bales! Is anything for me?', 'Yukingiz koʻp-ku! Menga ham bormi?') },
  { when: ({ alarm }) => alarm > 0, text: t('That was you, was it not?', 'Bu sizning ishingiz-a?') },
  { when: ({ storm }) => storm, text: t('Cover your face! Dust is coming!', 'Yuzingizni yoping! Chang kelyapti!') },
  {
    when: at('tashkent'),
    text: t('Nine days to Samarkand. Eight, if you skip lunch.', 'Samarqandgacha toʻqqiz kun. Tushlik qilmasangiz, sakkiz.'),
  },
  { when: at('tashkent'), text: t('Mind the canal. My uncle did not.', 'Ariqqa ehtiyot boʻling. Amakim tushib ketgan.') },
  { when: at('river'), text: t('The river takes one shoe from everybody.', 'Daryo har kimdan bitta kavush oladi.') },
  { when: at('river'), text: t('Cross where the camels cross.', 'Tuya oʻtgan joydan oʻting.') },
  { when: at('steppe'), text: t('Drink now. Later there is only salt.', 'Hozir suv iching. Keyin faqat tuz bor.') },
  { when: at('steppe'), text: t('Out here a guest is worth more than a sheep.', 'Bu yerda mehmon qoʻydan ham aziz.') },
  { when: at('inn'), text: t('The best bed is by the oven. Taken, sadly.', 'Eng yaxshi joy tandir yonida. Afsuski, band.') },
  { when: at('inn'), text: t('Somebody here snores like a camel.', 'Bu yerda kimdir tuyadek xurrak otadi.') },
  { when: at('pass'), text: t('Listen: the rock answers back.', 'Quloq soling: qoya javob beradi.') },
  { when: at('samarkand'), text: t('Ulugh Beg counts the stars. I count my change.', 'Ulugʻbek yulduz sanaydi, men tanga.') },
  { when: at('samarkand'), text: t('Look up! No blue like this anywhere.', 'Tepaga qarang! Bunday moviy rang hech qayerda yoʻq.') },
];

/** Where to sell what is cheap here. */
export const tipOf = ({ name }, dear) =>
  t(
    `Vaalaykum assalom! ${name.en}: cheap here, dear in ${textIn('en', 'stops')[dear]}.`,
    `Vaalaykum assalom! ${name.uz}: bu yerda arzon, ${textIn('uz', 'stops')[dear]}da qimmat.`,
  );
export const LOST_PURSE = t(
  'Vaalaykum assalom! Somebody lost a purse. I will mark it on your map.',
  'Vaalaykum assalom! Kimdir hamyonini yoʻqotibdi. Xaritangizga belgilab beraman.',
);

/** What somebody answers whom you greet for the first time. The answers with a tip are worth listening to. */
export const ANSWERS = [
  { text: t('Vaalaykum assalom! Welcome.', 'Vaalaykum assalom! Xush kelibsiz.') },
  { text: t('Vaalaykum assalom! How is the road?', 'Vaalaykum assalom! Yoʻllar qalay?') },
  { text: t('Vaalaykum assalom, traveller!', 'Vaalaykum assalom, yoʻlovchi!') },
  { when: ({ tip }) => !!tip, text: ({ tip }) => tipOf(tip, tip.dear) },
  {
    when: ({ purse }) => !!purse,
    text: ({ purse }) => {
      purse.tell();
      return LOST_PURSE;
    },
  },
];
