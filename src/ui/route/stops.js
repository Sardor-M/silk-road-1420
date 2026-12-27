/**
 * The road on the painted map. West is left and north is up. A loaded caravan makes some 30 to 35 km a day.
 * `wide` and `tall` are places on the two layouts of the page, 1600x900 and 900x1600.
 */
export const STOPS = {
  tashkent: { day: 1, km: 0, wide: [1385, 235], tall: [640, 250] },
  river: { day: 3, km: 70, wide: [1155, 440], tall: [330, 420] },
  steppe: { day: 4, km: 120, wide: [905, 285], tall: [650, 600] },
  inn: { day: 5, km: 165, wide: [905, 640], tall: [265, 760] },
  pass: { day: 7, km: 210, wide: [610, 560], tall: [625, 905] },
  samarkand: { day: 9, km: 300, wide: [265, 700], tall: [330, 1170] },
};
/** Bends between the stops, so that the road wanders as a road does. */
export const BENDS = {
  wide: {
    river: [[1330, 380]],
    steppe: [
      [1040, 460],
      [1010, 330],
    ],
    inn: [
      [790, 380],
      [990, 520],
    ],
    pass: [
      [800, 735],
      [690, 690],
    ],
    samarkand: [
      [560, 700],
      [430, 745],
    ],
  },
  tall: {
    river: [[500, 400]],
    steppe: [
      [360, 560],
      [520, 560],
    ],
    inn: [
      [640, 740],
      [430, 680],
    ],
    pass: [
      [290, 900],
      [470, 900],
    ],
    samarkand: [
      [700, 1060],
      [560, 1190],
    ],
  },
};
