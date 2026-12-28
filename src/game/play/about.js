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
      over: t('There and back above the crowd', 'Xalq ustidan borib keldingiz'),
      once: t('Across the rope, but not back', 'Arqondan oʻtdingiz, lekin qaytolmadingiz'),
      half: t('You bowed to the crowd, then fell', 'Xalqqa taʼzim qildingiz, keyin yiqildingiz'),
      none: t('The rope won this time', 'Bu safar arqon yutdi'),
    },
  },
  archery: {
    title: t('Qabaq, shooting at the gourd', 'Qovoq otish'),
    how: t(
      'Point at a gourd, hold the mouse button to draw the bow, and let go when the ring is small and gold. Ten arrows for nine gourds.',
      'Qovoqni moʻljallang, kamonni tortish uchun tugmani bosib turing. Halqa kichrayib tilla rangga kirganda qoʻyib yuboring. Toʻqqiz qovoqqa oʻnta oʻq.',
    ),
    touch: t(
      'Hold and point at a gourd to draw the bow, and let go when the ring is small and gold. Ten arrows for nine gourds.',
      'Bosib turib qovoqni moʻljallang, halqa kichrayib tilla rangga kirganda qoʻyib yuboring. Toʻqqiz qovoqqa oʻnta oʻq.',
    ),
    fact: t(
      'Qabaq means gourd. It hung on a tall pole, and good archers hit it from a galloping horse. Babur praised his uncle, Sultan Ahmad of Samarkand, who “as a rule, hit the gourd”.',
      'Qovoq baland xodaga osilgan, mohir merganlar uni ot choptirib ketayotib urgan. Bobur “Boburnoma”da amakisi, Samarqand hukmdori Sulton Ahmad qovoqni koʻpincha bexato urganini yozadi.',
    ),
    words: {
      score: (n, left) => t(`${n} of 9 gourds · ${left} arrows left`, `Qovoq: ${n} / 9 · ${left} ta oʻq qoldi`),
      aim: t('Point, hold, let go', 'Moʻljallang, bosib turing, qoʻyib yuboring'),
      toLeft: t('Wind from the right: aim a little to the right', 'Shamol oʻngdan: biroz oʻngroqni moʻljallang'),
      toRight: t('Wind from the left: aim a little to the left', 'Shamol chapdan: biroz chaproqni moʻljallang'),
      hit: t('A hit!', 'Tegdi!'),
      all: t('Barakalla!', 'Barakalla!'),
      missed: t('Missed', 'Tegmadi'),
      end: (n) => t(`${n} of 9 gourds`, `9 qovoqdan ${n} tasi`),
    },
  },
  stones: {
    title: t('Besh tosh, five stones', 'Besh tosh'),
    how: t(
      'Press to throw one stone up. While it flies, sweep the others off the felt, then be back under the ring to catch it.',
      'Bosib, bitta toshni yuqoriga oting. U uchib turganda namatdagi toshlarni sidirib oling va halqa tagiga qaytib, tushayotgan toshni ilib oling.',
    ),
    fact: t(
      'First you pick up one stone with each throw, then two, then three, and at last all four. It is one of the best known games in Uzbekistan. Children played much the same with knucklebones in ancient Greece.',
      'Avval har otishda bittadan tosh olinadi, keyin ikkitadan, uchtadan, oxirida toʻrttalasi birdan. Bu eng keng tarqalgan oʻyinlarimizdan biri. Qadimgi Yunonistonda bolalar shunga oʻxshash oʻyinni oshiq bilan oʻynagan.',
    ),
    words: {
      score: (n, lives) => t(`Round ${n} of 4 · ${lives} ${lives === 1 ? 'try' : 'tries'} left`, `${n}-bosqich / 4 · ${lives} ta imkon`),
      toss: t('Press to throw the stone', 'Toshni otish uchun bosing'),
      sweep: (n) => t(n === 1 ? 'Sweep up one stone' : `Sweep up ${n} stones`, `${n} ta tosh oling`),
      back: t('Back to the ring!', 'Halqaga qayting!'),
      stage: (n) =>
        t(
          ['', '', 'Now two at a time', 'Now three, then one', 'All four at once!'][n],
          ['', '', 'Endi ikkitadan', 'Endi uchta, keyin bitta', 'Toʻrttalasi birdan!'][n],
        ),
      done: t('Barakalla!', 'Barakalla!'),
      few: t('Too few stones', 'Tosh yetmadi'),
      dropped: t('Dropped', 'Ilolmadingiz'),
      won: (n) => t(n ? 'All four rounds!' : 'All four rounds without a slip!', n ? 'Toʻrt bosqich ham sizniki!' : 'Toʻrt bosqich bexato!'),
      lost: (n) => t(`You reached round ${n}`, `${n}-bosqichgacha yetdingiz`),
    },
  },
  cap: {
    title: t('Doʻppi tashlar, the flying cap', 'Doʻppi tashlar'),
    how: t(
      'You stand on a friend’s shoulders. Move under the ring to catch the cap, then throw it to whoever waves: press on them or use the arrow keys.',
      'Siz oʻrtogʻingiz yelkasida turibsiz. Doʻppini ilish uchun halqa tagiga siljing, keyin qoʻl silkitganga oting: uni bosing yoki yoʻnalish tugmasidan foydalaning.',
    ),
    touch: t(
      'You stand on a friend’s shoulders. Slide your finger under the ring to catch the cap, then tap whoever waves.',
      'Siz oʻrtogʻingiz yelkasida turibsiz. Doʻppini ilish uchun barmogʻingizni halqa tagiga suring, keyin qoʻl silkitganni bosing.',
    ),
    fact: t(
      'Players stand in pairs, one on the other’s shoulders, and the cap must never touch the ground. The black and white cap of today is much younger than 1420, the skullcap itself is older.',
      'Oʻyinchilar juft-juft boʻlib, biri ikkinchisining yelkasiga chiqadi. Doʻppi yerga tushmasligi kerak. Bugungi oq-qora doʻppi 1420-yildan ancha yosh, qalpoqchaning oʻzi esa qadimiyroq.',
    ),
    words: {
      score: (n, lives, s) =>
        t(`${n} caught · ${lives} ${lives === 1 ? 'drop' : 'drops'} left · ${s} s`, `${n} marta ilindi · ${lives} ta imkon · ${s} s`),
      catch: t('Under the ring!', 'Halqa tagiga!'),
      pass: t('Throw it to whoever waves', 'Qoʻl silkitganga oting'),
      cheer: t('Barakalla!', 'Barakalla!'),
      dropped: t('Dropped!', 'Tushib ketdi!'),
      asleep: t('They were not looking', 'U tayyor emas edi'),
      slow: t('Too slow', 'Kechikdingiz'),
      end: (n) => t(`${n} times caught`, `${n} marta ilib oldingiz`),
    },
  },
  rams: {
    title: t('Qoʻchqor, the ram fight', 'Qoʻchqor urishtirish'),
    how: t(
      'Hold the mouse button so that your ram gathers strength, and let go when the ring turns gold. Push the other one off the line to win. Nobody gets hurt.',
      'Qoʻchqor kuch yigʻishi uchun tugmani bosib turing, halqa tilla rangga kirganda qoʻyib yuboring. Raqibni siqib chiqarsangiz, yutasiz. Hech kim jarohatlanmaydi.',
    ),
    touch: t(
      'Hold so that your ram gathers strength, and let go when the ring turns gold. Push the other one off the line to win. Nobody gets hurt.',
      'Qoʻchqor kuch yigʻishi uchun bosib turing, halqa tilla rangga kirganda qoʻyib yuboring. Raqibni siqib chiqarsangiz, yutasiz. Hech kim jarohatlanmaydi.',
    ),
    fact: t(
      'Rams butt heads by nature: two layers of skull with air between them take the blow. Babur smiled at Husayn Bayqaro, the great Timurid ruler of Herat, who “kept fighting-rams” like common people did.',
      'Qoʻchqorlar tabiatan suzishadi: ikki qavat bosh suyagi va orasidagi havo zarbani yumshatadi. Bobur Hirotning buyuk hukmdori Husayn Boyqaroning oddiy odamlardek qoʻchqor urishtirganini kulib yozgan.',
    ),
    words: {
      score: (n, of) => t(`Clash ${n} of ${of}`, `${n}-toʻqnashuv / ${of}`),
      power: t('Strength', 'Kuch'),
      hold: t('Hold: your ram gathers strength', 'Bosib turing: qoʻchqor kuch yigʻadi'),
      let: t('Let go when the ring is gold', 'Halqa tilla boʻlganda qoʻyib yuboring'),
      exact: t('What a clash!', 'Zoʻr zarba!'),
      strong: t('Well pushed', 'Yaxshi surdi'),
      less: t('The other was stronger', 'Raqib kuchliroq chiqdi'),
      weak: t('Not enough strength', 'Kuch yetmadi'),
      gives: t('The other ram turns away!', 'Raqib qochdi!'),
      yours: t('Your ram has had enough', 'Qoʻchqoringiz charchadi'),
      won: (n) => t(`Your ram wins after ${n} clashes`, `Qoʻchqoringiz ${n}-toʻqnashuvda yutdi`),
      lost: t('This time the other ram won', 'Bu safar raqib qoʻchqor yutdi'),
    },
  },
  roosters: {
    title: t('Xoʻroz, the rooster duel', 'Xoʻroz urishtirish'),
    how: t(
      'Stay right in front of the other rooster, and press to leap when the ring turns gold. The one that loses heart jumps the fence. Nobody gets hurt.',
      'Raqib xoʻrozning roʻparasida turing, halqa tilla rangga kirganda bosib sakrang. Yuragi dov bermagani panjaradan qochadi. Hech kim jarohatlanmaydi.',
    ),
    fact: t(
      'Rooster duels were part of fairs and feasts, and even a Timurid ruler of Herat, Husayn Bayqaro, “fought cocks”, writes Babur. Today fights for money are banned in Uzbekistan, so here only feathers fly.',
      'Xoʻroz urishtirish sayil va bayramlarning bir qismi boʻlgan. Bobur yozishicha, Hirot hukmdori Husayn Boyqaro ham xoʻroz urishtirgan. Bugun Oʻzbekistonda pul tikib urishtirish taqiqlangan, shuning uchun bu yerda faqat pat uchadi.',
    ),
    words: {
      score: (s) => t(`${s} s`, `${s} s`),
      follow: t('Stay in front of the other rooster', 'Raqibning roʻparasida turing'),
      leap: t('Leap when the ring is gold', 'Halqa tilla boʻlganda sakrang'),
      high: t('Higher!', 'Balandroq!'),
      good: t('Well leapt', 'Yaxshi sakradi'),
      beside: t('You were not in front', 'Roʻparada emas edingiz'),
      early: t('Too early', 'Erta sakradi'),
      late: t('Too late', 'Kech qoldi'),
      slept: t('You did not leap', 'Sakramadi'),
      gives: t('Over the fence it goes!', 'Panjaradan qochdi!'),
      yours: t('Your rooster has had enough', 'Xoʻrozingiz qochdi'),
      won: t('Your rooster rules the ring', 'Davra sizning xoʻrozingizniki'),
      lost: t('This time the other one crows', 'Bu safar raqib qichqirdi'),
    },
  },
};
