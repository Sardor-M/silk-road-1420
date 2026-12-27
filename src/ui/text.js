import { params } from '../core/params.js';

/**
 * Every word the visitor reads, in English and Uzbek (Latin).
 * Uzbek oʻ and gʻ use U+02BB and the hard sign uses U+02BC.
 */
export const LANGUAGES = { en: 'English', uz: 'Oʻzbekcha' };

const INTERFACE = {
  en: {
    roadMap: 'Back to the map',
    chooseStop: 'Choose another place on the road',
    roadMapNote: 'Choose where to ride.',
    rideOn: 'Ride on',
    onTheWay: 'On the road',
    travelled: (day, km) => (km ? `Day ${day}. About ${km} km from Tashkent.` : 'Day 1. The caravan is ready to leave.'),
    stops: {
      tashkent: 'Tashkent',
      river: 'Syr Darya',
      steppe: 'The Hungry Steppe',
      inn: 'Caravan inn',
      pass: 'The gorge',
      samarkand: 'Samarkand',
    },
    title: 'Samarkand, 1420',
    intro: 'Ride in from the bazaar. The great madrasa is brand new.',
    loading: 'Loading',
    stories: [
      'In the hot months caravans often walked by night and slept by day.',
      'Samarkand’s blues are cobalt and copper, melted into the glaze.',
      'A loaded camel walks about four kilometres an hour, all day long.',
      'Ulugh Beg, the prince of Samarkand, and his astronomers would list 1,018 stars.',
      'A Spanish envoy came in 1404 and wrote that its gardens made the city look like a forest.',
      'Paper from Samarkand was famous across the Islamic world.',
    ],
    ride: 'Ride',
    soundNote: 'Best with sound',

    street: 'Bazaar street',
    streetNote: 'The Registan is straight ahead.',
    registan: 'Registan',
    registanNote: 'The name means “sandy place”.',
    madrasa: 'Madrasa of Ulugh Beg',
    madrasaNote: 'Built from 1417 to 1420 by a prince who loved the stars.',
    khanaqah: 'Khanaqah',
    khanaqahNote: 'A lodge for Sufis, still in scaffolding.',
    caravanserai: 'Caravanserai',
    caravanseraiNote: 'Room for merchants, their goods and their camels.',

    hintTouch: 'Hold to ride, slide to steer',
    count: (n, total) => `${n} of ${total}`,
    allFound: 'You have found every one of them.',

    menu: 'Menu',
    resume: 'Keep riding',
    close: 'Close',
    time: 'Time of day',
    dawn: 'Dawn',
    day: 'Afternoon',
    dusk: 'Dusk',
    night: 'Night',
    view: 'View',
    saddle: 'From the saddle',
    behind: 'From behind',
    nextTime: 'Change the time of day',
    changeView: 'Change the view',
    quality: 'Picture quality',
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    film: 'Film',
    qualityNote: 'Changing this reloads the scene. You keep your place.',
    sound: 'Sound',
    soundOff: 'Turn sound off',
    soundOn: 'Turn sound on',
    controls: 'Controls',
    keys: [
      ['W S', 'ride, stop and back up'],
      ['A D', 'turn'],
      ['Shift', 'gallop'],
      ['Drag', 'look around'],
      ['V', 'change the view'],
      ['T', 'change the time of day'],
      ['B', 'ring the bell'],
      ['R', 'back to the start'],
      ['P', 'take a picture'],
      ['H', 'hide everything'],
      ['M', 'sound on or off'],
    ],
    photo: 'Take a picture',
    share: 'Copy a link to this spot',
    shared: 'Link copied',
    shareFailed: 'Copy this link:',
    credits: 'Credits',
    language: 'Language',

    ratio: 'Shape',
    save: 'Save picture',
    saving: 'Saving',
    saved: 'Picture saved',
    done: 'Done',
    photoHint: 'Drag to look around',
    photoFailed: 'The picture could not be saved. Try a lower picture quality.',

    failedTitle: 'This browser cannot draw the city',
    failedText:
      'The scene needs WebGPU or WebGL 2. Update your browser, turn on hardware acceleration in its settings, or open this ' +
      'page in a recent Chrome, Edge, Safari or Firefox.',
    lostTitle: 'Part of the road did not arrive',
    lostText: 'Some files could not be loaded, even after several tries. Check your internet connection and try again.',
    stoppedTitle: 'The picture has stopped',
    stoppedText:
      'The graphics chip stopped drawing. This can happen after sleep, or when another program needs it. ' +
      '“Try again” opens this place anew.',
    retry: 'Try again',

    creditsPage: {
      back: 'Back to the road',
      made: 'How it was made',
      madeText:
        'Every model, texture, sound and note of music was made for this project, in code. Only the map of today’s Uzbekistan ' +
        'uses outside data.',
      history: 'What is known and what is guessed',
      known:
        'Caravans did go from Tashkent over the Syr Darya, across the Hungry Steppe and through the gorge near Jizzakh to ' +
        'Samarkand, about 300 km. The madrasa of Ulugh Beg was built from 1417 to 1420. Its proportions here follow the survey ' +
        'drawing of 1871–72 in the Turkestan Album and photographs of the building. The two other madrasas on today’s Registan ' +
        'did not exist yet.',
      guessed:
        'The market of Tashkent, the ferry, the well in the steppe and the inn are imagined from what is known of the region; ' +
        'the inn borrows its gate and ribbed wall from Rabat-i Malik, which stands elsewhere. Distances are shortened, and the ' +
        'storm and the sunset hurry. In Samarkand the khanaqah and the caravanserai have not survived, so their looks are a ' +
        'guess, and so are the bazaar street, its stalls and its people. The small stories are invented too. The objects in them ' +
        'were chosen to suit the time from general knowledge, not checked one by one against sources.',
      music: 'The music',
      musicText:
        'A long-necked lute, a reed flute and a frame drum, all synthesised. They play new phrases in scales built from ' +
        'intervals written down by the 13th-century theorist Safi al-Din al-Urmawi. How the scales are used and what the drum ' +
        'plays are guesses.',
      voices: 'The voices',
      voicesText:
        'Nobody in this story was recorded. A computer speaks for all of them: the small open model Kokoro in English, and ' +
        'Chatterbox, taught Uzbek by Abduqayum, in Uzbek. The voices belong to no real person.',
      map: 'The map from the sky',
      mapText:
        'The satellite pictures and heights are real, with their colours adjusted and the heights raised a little. The land of ' +
        '1420 is painted over them: today’s towns, canals and reservoirs are taken away, and the old towns, gardens and tracks ' +
        'are a guess. Shahrukhiya, Tashkent and Samarkand stand where they stood. The exact spots of the steppe and the inn are ' +
        'chosen for the story, and the gorge is placed at Tamerlane’s Gate.',
      software: 'Software and type',
      licences: 'Full licence texts',
      reference: 'Pictures used for reference only',
      referenceText:
        'Turkestan Album, 1871–72, and photographs on Wikimedia Commons, including those by Arian Zwegers (CC BY 2.0). ' +
        'None of them is included in the site.',
    },
  },

  uz: {
    roadMap: 'Xaritaga qaytish',
    chooseStop: 'Yoʻldagi boshqa joyni tanlash',
    roadMapNote: 'Qayerdan yurishni tanlang.',
    rideOn: 'Yoʻlda davom etish',
    onTheWay: 'Karvon yoʻlda',
    travelled: (day, km) => (km ? `${day}-kun. Toshkentdan taxminan ${km} km.` : '1-kun. Karvon yoʻlga chiqishga tayyor.'),
    stops: { tashkent: 'Toshkent', river: 'Sirdaryo', steppe: 'Mirzachoʻl', inn: 'Karvonsaroy', pass: 'Dara', samarkand: 'Samarqand' },
    title: 'Samarqand, 1420',
    intro: 'Bozor tomondan kirib boring. Buyuk madrasa hali yap-yangi.',
    loading: 'Yuklanmoqda',
    stories: [
      'Yozning issigʻida karvonlar koʻpincha tunda yurib, kunduzi dam olgan.',
      'Samarqandning koʻk rangi sirga qoʻshib eritilgan kobalt va misdan chiqadi.',
      'Yuk ortilgan tuya kun boʻyi soatiga toʻrt kilometrcha yuradi.',
      'Samarqand hukmdori Ulugʻbek va uning olimlari 1018 yulduzni jadvalga kiritgan.',
      '1404-yilda kelgan ispan elchisi yozishicha, bogʻlari koʻpligidan shahar oʻrmonga oʻxshagan.',
      'Samarqand qogʻozi butun islom olamida mashhur boʻlgan.',
    ],
    ride: 'Yoʻlga',
    soundNote: 'Ovoz bilan yanada yaxshi',

    street: 'Bozor koʻchasi',
    streetNote: 'Registon toʻgʻrida.',
    registan: 'Registon',
    registanNote: 'Nomi «qumloq joy» degani.',
    madrasa: 'Ulugʻbek madrasasi',
    madrasaNote: 'Uni 1417–1420-yillarda yulduzlarga oshno shahzoda qurdirgan.',
    khanaqah: 'Xonaqoh',
    khanaqahNote: 'Soʻfiylar maskani, hali havozalar ichida.',
    caravanserai: 'Karvonsaroy',
    caravanseraiNote: 'Savdogarga, moliga va tuyasiga joy topiladi.',

    hintTouch: 'Yurish uchun bosib turing, burilish uchun suring',
    count: (n, total) => `${total} tadan ${n} tasi`,
    allFound: 'Hammasini topdingiz.',

    menu: 'Menyu',
    resume: 'Yoʻlda davom etish',
    close: 'Yopish',
    time: 'Kun vaqti',
    dawn: 'Tong',
    day: 'Tushdan keyin',
    dusk: 'Shom',
    night: 'Tun',
    view: 'Koʻrinish',
    saddle: 'Egardan',
    behind: 'Orqadan',
    nextTime: 'Kun vaqtini oʻzgartirish',
    changeView: 'Koʻrinishni oʻzgartirish',
    quality: 'Tasvir sifati',
    low: 'Past',
    medium: 'Oʻrta',
    high: 'Yuqori',
    film: 'Kino',
    qualityNote: 'Sifat oʻzgarsa, sahna qayta yuklanadi. Turgan joyingiz saqlanadi.',
    sound: 'Ovoz',
    soundOff: 'Ovozni oʻchirish',
    soundOn: 'Ovozni yoqish',
    controls: 'Boshqaruv',
    keys: [
      ['W S', 'yurish, toʻxtash va orqaga'],
      ['A D', 'burilish'],
      ['Shift', 'choptirish'],
      ['Sichqoncha', 'bosib surib atrofga qarash'],
      ['V', 'koʻrinishni oʻzgartirish'],
      ['T', 'kun vaqtini oʻzgartirish'],
      ['B', 'qoʻngʻiroqni chalish'],
      ['R', 'boshiga qaytish'],
      ['P', 'suratga olish'],
      ['H', 'hammasini yashirish'],
      ['M', 'ovozni yoqish yoki oʻchirish'],
    ],
    photo: 'Suratga olish',
    share: 'Shu joyga havolani nusxalash',
    shared: 'Havola nusxalandi',
    shareFailed: 'Mana havola:',
    credits: 'Mualliflik',
    language: 'Til',

    ratio: 'Shakli',
    save: 'Suratni saqlash',
    saving: 'Saqlanmoqda',
    saved: 'Surat saqlandi',
    done: 'Tayyor',
    photoHint: 'Atrofga qarash uchun suring',
    photoFailed: 'Suratni saqlab boʻlmadi. Tasvir sifatini pasaytirib koʻring.',

    failedTitle: 'Bu brauzer shaharni chiza olmaydi',
    failedText:
      'Sahna uchun WebGPU yoki WebGL 2 kerak. Brauzerni yangilang, sozlamalarda apparat tezlatkichini yoqing yoki sahifani ' +
      'yangi Chrome, Edge, Safari yoki Firefox orqali oching.',
    lostTitle: 'Yoʻlning bir qismi yetib kelmadi',
    lostText: 'Baʼzi fayllar bir necha urinishdan keyin ham yuklanmadi. Internet aloqasini tekshirib, qayta urinib koʻring.',
    stoppedTitle: 'Tasvir toʻxtab qoldi',
    stoppedText:
      'Grafik protsessor chizishni toʻxtatdi. Bu qurilma uyqudan uygʻonganda yoki unga boshqa dastur kerak boʻlganda ' +
      'yuz beradi. «Qayta urinish» shu joyni yangidan ochadi.',
    retry: 'Qayta urinish',

    creditsPage: {
      back: 'Yoʻlga qaytish',
      made: 'Qanday yaratilgan',
      madeText:
        'Barcha modellar, teksturalar, tovushlar va musiqa shu loyiha uchun kod yordamida yaratilgan. Faqat bugungi ' +
        'Oʻzbekiston xaritasida tashqi maʼlumotlardan foydalanilgan.',
      history: 'Nima maʼlum, nima taxmin',
      known:
        'Karvonlar chindan ham Toshkentdan Sirdaryo orqali, Mirzachoʻl va Jizzax yaqinidagi dara boʻylab Samarqandga borgan, bu ' +
        'taxminan 300 km. Ulugʻbek madrasasi 1417–1420-yillarda qurilgan. Uning nisbatlari «Turkiston albomi»dagi ' +
        '1871–72-yillarda chizilgan oʻlchov chizmasi va binoning suratlariga asoslangan. Bugungi Registondagi qolgan ikki ' +
        'madrasa u paytda hali yoʻq edi.',
      guessed:
        'Toshkent bozori, kechuv, choʻldagi sardoba va karvonsaroy oʻlka haqidagi bilimlarga tayanib tasavvur qilingan. ' +
        'Karvonsaroyning darvozasi va qovurgʻali devori boshqa joydagi Raboti Malikdan olingan. Masofalar qisqartirilgan, boʻron ' +
        'va quyosh botishi tezlashtirilgan. Samarqandda xonaqoh va karvonsaroy saqlanib qolmagan, shuning uchun ularning ' +
        'koʻrinishi taxminiy. Bozor koʻchasi, doʻkonlar va odamlar ham shunday. Kichik hikoyalar ham toʻqima. Ulardagi buyumlar ' +
        'umumiy bilimga tayanib, davrga moslab tanlangan, lekin manbalar boʻyicha birma-bir tekshirilmagan.',
      music: 'Musiqa',
      musicText:
        'Uzun dastali tor cholgʻusi, nay va doira, hammasi sintez qilingan. Ular XIII asr nazariyotchisi Safiuddin Urmaviy ' +
        'yozib qoldirgan pardalar asosida yangi kuylar chaladi. Pardalarning qoʻllanishi va doira usullari esa taxminiy.',
      voices: 'Ovozlar',
      voicesText:
        'Bu hikoyadagi hech kimning ovozi yozib olinmagan. Hammasining oʻrniga kompyuter gapiradi: inglizchada kichik ochiq Kokoro modeli, ' +
        'oʻzbekchada esa Abduqayum oʻzbek tiliga oʻrgatgan Chatterbox modeli. Ovozlar hech bir real odamga tegishli emas.',
      map: 'Osmondan koʻrinadigan xarita',
      mapText:
        'Sunʼiy yoʻldosh suratlari va balandliklar haqiqiy, faqat ranglar moslangan va balandliklar biroz oshirilgan. Ularning ' +
        'ustiga 1420-yil yeri chizilgan: bugungi shaharlar, kanallar va suv omborlari olib tashlangan, eski shaharlar, bogʻlar ' +
        'va yoʻllar esa taxminiy. Shohruxiya, Toshkent va Samarqand oʻz joyida turibdi. Choʻl va karvonsaroyning aniq joyi ' +
        'hikoya uchun tanlangan, dara esa Temur darvozasida koʻrsatilgan.',
      software: 'Dasturlar va shriftlar',
      licences: 'Litsenziyalarning toʻliq matni',
      reference: 'Faqat namuna sifatida foydalanilgan suratlar',
      referenceText:
        '«Turkiston albomi», 1871–72, hamda Wikimedia Commons suratlari, jumladan Arian Zwegers olgan suratlar (CC BY ' +
        '2.0). Ularning hech biri saytga kiritilmagan.',
    },
  },
};

