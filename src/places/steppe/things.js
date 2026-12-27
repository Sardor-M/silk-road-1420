import * as THREE from 'three/webgpu';
import { ladder } from '../../explore/ladder.js';
import { LAYOUT } from './layout.js';
import { ladleOut, leaveStone, ringBell, stirAndDrink } from './doings.js';
import * as pieces from './pieces.js';
import { PLACES } from './world/camp/inside.js';
import { YARD } from './world/camp/yard.js';
import { C, LEDGE, PORTAL, ROOF } from './world/cistern/plan.js';
import { LADDER } from './world/cistern/yard.js';
import { roadPoint } from './world/plan.js';
import { NEST } from './world/plants/near.js';
import { ALTAR } from './world/trail/offerings.js';
import { BELL, SHELTER } from './world/trail/windbreak.js';

const { camp, windbreak } = LAYOUT;

export default function things(ctx, world) {
  const { heightAt } = ctx,
    { solid } = world.surfaces;
  const tent = heightAt(camp.x, camp.z),
    inCamp = (x, y, z) => new THREE.Vector3(camp.x - z, tent + y, camp.z + x);
  const lee = heightAt(windbreak.x, windbreak.z),
    behind = (x, y, z) => new THREE.Vector3(windbreak.x + x, lee + y, windbreak.z + z);
  const place = (object, at) => {
    object.position.copy(at);
    ctx.modules.explore.object.add(object);
    return object;
  };

  const flat = new THREE.Vector3(ALTAR.x + 0.02, heightAt(ALTAR.x, ALTAR.z) + ALTAR.y + 0.02, ALTAR.z - 0.32),
    salt = roadPoint(214, -5.6),
    crystal = place(pieces.saltCrystal(solid), new THREE.Vector3(salt.x, heightAt(salt.x, salt.z) - 0.012, salt.z)),
    bell = place(pieces.bell(solid), behind(BELL.x, BELL.y, BELL.z)),
    scoop = place(pieces.scoop(solid), new THREE.Vector3(C.x - 5.1, LEDGE.y + 0.445, C.z - 0.1)),
    { tortoise } = world.life;

  return [
    {
      id: 'stone',
      kind: 'use',
      verb: 'leave',
      at: flat,
      name: { en: 'a stone', uz: 'tosh' },
      note: {
        en: 'It is the custom before the dry days. Nobody can say whom it helps, and nobody rides past without doing it.',
        uz: 'Suvsiz kunlar oldidan odat shunday. Kimga yordam berishini hech kim bilmaydi, lekin hech kim qoʻymasdan ham oʻtmaydi.',
      },
      run: (_, tools) => leaveStone(flat, pieces.stone(solid), tools),
    },
    {
      id: 'grass',
      kind: 'sit',
      verb: 'lie',
      lie: true,
      heading: 0.35,
      at: { x: NEST.x, y: heightAt(NEST.x, NEST.z) + 0.04, z: NEST.z },
      name: { en: 'the feather grass', uz: 'chalovzor' },
      note: {
        en: 'It runs like water when the wind comes. Above it a lark has been singing since morning, and has not repeated itself once.',
        uz: 'Shamol kelsa, suvdek toʻlqinlanadi. Tepada toʻrgʻay ertalabdan beri sayrayapti va hali biror marta ham takrorlanmadi.',
      },
    },
    {
      id: 'grandmother',
      kind: 'talk',
      verb: 'talk',
      person: 'grandmother',
      reach: 2.6,
      at: inCamp(YARD.loom[0] - 0.15, 0.85, YARD.loom[2] - 1.75),
      name: { en: 'the grandmother', uz: 'buvi' },
      lines: [
        {
          en: 'Mind the threads! That is a tent band, and you nearly married it.',
          uz: 'Iplarga qara! Bu oʻtov bogʻichi, sal qolsa unga oʻralib qolarding.',
        },
        {
          en: 'A hand’s breadth a day. When it is finished my granddaughter will have a house of her own to tie up with it.',
          uz: 'Kuniga bir qarich toʻqiyman. Bitganda nevaram oʻz uyini shu bilan bogʻlaydi.',
        },
        {
          en: 'My knee says wind. Knees are older than astrologers.',
          uz: 'Tizzam shamol boʻladi, deyapti. Tizza munajjimdan ham keksa.',
        },
      ],
    },
    {
      id: 'kumis',
      kind: 'use',
      verb: 'drink',
      at: inCamp(PLACES.kumis[0], 1.05, PLACES.kumis[2] + 0.12),
      name: { en: 'the kumis', uz: 'qimiz' },
      note: {
        en: 'Mare’s milk, sour and smoky, with a small bite at the end. Whoever comes in gives the bag a stir first.',
        uz: 'Biya suti: nordon, dudlangan, oxirida tilni sal chimchilaydi. Kim kirsa, avval saboni bir aralashtirib qoʻyadi.',
      },
      run: (_, tools) => stirAndDrink(inCamp(PLACES.kumis[0], 1.32, PLACES.kumis[2] + 0.05), pieces.fullBowl(solid), tools),
    },
    {
      id: 'host',
      kind: 'talk',
      verb: 'talk',
      person: 'host',
      at: inCamp(0.72, 1.0, -1.42),
      reach: 2.6,
      name: { en: 'the head of the family', uz: 'oila boshligʻi' },
      lines: [
        { en: 'Sit. A guest who stands makes the tent smaller.', uz: 'Oʻtiring. Tik turgan mehmon uyni toraytiradi.' },
        {
          en: 'If the dust catches you, get behind your camel and count the bell. While it rings, you are not alone.',
          uz: 'Chang bosib qolsa, tuyangiz ortiga oʻting va qoʻngʻiroqni sanang. U jaranglar ekan, yolgʻiz emassiz.',
        },
        {
          en: 'We carry this house on two camels. The Emir needed ninety elephants for his, and it cannot even move.',
          uz: 'Biz bu uyni ikki tuyada koʻchiramiz. Amirnikiga toʻqson fil kerak boʻlgan, u esa joyidan ham qimirlamaydi.',
        },
      ],
    },
    {
      id: 'cushion',
      kind: 'sit',
      verb: 'sit',
      at: inCamp(...PLACES.seat),
      heading: 0.65,
      name: { en: 'the guest’s cushion', uz: 'mehmon koʻrpachasi' },
      note: {
        en: 'Opposite the door, the place of honour. The light falls through the smoke ring and walks round the felt: that is the clock.',
        uz: 'Eshik qarshisi: toʻr. Tuynukdan tushgan nur kigiz boʻylab aylanadi, soat oʻrnida shu.',
      },
    },
    {
      id: 'tortoise',
      kind: 'hold',
      verb: 'take',
      object: tortoise,
      showing: [0.5, 0.5, 0],
      material: 'wood',
      at: () => tortoise.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.07, 0)),
      name: { en: 'the tortoise', uz: 'toshbaqa' },
      note: {
        en: 'It sleeps nine months of the year. You have interrupted a very busy week.',
        uz: 'Yiliga toʻqqiz oy uxlaydi. Siz uni eng tigʻiz haftasida toʻxtatib qoʻydingiz.',
      },
    },
    {
      id: 'salt',
      kind: 'hold',
      verb: 'taste',
      object: crystal,
      at: crystal.position,
      showing: [0.6, 0.3, 0],
      material: 'pottery',
      name: { en: 'the salt', uz: 'tuz' },
      note: {
        en: 'Sharp, then bitter. In spring this was a lake with flamingos; by now it has made up its mind.',
        uz: 'Avval oʻtkir, keyin achchiq. Bahorda bu yer koʻl edi, hatto qizilgʻozlar ham bor edi. Hozir esa fikridan qaytgan.',
      },
    },
    {
      id: 'water',
      kind: 'use',
      verb: 'drink',
      at: scoop.position,
      reach: 2.4,
      name: { en: 'the water', uz: 'suv' },
      note: {
        en: 'Last winter’s snow. So cold that your teeth hear it. Above you, somebody laid every one of these bricks for strangers.',
        uz: 'Oʻtgan qishning qori. Shunday sovuqki, tishlaringiz eshitadi. Tepadagi har bir gʻishtni kimdir begonalar uchun tergan.',
      },
      run: (_, tools) => ladleOut(scoop, C.water, tools),
    },
    ...lookout(ctx),
    {
      id: 'driver',
      kind: 'talk',
      verb: 'talk',
      person: 'driver',
      at: behind(0.9, 0.95, 1.7),
      reach: 2.6,
      name: { en: 'the camel driver', uz: 'tuyakash' },
      lines: [
        {
          en: 'Down! Behind the camels, back to the wind. Good. Now you are furniture.',
          uz: 'Pastga! Tuyalar ortiga, shamolga orqa qilib. Barakalla. Endi siz ham yuksiz.',
        },
        {
          en: 'They shut their noses, the camels. God thought of everything, except of me.',
          uz: 'Tuyalar burnini yopib oladi. Xudo hammasini oʻylagan, faqat meni unutgan.',
        },
        {
          en: 'It always sounds like the end of the world. Then somebody asks what there is for supper.',
          uz: 'Har safar qiyomat boshlangandek boʻladi. Keyin kimdir kechki ovqatga nima borligini soʻraydi.',
        },
      ],
    },
    {
      id: 'lee',
      kind: 'sit',
      verb: 'sit',
      heading: 2.9,
      at: behind(SHELTER.seat.x, 0.16, SHELTER.seat.z),
      name: { en: 'the felt behind the camels', uz: 'tuyalar ortidagi kigiz' },
      note: {
        en: 'Three warm walls that breathe. The wind goes over you like a river over a stone.',
        uz: 'Nafas olib turgan uchta iliq devor. Shamol ustingizdan tosh ustidan oqqan daryodek oʻtadi.',
      },
    },
    {
      id: 'bell',
      kind: 'use',
      verb: 'ring',
      at: bell.position,
      name: { en: 'the storm bell', uz: 'boʻron qoʻngʻirogʻi' },
      note: {
        en: 'One stroke, a breath, one stroke. Somewhere in the dust another bell answers.',
        uz: 'Bir zarba, bir nafas, yana bir zarba. Chang ichida qayerdadir boshqa qoʻngʻiroq javob beradi.',
      },
      run: (_, tools) => ringBell(bell, tools),
    },
  ];
}

