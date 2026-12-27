import { t } from '../words.js';

/** Name, rules in one breath and something true for each traditional game. `touch` replaces `how` on phones. */
export const ABOUT = {
  kite: {
    title: t('Varrak, the paper kite', 'Varrak uchirish'),
    how: t(
      'Point where the kite should fly and hold the mouse button to pull the line. Catch the stars, but let go before a gust snaps it.',
      'Varrak uchadigan tomonni koʻrsating, ipni tortish uchun tugmani bosib turing. Yulduzlarni tuting, lekin shamol ipni uzmasin.',
    ),
    touch: t(
      'Hold and point where the kite should fly. Catch the stars, but let go before a gust snaps the line.',
      'Bosib turib, varrak uchadigan tomonni koʻrsating. Yulduzlarni tuting, lekin shamol ipni uzmasin.',
    ),
    fact: t(
      'Varrak is the Uzbek word for a kite. Children fly them in spring, above all around Navruz, the new year that begins when day and night are equally long.',
      'Bolalar varrakni bahorda, ayniqsa kecha bilan kunduz tenglashadigan Navroʻz kunlarida uchiradi.',
    ),
    words: {
      score: (n, of, s) => t(`${n} of ${of} stars · ${s} s`, `Yulduz: ${n} / ${of} · ${s} s`),
      snap: t('The line snapped!', 'Ip uzildi!'),
      gust: t('A gust! Let go', 'Shamol kuchaydi! Qoʻyib yuboring'),
      steer: t('Hold to pull the line', 'Ipni tortish uchun bosib turing'),
      end: (n) => t(`${n} stars from the sky`, `Osmondan ${n} ta yulduz`),
      line: t('Line', 'Ip'),
    },
  },
  stick: {
    title: t('Chillak, stick and peg', 'Chillak'),
    how: t(
      'Aim, press once to flick the peg up, and press again to hit it when the ring turns gold. Keep away from the children who try to catch it.',
      'Moʻljallang, bir marta bosib chillakni sakrating, halqa tilla rangga kirganda yana bosib uring. Bolalar uni tutib olmasin.',
    ),
    fact: t(
      'The stick is about a metre long, the peg a hand long and pointed at both ends, so that it jumps when you tap it. Distances were counted in stick lengths. England knew the same game as tip-cat.',
      'Tayoq bir metrcha, chillak esa bir qarich boʻlib, ikki uchi yoʻnilgan: uchiga ursangiz, sakraydi. Masofa tayoq bilan oʻlchangan. Angliyada shu oʻyin “tip-cat” deb atalgan.',
    ),
    words: {
      score: (sum, n, of) => t(`${sum} sticks · hit ${n} of ${of}`, `${sum} tayoq · zarba ${n} / ${of}`),
      aim: t('Aim, then press', 'Moʻljallab bosing'),
      hit: t('Now hit it!', 'Endi uring!'),
      far: (n) => t(`${n} sticks`, `${n} tayoq`),
      caught: t('Caught!', 'Tutib oldi!'),
      missed: t('Missed', 'Tegmadi'),
      end: (n) => t(`${n} sticks in all`, `Jami ${n} tayoq`),
    },
  },
  wrestling: {
    title: t('Kurash, belt to belt', 'Kurash'),
    how: t(
      'Watch how your opponent leans and push the same way with the arrow keys. When they lose their balance, press as the ring closes to throw them.',
      'Raqib qayoqqa ogʻsa, yoʻnalish tugmasi bilan oʻsha tomonga torting. Muvozanatini yoʻqotganda, halqa yopilishi bilan bosib yiqiting.',
    ),
    touch: t(
      'Watch how your opponent leans and swipe the same way. When they lose their balance, tap as the ring closes to throw them.',
      'Raqib qayoqqa ogʻsa, barmogʻingizni oʻsha tomonga suring. Muvozanatini yoʻqotganda, halqa yopilishi bilan bosib yiqiting.',
    ),
    fact: t(
      'In kurash nobody may grip below the belt or fight on the ground. A clean throw on the back is a halol and wins at once. A throw on the side is a yonbosh, and two of them make a halol.',
      'Kurashda belbogʻdan pastdan ushlash va yotib olishish mumkin emas. Raqibni toza yelkasiga tashlash halol boʻlib, bellashuv shu zahoti tugaydi. Yonboshga tashlash yonbosh deyiladi, ikki yonbosh bitta halolga teng.',
    ),
    words: {
      score: (a, b, s) => t(`You ${a} : ${b} · ${s} s`, `Siz ${a} : ${b} · ${s} s`),
      watch: t('Go with the lean', 'Raqib oqqan tomonga'),
      now: t('Throw!', 'Yiqiting!'),
      halol: t('Halol!', 'Halol!'),
      yonbosh: t('Yonbosh!', 'Yonbosh!'),
      chala: t('Chala', 'Chala'),
      down: t('You are thrown', 'Yiqildingiz'),
      late: t('Too late', 'Kechikdingiz'),
      wrong: t('Wrong way', 'Boshqa tomon edi'),
      won: t('You win the bout', 'Bellashuvda yutdingiz'),
      lost: t('This time he was stronger', 'Bu safar u kuchli chiqdi'),
      even: t('A draw', 'Durang'),
    },
  },
  pebbles: {
    title: t('Nine pebbles', 'Toʻqqiz qumaloq'),
    how: t(
      'Choose one of your nine pits. Its pebbles are sown one by one. If the last one makes a pit on the other side even, you take them all. First to 41 wins.',
      'Toʻqqiz uyangizdan birini tanlang. Qumaloqlar birma-bir ekiladi. Oxirgisi raqib uyasidagi sonni juft qilsa, hammasi sizniki. Kim birinchi 41 ta yigʻsa, yutadi.',
    ),
    longer: t('Full game, to 82', 'Toʻliq oʻyin, 82 gacha'),
    fact: t(
      'The nomads’ board game needs only pits in the ground and 162 pebbles, nine in each pit. Its rules were first written down in 1949, and since 2020 it is on UNESCO’s heritage list. How it was played in 1420, nobody knows exactly.',
      'Koʻchmanchilar oʻyiniga yerdagi chuqurchalar va 162 ta qumaloq kifoya, har uyada toʻqqiztadan. Qoidalari 1949-yilda yozib olingan, 2020-yildan beri YUNESKO merosi roʻyxatida. 1420-yilda aynan qanday oʻynalganini hech kim bilmaydi.',
    ),
    words: {
      score: (a, b, to) => t(`You ${a} : ${b} · first to ${to}`, `Siz ${a} : ${b} · ${to} tagacha`),
      choose: t('Your move: choose a pit in the near row', 'Navbat sizda: yaqin qatordan uya tanlang'),
      again: t('Press once more to play it', 'Yurish uchun yana bosing'),
      thinks: t('Rahmat bobo is thinking', 'Rahmat bobo oʻylayapti'),
      takes: (n) => t(`+${n}`, `+${n}`),
      house: t('A tuzdik! Every pebble in this pit is now yours', 'Tuzdik! Bu uyaga tushgan qumaloqlar endi sizniki'),
      his: t('Rahmat bobo made a tuzdik', 'Rahmat bobo tuzdik oldi'),
      won: (a, b) => t(`You win ${a} to ${b}`, `Yutdingiz: ${a} : ${b}`),
      lost: (a, b) => t(`Rahmat bobo wins ${b} to ${a}`, `Rahmat bobo yutdi: ${b} : ${a}`),
      even: t('A draw', 'Durang'),
    },
  },
  bones: {
    title: t('Oshiq, knucklebones', 'Oshiq oʻyini'),
    how: t(
      'Point at the row, hold until the ring is small, and let go. Bones knocked out of the circle are yours. Five of nine win.',
      'Qatorni moʻljallang, halqa kichrayguncha bosib turing va qoʻyib yuboring. Doiradan chiqqan oshiqlar sizniki. Toʻqqiztadan beshtasi yutadi.',
    ),
    fact: t(
      'The bone comes from a sheep’s ankle and can land on four sides. One of them, olchi, wins, and of a lucky person people still say: “their bone fell olchi.” The heavy bone you throw is the saqa.',
      'Oshiq qoʻyning toʻpigʻidan olinadi va toʻrt tomoniga tushishi mumkin. Olchi tomoni yutadi, omadli odamni hozir ham “oshigʻi olchi” deyishadi. Otiladigan ogʻir oshiq saqa deb ataladi.',
    ),
    words: {
      score: (a, b) => t(`You ${a} : ${b}`, `Siz ${a} : ${b}`),
      aim: t('Point, hold, let go', 'Moʻljallang, bosib turing, qoʻyib yuboring'),
      his: t('The shepherd throws', 'Choʻpon otyapti'),
      olchi: t('Olchi! Throw again', 'Olchi! Yana oting'),
      out: (n) => t(`${n} out`, `${n} ta chiqdi`),
      none: t('None', 'Tegmadi'),
      won: (a, b) => t(`You win ${a} to ${b}`, `Yutdingiz: ${a} : ${b}`),
      lost: (a, b) => t(`The shepherd wins ${b} to ${a}`, `Choʻpon yutdi: ${b} : ${a}`),
    },
  },
  rope: {
    title: t('Dorboz, the rope walker', 'Dorboz'),
    how: t(
      'Hold the mouse button to walk and steer against the lean. Bow at the star in the middle, reach the end, and come back if you dare.',
      'Yurish uchun tugmani bosib turing, ogʻgan tomoningizga teskari buring. Oʻrtadagi yulduz yonida taʼzim qiling, oxiriga yeting, jurʼatingiz yetsa, qayting.',
    ),
    touch: t(
      'Hold to walk and slide your finger against the lean. Bow at the star in the middle, reach the end, and come back if you dare.',
      'Yurish uchun bosib turing, barmogʻingizni ogʻishga teskari suring. Oʻrtadagi yulduz yonida taʼzim qiling, oxiriga yeting va qayting.',
    ),
    fact: t(
      'Rope walkers are called dorboz. The art is handed down in families, and their troupes went from town to town along this road. The long pole that keeps the balance is the langar.',
      'Dorbozlik otadan bolaga oʻtadigan sanʼat. Dorbozlar shu yoʻl boʻylab shahardan shaharga koʻchib yurgan. Muvozanat saqlaydigan uzun tayoq langar deyiladi.',
    ),
    words: {
      score: (n) => t(`${n} m`, `${n} m`),
      walk: t('Hold to walk, steer against the lean', 'Yurish uchun bosib turing, ogʻishga teskari buring'),
      bow: t('Let go and keep still: a bow for the crowd', 'Qoʻyib yuboring va qimirlamang: xalqqa taʼzim'),
      wind: t('Wind!', 'Shamol!'),
      back: t('Across! Now the way back', 'Oʻtdingiz! Endi orqaga'),
      cheer: t('Barakalla!', 'Barakalla!'),
      fell: t('Into the straw', 'Somonga yiqildingiz'),
      over: t('There and back over the Registan', 'Registon uzra borib keldingiz'),
      once: t('Across the rope, but not back', 'Arqondan oʻtdingiz, lekin qaytolmadingiz'),
      half: t('You bowed to the crowd, then fell', 'Xalqqa taʼzim qildingiz, keyin yiqildingiz'),
      none: t('The rope won this time', 'Bu safar arqon yutdi'),
    },
  },
};