/** id: [title, text] in each language. Ids are stored in visitors' browsers, so do not rename them. */
const FINDS = {
  // tashkent
  grapes: {
    en: ['Teamwork', 'The plan was grapes. The small one has only just learned which part of the plan is his.'],
    uz: ['Jamoaviy ish', 'Reja uzum haqida edi. Kichigi bu rejada oʻziga qaysi ish tekkanini endi tushundi.'],
  },
  listen: {
    en: ['The seventh melon', 'He has knocked on six melons and believed none of them. The seventh is saying something.'],
    uz: ['Yettinchi qovun', 'Olti qovunni chertib koʻrdi, birortasiga ham ishonmadi. Yettinchisi bir narsa deyapti.'],
  },
  hen: {
    en: ['Packed and ready', 'One shawl, one spoon, one hen. She is coming to Samarkand too. Her father and the hen have not been told.'],
    uz: ['Yoʻlga tayyor', 'Bitta roʻmol, bitta qoshiq, bitta tovuq. U ham Samarqandga boradi. Buni otasi ham, tovuq ham hali bilmaydi.'],
  },
  haystack: {
    en: [
      'The walking haystack',
      'It left the field before sunrise. Somewhere inside there is a donkey, who would like it known that this was not his idea.',
    ],
    uz: [
      'Yurib ketayotgan pichan',
      'U daladan tong otmasdan chiqqan. Ichida eshak ham bor. Bu ish uning fikri boʻlmaganini hamma bilib qoʻyishini istaydi.',
    ],
  },
  // river
  boots: {
    en: ['Dry boots', 'He is wet to the knees, and so is his robe. The boots are perfect.'],
    uz: ['Quruq etiklar', 'Oʻzi tizzasigacha hoʻl, toʻni ham hoʻl. Etiklari esa quppa-quruq.'],
  },
  heron: {
    en: ['Shared work', 'He has caught five fish since first light. So has the heron, and they are the same five.'],
    uz: ['Sherikchilik', 'Tong yorishgandan beri beshta baliq tutdi. Qarqara ham beshta. Oʻsha beshtasini.'],
  },
  captain: {
    en: ['The captain', 'He is taking her across himself. Nobody has told him yet that the boat is tied up.'],
    uz: ['Darga', 'Qayiqni daryodan oʻzi olib oʻtmoqchi. Bogʻlogʻliq ekanini unga hali hech kim aytmadi.'],
  },
  skin: {
    en: ['One more breath', 'Blow up a goatskin, tie it shut, float across the river. He is still at the first part.'],
    uz: ['Yana bir nafas', 'Meshni puflab shishirasan, ogʻzini bogʻlaysan, daryodan suzib oʻtasan. U hali birinchi ishda.'],
  },
  // steppe
  shade: {
    en: ['The only shade', 'This steppe has one tall stone and one shadow. Everybody knows their place in the queue.'],
    uz: ['Yagona soya', 'Bu choʻlda bitta baland tosh bor, soyasi ham bitta. Navbatda hamma oʻz oʻrnini biladi.'],
  },
  sentries: {
    en: ['The watch', 'Four of them are looking for eagles. The fifth is looking at you.'],
    uz: ['Qorovullar', 'Toʻrttasi burgutni poylayapti. Beshinchisi sizni.'],
  },
  slipper: {
    en: ['Room for one', 'Somebody lost a slipper on the salt and hopped on without it. Somebody else has moved in.'],
    uz: ['Bir kishilik uy', 'Kimdir shoʻrxokda kavushini yoʻqotib, bir oyoqlab ketibdi. Kimdir esa koʻchib kiribdi.'],
  },
  sand: {
    en: ['The left boot', 'The storm is over. The right boot made a small hill. This is the left one.'],
    uz: ['Chap etik', 'Boʻron tindi. Oʻng etikdan kichikroq tepalik chiqdi. Endi navbat chapiga.'],
  },
  // inn
  ring: {
    en: ['The ring', 'He lost it out there, in the dark. He is looking for it here, because here there is light.'],
    uz: ['Uzuk', 'Uzugini anavi yerda, qorongʻida yoʻqotgan. Bu yerda qidiryapti, chunki bu yer yorugʻ.'],
  },
  spots: {
    en: [
      'Three hundred stars',
      'The lantern throws them on the ground every night. The kitten has not caught one yet, but the night is long.',
    ],
    uz: ['Uch yuzta yulduz', 'Fonus ularni har kecha yerga sochadi. Mushukcha hali bittasini ham tutolmadi, lekin tun uzun.'],
  },
  snore: {
    en: ['The quiet corner', 'He paid extra for a quiet place to sleep. It is between the two best snorers on the road.'],
    uz: ['Tinch burchak', 'Tinch joyda uxlash uchun ortiqcha pul toʻladi. Joyi yoʻldagi eng zoʻr ikki xurrakchining oʻrtasida ekan.'],
  },
  watch: {
    en: ['The night watch', 'Two of them guard the roof until morning. Only the owl is awake, and she is not paid for it.'],
    uz: ['Tungi qorovul', 'Tomni tonggacha ikkovi qoʻriqlaydi. Uygʻogʻi boyoʻgʻli, unga esa haq toʻlashmaydi.'],
  },
  // pass
  echo: {
    en: ['A talk with the mountain', 'He has shouted his name at it twenty times. The mountain has it almost right.'],
    uz: ['Togʻ bilan suhbat', 'Unga oʻz ismini yigirma marta aytib baqirdi. Togʻ deyarli toʻgʻri aytyapti.'],
  },
  ledge: {
    en: ['The view', 'He climbed up there for the view. He has been admiring it since yesterday, and he does not need any help.'],
    uz: ['Manzara', 'U yerga manzarani koʻrgani chiqqan. Kechadan beri tomosha qilyapti, yordam ham kerak emas.'],
  },
  stone: {
    en: ['One stone each', 'Every traveller adds a stone to the heap, for luck. He would like a lot of luck.'],
    uz: ['Har kimdan bitta tosh', 'Har bir yoʻlovchi omad tilab uyumga bitta tosh qoʻshadi. Bu kishiga koʻp omad kerak ekan.'],
  },
  lookout: {
    en: ['The first to see it', 'From up there she can already see Samarkand. Her father can see only her feet, and believes every word.'],
    uz: [
      'Birinchi boʻlib koʻrgan',
      'Shu balanddan unga Samarqand allaqachon koʻrinib turibdi. Otasiga faqat uning oyoqlari koʻrinadi, lekin har bir soʻziga ishonadi.',
    ],
  },
  // samarkand
  cat: {
    en: ['The best carpet', 'The merchant has lowered the price twice. The cat is not part of the offer, and the cat is not moving.'],
    uz: ['Eng yaxshi gilam', 'Savdogar narxni ikki marta tushirdi. Mushuk sotilmaydi, joyidan jilish niyati ham yoʻq.'],
  },
  raisins: {
    en: ['Quality control', 'Eleven raisins so far. The sparrow would like to try one more, to be sure.'],
    uz: ['Sifat nazorati', 'Hozircha oʻn bitta mayiz. Chumchuq ishonch hosil qilish uchun yana bittasini totib koʻrmoqchi.'],
  },
  bowl: {
    en: [
      'Nearly as good as new',
      'It survived the whole road from China, then met an elbow in Samarkand. Six small rivets later, it holds soup again.',
    ],
    uz: [
      'Deyarli yangidek',
      'Xitoydan butun yoʻlni eson-omon bosib oʻtdi, Samarqandda esa bitta tirsakka duch keldi. Oltita mayda parchindan keyin yana shoʻrva quysa boʻladi.',
    ],
  },
  astrolabe: {
    en: ['First lesson', 'By his reading, the sun will rise in the south tomorrow. The astrolabe is upside down.'],
    uz: ['Birinchi dars', 'Uning hisobicha, ertaga quyosh janubdan chiqadi. Usturlobni teskari ushlab turibdi.'],
  },
  tile: {
    en: ['The tenth tile', 'Nine tiles fit the star. The tenth does not, and each man remembers the other one cutting it.'],
    uz: ['Oʻninchi koshin', 'Toʻqqizta koshin yulduzga mos tushdi. Oʻninchisi tushmadi, va har biri uni narigisi kesgan deb eslaydi.'],
  },
  donkey: {
    en: ['A difference of opinion', 'The load is light and the road is short. The donkey has heard both arguments and is staying here.'],
    uz: ['Kelishmovchilik', 'Yuk yengil, yoʻl yaqin. Eshak ikkala dalilni ham eshitdi va shu yerda qolishga qaror qildi.'],
  },
  kite: {
    en: ['Samarkand paper', 'People write letters on Samarkand paper from here to Cairo. He has found a better use for it.'],
    uz: ['Samarqand qogʻozi', 'Bu yerdan Qohiragacha hamma Samarqand qogʻoziga xat yozadi. U esa qogʻozga yaxshiroq ish topdi.'],
  },
  chess: {
    en: [
      'Great chess',
      'The board has 112 squares, and each side has two giraffes and two camels. The man in green is losing on all of them.',
    ],
    uz: ['Katta shaxmat', 'Taxtada 112 ta katak bor, har tomonda ikkitadan jirafa va tuya. Yashil choponli kishi hammasida yutqazyapti.'],
  },
  empty: {
    en: [
      'Nothing here yet',
      'In about two hundred years a very famous building will stand on this side of the square. For now it belongs to a sheep.',
    ],
    uz: [
      'Hozircha boʻsh joy',
      'Ikki yuz yillardan keyin maydonning shu tomonida juda mashhur bino qad koʻtaradi. Hozircha bu joy qoʻyniki.',
    ],
  },
  hoopoe: {
    en: ['The guide', 'In the old poem, a hoopoe leads all the birds of the world on a great journey. This one is looking for ants.'],
    uz: ['Yoʻlboshchi', 'Qadimiy dostonda hudhud dunyodagi barcha qushlarni uzoq safarga boshlab boradi. Bunisi chumoli qidiryapti.'],
  },
  water: {
    en: ['A small leak', 'The water carrier thinks the skin is getting lighter because he is getting stronger. The sparrows know why.'],
    uz: ['Kichkina teshik', 'Meshkobchi mesh yengillashganini kuchga toʻlganidan deb oʻylaydi. Chumchuqlar sababini biladi.'],
  },
  euclid: {
    en: ['Book one', 'He promised to finish Euclid by the end of the week. He has reached the first triangle.'],
    uz: ['Birinchi kitob', 'U Evklidni hafta oxirigacha tugatishga vaʼda bergan edi. Hozircha birinchi uchburchakkacha yetdi.'],
  },
  goat: {
    en: ['A close reader', 'The goat found the accounts a little dry. It has moved on to the poetry.'],
    uz: ['Sinchkov kitobxon', 'Echkiga hisob-kitob daftari quruqroq tuyuldi. Endi sheʼrlarga oʻtdi.'],
  },
  melon: {
    en: ['The sweetest melon', 'Everyone here taps a melon to hear if it is ripe. The hedgehog has its own method.'],
    uz: ['Eng shirin qovun', 'Bu yerda hamma qovunning pishganini chertib biladi. Tipratikanning oʻz usuli bor.'],
  },
  parrot: {
    en: ['The parrot from Delhi', 'It learned to bargain on the way here. Its first price is always too high.'],
    uz: ['Dehlilik toʻti', 'Yoʻlda kelguncha savdolashishni oʻrganib olibdi. Birinchi aytgan narxi doim baland.'],
  },
  helmet: {
    en: ['Retired', 'This helmet has seen Delhi and Ankara. Now it is home, and mostly eggs.'],
    uz: ['Isteʼfoda', 'Bu dubulgʻa Dehlini ham, Anqarani ham koʻrgan. Endi uyda, ichi toʻla tuxum.'],
  },
  scales: {
    en: ['A fair weight', 'Saffron is sold by weight. Today it weighs exactly one pigeon.'],
    uz: ['Toʻgʻri tarozi', 'Zaʼfaron tortib sotiladi. Bugun uning ogʻirligi roppa-rosa bitta kaptar.'],
  },
  bricks: {
    en: ['Signed', 'The bricks were left out to dry. A small dog has checked every one of them.'],
    uz: ['Imzo qoʻyilgan', 'Gʻishtlar quritishga qoʻyilgan edi. Kichkina it ularning har birini tekshirib chiqibdi.'],
  },
  cobalt: {
    en: ['Cobalt', 'He fell asleep against the glaze buckets. He woke up as the most expensive dog in Samarkand.'],
    uz: ['Lojuvard', 'Sir chelaklariga suyanib uxlab qolgan edi. Samarqanddagi eng qimmat it boʻlib uygʻondi.'],
  },
  tortoise: {
    en: ['The express', 'It left the bazaar in spring. It hopes to reach the madrasa before the lectures end.'],
    uz: ['Tezyurar chopar', 'Bozordan bahorda yoʻlga chiqqan edi. Darslar tugamasidan madrasaga yetib borish niyatida.'],
  },
  bread: {
    en: ['Eleven loaves', 'He was sent for twelve. Eleven are on his head.'],
    uz: ['Oʻn bitta non', 'Uni oʻn ikkita nonga yuborishgan edi. Oʻn bittasi boshida.'],
  },
  shoes: {
    en: ['One short', 'Seven pairs of shoes by the door, and one left over. Somewhere inside, a student is deep in thought.'],
    uz: ['Bittasi kam', 'Eshik oldida yetti juft oyoq kiyim va yana bir poyi. Ichkarida bir talaba chuqur xayolga choʻmgan.'],
  },
  kittens: {
    en: ['Wheat, barley, kittens', 'Three jars were delivered this morning. The merchant only ordered two kinds.'],
    uz: ['Bugʻdoy, arpa, mushukchalar', 'Ertalab uchta xum keltirishdi. Savdogar faqat ikki xil mol buyurgan edi.'],
  },
  stars: {
    en: ['Four hundred and six', 'He means to count every star. The prince who built this madrasa will get as far as 1,018.'],
    uz: ['Toʻrt yuz olti', 'U hamma yulduzni sanab chiqmoqchi. Bu madrasani qurdirgan shahzoda 1018 tagacha boradi.'],
  },
};

