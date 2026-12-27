import { getLanguage } from '../ui/text.js';

const WORDS = {
  en: {
    noRoom: 'The carpet has no room here. Step out into the open and call it again.',
    noGround: 'There is no free ground below. Fly on a little.',
    fly: 'Fly on the carpet',
    land: 'Land',
    rush: 'Rush',
  },
  uz: {
    noRoom: 'Bu yer gilamga torlik qiladi. Ochiq joyga chiqib, yana chaqiring.',
    noGround: 'Pastda boʻsh joy yoʻq. Yana ozroq uching.',
    fly: 'Gilamda uchish',
    land: 'Qoʻnish',
    rush: 'Shiddat',
  },
};

export const carpetWord = (key) => WORDS[getLanguage()][key];