/** The ladder to the roof over the steps, from which the whole plain can be seen. */
function lookout(ctx) {
  const { aside, out, foot } = LADDER,
    x = C.x - out,
    low = C.z + aside - foot;
  return ladder(ctx, {
    id: 'lookout',
    facing: 0,
    foot: { x, y: ctx.heightAt(x, low - 0.35), z: low - 0.35 },
    top: { x, y: ROOF, z: C.z + aside + 0.45 },
    aside: { x: x + 0.2, y: ROOF, z: C.z - 1.3, heading: -2.6 },
    level: {
      minX: C.x - PORTAL.front,
      maxX: C.x - PORTAL.back - 0.5,
      minZ: C.z - PORTAL.half,
      maxZ: C.z + PORTAL.half,
      y: ROOF,
      solid: [{ type: 'circle', x: C.x - 6.0, z: C.z - 2.45, r: 0.1 }],
    },
    up: {
      name: { en: 'the ladder to the roof', uz: 'tomga chiqadigan narvon' },
      note: {
        en: 'The keeper sleeps up here and counts caravans instead of sheep. Tonight he will not count far.',
        uz: 'Qorovul shu yerda uxlaydi va qoʻy oʻrniga karvon sanaydi. Bugun kechasi uzoq sanay olmaydi.',
      },
    },
    down: { name: { en: 'the ladder', uz: 'narvon' } },
  });
}
