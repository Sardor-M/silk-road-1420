import { getLanguage } from '../text.js';

/** `hints` say what kind of thing to look for in a place, never where it is. */
const WORDS = {
  en: {
    touched: 'Touched',
    met: 'People met',
    scenes: 'Small scenes',
    left: (n, found) => (n === 1 ? 'One more is hidden here.' : `${n}${found ? ' more' : ''} are hidden here.`),
    all: 'You have found every one here.',
    road: (n, total) => `${n} of ${total} small scenes found on the whole road`,
    unvisited: 'You have not been here yet.',
    forget: 'Empty the notebook',
    sure: 'Erase everything? Press once more',
    hints: {
      tashkent: 'On market day everybody is in a hurry. Look at hands, heads and baskets.',
      river: 'Look along the bank, where some people are wet and others are trying not to be.',
      steppe: 'Hardly anything grows here, so every small thing is worth a look.',
      inn: 'Look toward the light first, and then into the dark.',
      pass: 'Look up. Somebody is always higher than you.',
      samarkand: 'Many of them have fur or feathers, and they have taken the best places.',
    },
  },
  uz: {
    touched: 'Ushlab koʻrganlaringiz',
    met: 'Tanishganlaringiz',
    scenes: 'Kichik voqealar',
    left: (n, found) => (found ? `Bu yerda yana ${n} tasi yashiringan.` : `Bu yerda ${n} tasi yashiringan.`),
    all: 'Bu yerdagilarning hammasini topdingiz.',
    road: (n, total) => `Butun yoʻldagi ${total} ta kichik voqeadan ${n} tasi topildi`,
    unvisited: 'Bu yerda hali boʻlmagansiz.',
    forget: 'Daftarni tozalash',
    sure: 'Hammasi oʻchirilsinmi? Yana bir marta bosing',
    hints: {
      tashkent: 'Bozor kuni hamma shoshadi. Qoʻllarga, boshlarga va savatlarga qarang.',
      river: 'Qirgʻoq boʻylab qarang: kimdir hoʻl boʻlgan, kimdir hoʻl boʻlmaslikka urinyapti.',
      steppe: 'Bu yerda deyarli hech narsa oʻsmaydi, shuning uchun har bir mayda narsaga qarab qoʻying.',
      inn: 'Avval yorugʻlikka, keyin qorongʻilikka qarang.',
      pass: 'Yuqoriga qarang. Kimdir doim sizdan balandroqda.',
      samarkand: 'Koʻpchiligining juni yoki pati bor, eng yaxshi joylarni ham oʻshalar egallagan.',
    },
  },
};

export const notebookWord = (key) => WORDS[getLanguage()][key];
