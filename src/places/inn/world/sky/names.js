/**
 * What people here called the stars: names of the desert and of as-Sufi's star book, which Ulugh Beg's astronomers used.
 * lines: chains of stars, each written as constellation and number in catalog.js. A chain of one star gets a ring.
 */
export const FIGURES = [
  {
    lines: ['UMa0 UMa1 UMa2 UMa3 UMa4 UMa5 UMa7', 'UMa3 UMa0'],
    name: { en: 'The daughters of the bier', uz: 'Yetti qaroqchi' },
    old: { en: 'Banat Naʿsh. Here people say the Seven Robbers. The Plough.', uz: 'Banot Naʼsh. Katta Ayiqning yetti yulduzi.' },
  },
  {
    lines: ['UMi0', 'UMi0 UMi3 UMi4 UMi5 UMi1 UMi2 UMi6 UMi5'],
    name: { en: 'The iron peg', uz: 'Temir qoziq' },
    old: {
      en: 'Temir qoziq. All the others are tied to it like horses. The Pole Star.',
      uz: 'Boshqa yulduzlar unga otlardek bogʻlangan. Qutb yulduzi.',
    },
  },
  {
    lines: ['Dra0 Dra1 Dra2 Dra3 Dra0', 'Dra8 Dra9'],
    name: { en: 'The mother camels', uz: 'Ona tuyalar' },
    old: {
      en: 'al-ʿAwaʾidh. Four of them guard a calf from two wolves. Head of the Dragon.',
      uz: 'al-Avoiz. Toʻrttasi boʻtaloqni ikki boʻridan qoʻriqlaydi. Ajdahoning boshi.',
    },
  },
  {
    lines: ['Cas1 Cas0 Cas2 Cas3 Cas4'],
    name: { en: 'The lady in the chair', uz: 'Kursida oʻtirgan xotin' },
    old: {
      en: 'Dhat al-Kursi. In the desert it was a hand dyed with henna. Cassiopeia.',
      uz: 'Zot al-Kursiy. Sahroda uni xina qoʻyilgan qoʻl derdilar. Kassiopeya.',
    },
  },
  {
    lines: ['Cyg0 Cyg1 Cyg11 Cyg4', 'Cyg2 Cyg1 Cyg3'],
    name: { en: 'The hen', uz: 'Tovuq' },
    old: {
      en: 'ad-Dajaja. Its bright tail is still called Deneb, “tail”. The Swan.',
      uz: 'ad-Dajoja. Yorugʻ dumi hozir ham Deneb, yaʼni “dum” deyiladi. Oqqush.',
    },
  },
  {
    lines: ['Lyr5 Lyr0 Lyr4 Lyr1 Lyr2 Lyr3 Lyr4'],
    name: { en: 'The falling eagle', uz: 'Qoʻnayotgan burgut' },
    old: {
      en: 'an-Nasr al-Waqiʿ, wings folded. The end of the name became “Vega”.',
      uz: 'an-Nasr al-Voqeʼ, qanotini yigʻgan. Nomining oxiri “Vega” boʻlib qolgan.',
    },
  },
  {
    lines: ['Aql3 Aql1 Aql0 Aql2 Aql5', 'Aql0 Aql6 Aql7'],
    name: { en: 'The flying eagle', uz: 'Uchayotgan burgut' },
    old: {
      en: 'an-Nasr at-Taʾir, wings spread. The end of the name became “Altair”.',
      uz: 'an-Nasr at-Toir, qanotini yozgan. Nomining oxiri “Altair” boʻlib qolgan.',
    },
  },
  {
    lines: ['Del4 Del0 Del1 Del2 Del3 Del0'],
    name: { en: 'The riding camel', uz: 'Miniladigan tuya' },
    old: { en: 'al-Qaʿud. A small one, but well saddled. The Dolphin.', uz: 'al-Qaʼud. Kichkina, lekin egari joyida. Delfin.' },
  },
  {
    lines: ['Her2 Her3 Her4 Her1 Her2', 'Her1 Her0 Her10', 'Her4 Her5 Her6', 'Her3 Her11 Her12', 'Her2 Her13'],
    name: { en: 'The man on his knees', uz: 'Tiz choʻkkan odam' },
    old: {
      en: 'al-Jathi. Nobody remembers what he did. Hercules.',
      uz: 'al-Josiy. Nima qilganini hech kim eslamaydi. Gerkules.',
    },
  },
  {
    lines: ['CrB3 CrB1 CrB0 CrB2 CrB5 CrB4 CrB6'],
    name: { en: 'The broken bowl', uz: 'Siniq kosa' },
    old: {
      en: 'al-Fakka. The dervish holds it out, with a piece gone. The Northern Crown.',
      uz: 'al-Fakka. Darvesh uzatib turgan, bir chetidan siniq kosa. Shimoliy Toj.',
    },
  },
  {
    lines: ['Boo0 Boo1 Boo5 Boo3 Boo4 Boo6 Boo0 Boo2'],
    name: { en: 'The one with the lance', uz: 'Nayzador' },
    old: { en: 'as-Simak ar-Ramih, golden and alone. Arcturus.', uz: 'as-Simok ar-Romih, oltinrang va yolgʻiz. Arktur.' },
  },
  {
    lines: ['Sco1 Sco2 Sco3', 'Sco2 Sco4 Sco0 Sco5 Sco6 Sco7 Sco9 Sco10 Sco11 Sco14 Sco13'],
    name: { en: 'The scorpion’s heart', uz: 'Chayonning yuragi' },
    old: { en: 'Qalb al-ʿAqrab, the red one. Antares.', uz: 'Qalb al-Aqrab, qizil yulduz. Antares.' },
  },
  {
    lines: ['Sgr7 Sgr1 Sgr0 Sgr8 Sgr7', 'Sgr5 Sgr3 Sgr6 Sgr4 Sgr5'],
    name: { en: 'The ostriches at the river', uz: 'Daryo boʻyidagi tuyaqushlar' },
    old: {
      en: 'an-Naʿam. Four go down to the Milky Way to drink, four have had enough. The Archer.',
      uz: 'an-Naom. Toʻrttasi Somon yoʻliga suv ichgani tushyapti, toʻrttasi qaytyapti. Oʻqotar.',
    },
  },
  {
    lines: ['Peg0 Peg1 And0 Peg2 Peg0', 'Peg0 Peg4 Peg5 Peg3'],
    name: { en: 'The greater horse', uz: 'Katta ot' },
    old: {
      en: 'al-Faras al-Aʿzam. It has no hind legs, and nobody minds. Pegasus.',
      uz: 'al-Faras al-Aʼzam. Orqa oyoqlari yoʻq, buni hech kim kamchilik demaydi. Pegas.',
    },
  },
];