export const FIND_IDS = Object.keys(FINDS);

function firstLanguage() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem('samarkand.language'));
  } catch {
    /* storage may be blocked */
  }
  const wanted = [params.lang, saved, ...(navigator.languages || [navigator.language || 'en'])];
  return wanted.map((l) => l?.slice(0, 2).toLowerCase()).find((l) => l in LANGUAGES) || 'en';
}

let language = null;
const listeners = new Set();
export const getLanguage = () => (language ??= firstLanguage());
export function setLanguage(next) {
  if (!(next in LANGUAGES)) return;
  language = next;
  try {
    localStorage.setItem('samarkand.language', JSON.stringify(next));
  } catch {
    /* not remembered, that is all */
  }
  document.documentElement.lang = next;
  // a language in the address would win again on the next page
  const address = new URL(location.href);
  if (address.searchParams.has('lang')) {
    address.searchParams.set('lang', next);
    history.replaceState(history.state, '', address);
  }
  listeners.forEach((fn) => fn(next));
}
export const onLanguage = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const text = (key) => INTERFACE[getLanguage()][key];
/** The same word in a language of your choice. */
export const textIn = (lang, key) => INTERFACE[lang][key];
/** The title and first line everywhere on the road before Samarkand. */
export const ROAD_TITLE = {
  en: { title: 'The Silk Road, 1420', intro: 'Join a caravan to the most beautiful city on Earth, 600 years ago.' },
  uz: { title: 'Ipak yoʻli, 1420', intro: '600 yil avval yer yuzidagi eng goʻzal shaharga yoʻl olgan karvonga qoʻshiling.' },
};
/** Adds the names and notes of a place: { en: { ford: 'The ford', fordNote: '…' }, uz: {…} } */
export function addWords(words = {}) {
  for (const [lang, entries] of Object.entries(words)) Object.assign(INTERFACE[lang], entries);
}
export const findText = (id) => {
  const [title, body] = FINDS[id][getLanguage()];
  return { title, text: body };
};
