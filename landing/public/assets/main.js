document.getElementById('year-now').textContent = new Date().getFullYear();

// ---------- Language ----------
// Plain object, no i18n library — this page has no build step (see
// landing/README.md), so a flat dictionary + textContent swap is simpler
// than pulling in a framework for three languages' worth of static copy.
var STRINGS = {
  uz: {
    "faq.title": "Koʻp soʻraladigan savollar",
    "faq.q1": "Shelfiee bepulmi?",
    "faq.a1": "Ha, Shelfiee bepul. Faqat bir vaqtda qoʻyiladigan eʼlonlar soni va bir oyda bogʻlanish mumkin boʻlgan kitob egalari soni cheklangan.",
    "faq.q2": "Qaysi qurilmalarda ishlaydi?",
    "faq.a2": "Brauzerda va Android telefonda (Google Play). iPhone’da app.shelfiee.uz sahifasini Safari’da oching, “Ulashish” tugmasini bosing va “Bosh ekranga qoʻshish”ni tanlang.",
    "faq.q3": "Shelfiee’da elektron kitob oʻqisa boʻladimi?",
    "faq.a3": "Yoʻq. Shelfiee kitob matnini bermaydi. Bu oʻqiyotgan va oʻqigan kitoblaringizni, jumladan elektron va audiokitoblarni, yozib boradigan kundalik.",
    "faq.q4": "Boshqa ilovadagi kitoblarimni koʻchirsam boʻladimi?",
    "faq.a4": "Ha. Kitoblar roʻyxatini Excel (.xlsx, .xls) yoki CSV fayldan yuklashingiz mumkin.",
    "faq.q5": "Maʼlumotlarimni yuklab olsam boʻladimi?",
    "faq.a5": "Ha. Kutubxonangizni istalgan vaqtda Excel, CSV yoki JSON formatida saqlab olasiz.",
    "faq.q6": "Kitob almashish qanday ishlaydi?",
    "faq.a6": "Kitobingizga almashish yoki sotish eʼlonini qoʻyasiz. Tizimga kirgan kitobxonlar siz bilan Telegram yoki telefon orqali bogʻlanadi. Shelfiee toʻlov qabul qilmaydi: kelishuv ikki tomon oʻrtasida boʻladi.",
    "faq.q7": "Hisobimni qanday oʻchiraman?",
    "faq.a7": "murojaat@shelfiee.uz manziliga yozing. Profilingiz, kutubxonangiz, eʼlonlaringiz va rasmlaringizni oʻchiramiz.",
    "meta.title": "Shelfiee — kitob oʻqish kundaligi va shaxsiy kutubxona",
    "meta.description": "Kitob oʻqish ilovasi: oʻqiganlaringizni yozing, kunlik maqsad qoʻying, doʻstlar bilan kitob almashing. Veb, iPhone va Android uchun bepul.",
    "controls.langAriaLabel": "Til",
    "nav.features": "Imkoniyatlar",
    "nav.year": "Yil videosi",
    "nav.how": "Qanday ishlaydi",
    "nav.start": "Bepul boshlash",
    "hero.eyebrow": "📚 Kitob sevuvchilar uchun",
    "hero.title1": "Kutubxonangiz —",
    "hero.title2": "choʻntagingizda.",
    "hero.lead": "Har bir kitobni kuzating, har kuni biroz oʻqing, doʻstlar bilan almashing va yilingizni ulashishga arziydigan 60 soniyalik videoga aylantiring.",
    "hero.ctaPrimary": "Bepul boshlash",
    "hero.ctaSecondary": "Yil videosini koʻring",
    "hero.note": "Veb, iPhone va Android · oʻzbek, rus va ingliz tillarida",
    "chip.streak": "🔥 31 kunlik seriya",
    "chip.books": "📚 Bu yil 24 ta kitob",
    "chip.sprinter": "⚡ Sprinter",
    "scr.left": "qoldi",
    "scr.hint": "Telefonni chetga qoʻying va oʻqishga shoʻngʻing",
    "scr.finish": "✓ Tugatish",
    "scr.pause": "❚❚ Pauza",
    "scr.goal": "2026-yil maqsadi",
    "scr.goalLine": "6 ta kitob qoldi · 5 tasi rejada",
    "scr.library": "Kutubxona",
    "tick.1": "Oʻqing",
    "tick.2": "Rejalang",
    "tick.3": "Almashing",
    "tick.4": "Ulashing",
    "tick.5": "Takrorlang",
    "year.tag": "Yangi · Yil kitoblarda",
    "year.title": "Yilingiz — 60 soniyalik videoda.",
    "year.text": "Oʻqilgan kitoblar, sahifalar, sevimli janr va muallifingiz, eng tez oʻqiganingiz — musiqa bilan. Bir bosishda Instagram, Telegram yoki YouTube uchun tayyor.",
    "year.cta": "Videomni yaratish",
    "story.1k": "MENING 2026-YILIM",
    "story.1v": "ta kitob tugatildi",
    "story.2k": "SEVIMLI JANR",
    "story.2v": "Badiiy",
    "story.3k": "ENG KOʻP OʻQILGAN MUALLIF",
    "story.3v": "ta kitob bir muallifdan",
    "story.4k": "SIZNING TURINGIZ",
    "story.4v": "Sprinter",
    "feat.title": "Kitobxon uchun hamma narsa.",
    "feat.sub": "Odamlar haqiqatan qanday oʻqisa, shunga moslab yaratilgan: bir necha daqiqadan, koʻp kitobdan.",
    "t1.title": "Kitobdan uzilmaslik uchun taymer",
    "t1.text": "30 daqiqalik fokus, toʻladigan halqa va nihoyat chetga qoʻyish mumkin boʻlgan telefon.",
    "t2.title": "Uzgingiz kelmaydigan seriya",
    "t2.text": "Har kuni biroz oʻqing va qatorning toʻlib borishini kuzating.",
    "t3.title": "Yilni rejalang",
    "t3.text": "Har bir kitobni qaysi yilda oʻqishni tanlang. Tugatganingizda u yonadi.",
    "t4.title": "Almashing yoki soting",
    "t4.text": "Kitobga ikkinchi hayot bering — yaqin atrofdagi kitobxonlarga.",
    "t4.pin": "📍 Yaqinda almashuv",
    "t5.title": "Birga oʻqing",
    "t5.text": "Doʻstingizni taklif qiling va bir xil taymerni boshlang.",
    "t6.title": "Barcha javonlar — bitta ilovada",
    "t6.text": "Oʻqimoqchiman, oʻqiyapman, tugatdim. Muqova, baho va yozuvlar bir joyda.",
    "t7.title": "Maʼlumotlaringiz sizniki",
    "t7.text": "Butun kutubxonangizni istalgan payt eksport qiling.",
    "how.title": "Bir daqiqada boshlang.",
    "how1.title": "Kitob qoʻshing",
    "how1.text": "Nomini yozing — shuning oʻzi yetadi. Muqova, sahifa va holatni xohlasangiz keyin qoʻshasiz.",
    "how2.title": "Har kuni biroz oʻqing",
    "how2.text": "Taymerdan foydalaning, seriyani saqlang va yillik maqsadni belgilab boring.",
    "how3.title": "Yilingizni ulashing",
    "how3.text": "Dekabrda hikoyangizni rasm yoki video qilib oling va doʻstlarga koʻrsating.",
    "cta.title": "Bu yil koʻproq oʻqiydigan yil boʻlsin.",
    "cta.body": "Veb, iPhone va Android uchun bepul boshlang.",
    "cta.primary": "Bepul boshlash",
    "cta.google": "Google Play orqali yuklash",
    "footer.tagline": "Shaxsiy kutubxonangizni tartibga soluvchi, mutolaani kuzatuvchi va kitobxonlarni bogʻlovchi ilova.",
    "footer.appHeading": "Ilova",
    "footer.openApp": "Ilovani ochish",
    "footer.legalHeading": "Huquqiy",
    "footer.privacy": "Maxfiylik siyosati",
    "footer.terms": "Foydalanish shartlari",
    "footer.contact": "Bogʻlanish",
    "footer.location": "Toshkent, Oʻzbekiston"
  },
  ru: {
    "faq.title": "Частые вопросы",
    "faq.q1": "Shelfiee бесплатный?",
    "faq.a1": "Да, Shelfiee бесплатный. Ограничено только число одновременных объявлений и число владельцев книг, с которыми можно связаться за месяц.",
    "faq.q2": "На каких устройствах он работает?",
    "faq.a2": "В браузере и на Android (Google Play). На iPhone откройте app.shelfiee.uz в Safari, нажмите «Поделиться» и выберите «На экран „Домой“».",
    "faq.q3": "Можно ли читать книги в Shelfiee?",
    "faq.a3": "Нет. Shelfiee не даёт тексты книг. Это дневник, в котором вы отмечаете, что читаете и что прочитали, включая электронные и аудиокниги.",
    "faq.q4": "Можно перенести книги из другого приложения?",
    "faq.a4": "Да. Список книг можно загрузить из файла Excel (.xlsx, .xls) или CSV.",
    "faq.q5": "Можно скачать свои данные?",
    "faq.a5": "Да. Библиотеку можно в любой момент сохранить в Excel, CSV или JSON.",
    "faq.q6": "Как работает обмен книгами?",
    "faq.a6": "Вы размещаете объявление об обмене или продаже своей книги. Вошедшие в приложение читатели связываются с вами в Telegram или по телефону. Shelfiee не принимает оплату: вы договариваетесь между собой.",
    "faq.q7": "Как удалить аккаунт?",
    "faq.a7": "Напишите на murojaat@shelfiee.uz. Мы удалим ваш профиль, библиотеку, объявления и фотографии.",
    "meta.title": "Shelfiee — дневник чтения и личная библиотека",
    "meta.description": "Приложение для учёта прочитанных книг: дневник чтения, цель на день и обмен книгами с друзьями. Бесплатно в вебе, на iPhone и Android.",
    "controls.langAriaLabel": "Язык",
    "nav.features": "Возможности",
    "nav.year": "Видео года",
    "nav.how": "Как это работает",
    "nav.start": "Начать бесплатно",
    "hero.eyebrow": "📚 Для тех, кто любит читать",
    "hero.title1": "Ваша библиотека",
    "hero.title2": "в кармане.",
    "hero.lead": "Следите за каждой книгой, читайте понемногу каждый день, обменивайтесь с друзьями и превращайте свой год в видео на 60 секунд, которым хочется поделиться.",
    "hero.ctaPrimary": "Начать бесплатно",
    "hero.ctaSecondary": "Смотреть видео года",
    "hero.note": "Веб, iPhone и Android · на узбекском, русском и английском",
    "chip.streak": "🔥 Серия 31 день",
    "chip.books": "📚 24 книги в этом году",
    "chip.sprinter": "⚡ Спринтер",
    "scr.left": "осталось",
    "scr.hint": "Отложите телефон и погрузитесь в книгу",
    "scr.finish": "✓ Закончить",
    "scr.pause": "❚❚ Пауза",
    "scr.goal": "Цель на 2026",
    "scr.goalLine": "Осталось 6 книг · 5 в планах",
    "scr.library": "Библиотека",
    "tick.1": "Читайте",
    "tick.2": "Планируйте",
    "tick.3": "Меняйтесь",
    "tick.4": "Делитесь",
    "tick.5": "Повторяйте",
    "year.tag": "Новое · Год в книгах",
    "year.title": "Ваш год — в видео на 60 секунд.",
    "year.text": "Прочитанные книги, страницы, любимый жанр и автор, самое быстрое чтение — под музыку. Одно нажатие, и видео готово для Instagram, Telegram или YouTube.",
    "year.cta": "Создать моё видео",
    "story.1k": "МОЙ 2026",
    "story.1v": "книги прочитано",
    "story.2k": "ЛЮБИМЫЙ ЖАНР",
    "story.2v": "Проза",
    "story.3k": "САМЫЙ ЧИТАЕМЫЙ АВТОР",
    "story.3v": "книги одного автора",
    "story.4k": "ВАШ ТИП",
    "story.4v": "Спринтер",
    "feat.title": "Всё, что нужно читателю.",
    "feat.sub": "Создано для того, как люди читают на самом деле: по несколько минут, много книг сразу.",
    "t1.title": "Таймер, который держит вас в книге",
    "t1.text": "30 минут фокуса, кольцо, которое заполняется, и телефон, который наконец можно отложить.",
    "t2.title": "Серия, которую не хочется прерывать",
    "t2.text": "Читайте понемногу каждый день и смотрите, как заполняется ряд.",
    "t3.title": "Планируйте год",
    "t3.text": "Выберите год, в котором прочтёте каждую книгу. Она загорится, когда вы её закончите.",
    "t4.title": "Меняйте или продавайте",
    "t4.text": "Дайте книге вторую жизнь среди читателей рядом с вами.",
    "t4.pin": "📍 Обмен рядом с вами",
    "t5.title": "Читайте вместе",
    "t5.text": "Пригласите друга и запустите один и тот же таймер.",
    "t6.title": "Все полки в одном приложении",
    "t6.text": "Хочу прочитать, читаю, прочитано. Обложки, оценки и заметки в одном месте.",
    "t7.title": "Ваши данные остаются вашими",
    "t7.text": "Экспортируйте всю библиотеку, когда захотите.",
    "how.title": "Начните меньше чем за минуту.",
    "how1.title": "Добавьте книгу",
    "how1.text": "Введите название — этого достаточно. Обложку, страницы и статус добавите, когда захотите.",
    "how2.title": "Читайте понемногу каждый день",
    "how2.text": "Используйте таймер, сохраняйте серию и отмечайте годовую цель.",
    "how3.title": "Поделитесь своим годом",
    "how3.text": "В декабре получите итоги в виде картинки или видео и покажите друзьям.",
    "cta.title": "Пусть этот год станет годом, когда вы читаете больше.",
    "cta.body": "Начните бесплатно в вебе, на iPhone и Android.",
    "cta.primary": "Начать бесплатно",
    "cta.google": "Скачать в Google Play",
    "footer.tagline": "Приложение, которое упорядочивает личную библиотеку, следит за чтением и объединяет читателей.",
    "footer.appHeading": "Приложение",
    "footer.openApp": "Открыть приложение",
    "footer.legalHeading": "Правовая информация",
    "footer.privacy": "Политика конфиденциальности",
    "footer.terms": "Условия использования",
    "footer.contact": "Связаться",
    "footer.location": "Ташкент, Узбекистан"
  },
  en: {
    "faq.title": "Frequently asked questions",
    "faq.q1": "Is Shelfiee free?",
    "faq.a1": "Yes, Shelfiee is free. The only limits are on how many listings you can have at once and how many book owners you can contact in a month.",
    "faq.q2": "Which devices does it work on?",
    "faq.a2": "In the browser and on Android (Google Play). On an iPhone, open app.shelfiee.uz in Safari, tap Share and choose Add to Home Screen.",
    "faq.q3": "Can I read e-books in Shelfiee?",
    "faq.a3": "No. Shelfiee does not provide book texts. It is a diary of what you are reading and have read, including e-books and audiobooks.",
    "faq.q4": "Can I bring my books from another app?",
    "faq.a4": "Yes. You can import a list from an Excel (.xlsx, .xls) or CSV file.",
    "faq.q5": "Can I download my data?",
    "faq.a5": "Yes. You can save your library as Excel, CSV or JSON at any time.",
    "faq.q6": "How does book exchange work?",
    "faq.a6": "You list one of your books for exchange or sale. Signed-in readers contact you on Telegram or by phone. Shelfiee does not take payments: the deal is between the two of you.",
    "faq.q7": "How do I delete my account?",
    "faq.a7": "Write to murojaat@shelfiee.uz. We will remove your profile, library, listings and photos.",
    "meta.title": "Shelfiee — reading tracker and personal library",
    "meta.description": "A reading tracker: log your books, set a daily reading goal and swap books with friends. Free on web, iPhone and Android.",
    "controls.langAriaLabel": "Language",
    "nav.features": "Features",
    "nav.year": "Year video",
    "nav.how": "How it works",
    "nav.start": "Start free",
    "hero.eyebrow": "📚 For people who love reading",
    "hero.title1": "Your library in",
    "hero.title2": "your pocket.",
    "hero.lead": "Track every book, read a little every day, swap with friends, and turn your year into a 60-second video worth sharing.",
    "hero.ctaPrimary": "Start for free",
    "hero.ctaSecondary": "See the year video",
    "hero.note": "Web, iPhone and Android · Uzbek, Russian and English",
    "chip.streak": "🔥 31-day streak",
    "chip.books": "📚 24 books this year",
    "chip.sprinter": "⚡ Sprinter",
    "scr.left": "left",
    "scr.hint": "Put the phone aside and dive in",
    "scr.finish": "✓ Finish",
    "scr.pause": "❚❚ Pause",
    "scr.goal": "2026 goal",
    "scr.goalLine": "6 books to go · 5 planned",
    "scr.library": "Library",
    "tick.1": "Read",
    "tick.2": "Plan",
    "tick.3": "Swap",
    "tick.4": "Share",
    "tick.5": "Repeat",
    "year.tag": "New · Year in books",
    "year.title": "Your year, as a 60-second video.",
    "year.text": "Books finished, pages read, your top genre, favourite author and fastest read, set to music. One tap and it is ready for Instagram, Telegram or YouTube.",
    "year.cta": "Make mine",
    "story.1k": "MY 2026",
    "story.1v": "books finished",
    "story.2k": "TOP GENRE",
    "story.2v": "Fiction",
    "story.3k": "MOST READ AUTHOR",
    "story.3v": "books by one author",
    "story.4k": "YOUR TYPE",
    "story.4v": "Sprinter",
    "feat.title": "Everything a reader needs.",
    "feat.sub": "Built for the way people really read: a few minutes at a time, across many books.",
    "t1.title": "A timer that keeps you in the book",
    "t1.text": "30 focused minutes, a ring that fills, a phone you can finally put down.",
    "t2.title": "Streaks you will not want to break",
    "t2.text": "Read a little every day and watch the row fill up.",
    "t3.title": "Plan the year",
    "t3.text": "Pick the year you will read each book. It lights up when you finish.",
    "t4.title": "Swap or sell",
    "t4.text": "Give a book a second life with readers near you.",
    "t4.pin": "📍 Exchange near you",
    "t5.title": "Read together",
    "t5.text": "Invite a friend and start the same timer.",
    "t6.title": "Every shelf, one app",
    "t6.text": "Want to read, reading, finished. Covers, ratings and notes in one place.",
    "t7.title": "Your data stays yours",
    "t7.text": "Export your whole library whenever you like.",
    "how.title": "Start in under a minute.",
    "how1.title": "Add a book",
    "how1.text": "Type a title. That is all it takes. Add the cover, pages and status when you want to.",
    "how2.title": "Read a little each day",
    "how2.text": "Use the timer, keep your streak, and tick off your yearly goal.",
    "how3.title": "Share your year",
    "how3.text": "In December, get your story as a picture or a video and show your friends.",
    "cta.title": "Make this the year you read more.",
    "cta.body": "Free to start on the web, iPhone and Android.",
    "cta.primary": "Start for free",
    "cta.google": "Get it on Google Play",
    "footer.tagline": "The app that organizes your personal library, tracks your reading and connects readers.",
    "footer.appHeading": "App",
    "footer.openApp": "Open the app",
    "footer.legalHeading": "Legal",
    "footer.privacy": "Privacy policy",
    "footer.terms": "Terms of use",
    "footer.contact": "Contact",
    "footer.location": "Tashkent, Uzbekistan"
  }
};


// ---------- Decoration ----------
// Pictures made of many small repeated shapes are built here rather than
// written out in index.html. Colours go through element.style (allowed by the
// CSP) and never through style="" attributes (not allowed).
var BOOK_COLORS = [
  ['#2B6E58', '#174A3B'], ['#D99A2B', '#7A3E10'], ['#33607F', '#8DB6D9'], ['#7A3E9B', '#9B6FD0'],
  ['#7E2A20', '#D96A5B'], ['#2B6B35', '#6FBF73'], ['#6F5F52', '#C9B8A8'], ['#1F5B73', '#5AA9C9']
];
function fill(id, count, make) {
  var host = document.getElementById(id);
  if (!host) return;
  for (var i = 0; i < count; i++) host.appendChild(make(i));
}
function cover(i, dim) {
  var el = document.createElement('div');
  el.className = 'cv' + (dim ? ' dim' : '');
  var c = BOOK_COLORS[i % BOOK_COLORS.length];
  el.style.background = 'linear-gradient(135deg,' + c[0] + ',' + c[1] + ')';
  return el;
}
fill('goalCovers', 16, function (i) { return cover(i, i >= 12); });
fill('libCovers', 12, function (i) { return cover(i + 2, false); });
fill('streakDots', 28, function (i) {
  var el = document.createElement('i');
  if (i < 24) el.className = 'on';
  return el;
});
var SHELF = [120, 150, 110, 170, 135, 160, 100];
fill('shelf', SHELF.length, function (i) {
  var el = document.createElement('i');
  el.style.height = SHELF[i] + 'px';
  el.style.background = BOOK_COLORS[i % BOOK_COLORS.length][0];
  return el;
});

// The gold strip of words that scrolls across the page. Twice the words, twice over, so the loop has no seam.
function renderTicker(dict) {
  var host = document.getElementById('ticker');
  if (!host) return;
  host.textContent = '';
  for (var round = 0; round < 4; round++) {
    for (var n = 1; n <= 5; n++) {
      var span = document.createElement('span');
      span.textContent = dict['tick.' + n] + ' ✦';
      host.appendChild(span);
    }
  }
}

function setActiveLangButtons(lang) {
  document.querySelectorAll('.lang-opt').forEach(function (opt) {
    var on = opt.getAttribute('data-lang') === lang;
    opt.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.querySelectorAll('.lang-current').forEach(function (el) {
    el.textContent = lang.toUpperCase();
  });
}

function applyLanguage(lang) {
  var dict = STRINGS[lang] || STRINGS.uz;
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(function (el) {
    var key = el.getAttribute('data-i18n');
    if (dict[key] != null) el.textContent = dict[key];
  });
  document.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
    el.getAttribute('data-i18n-attr').split(',').forEach(function (pair) {
      var parts = pair.split(':');
      var attr = parts[0].trim();
      var key = parts[1] && parts[1].trim();
      if (key && dict[key] != null) el.setAttribute(attr, dict[key]);
    });
  });
  setActiveLangButtons(lang);
  renderTicker(dict);
}

// Each language has its own address (/, /ru/, /en/), which is what search engines
// index; the menu moves between them. Uzbek stays the default whatever the browser
// speaks. Someone who chose Russian or English before is sent there from "/".
var PATHS = { uz: '/', ru: '/ru/', en: '/en/' };

function storedLang() {
  try {
    var stored = localStorage.getItem('kj-lang');
    return stored && PATHS[stored] ? stored : null;
  } catch (e) {
    return null;
  }
}

function chooseLang(lang) {
  try { localStorage.setItem('kj-lang', lang); } catch (e) {}
  if (lang !== document.documentElement.lang) location.assign(PATHS[lang] + location.search + location.hash);
}

if (location.pathname === '/' && storedLang() && storedLang() !== 'uz') {
  location.replace(PATHS[storedLang()] + location.search + location.hash);
}

// Custom language menu (the browser's own <select> list looks different on
// every platform). Click the trigger to open; click an option, press Esc or
// click elsewhere to close; arrow keys move between options.
function closeLangMenus(except) {
  document.querySelectorAll('.lang-menu').forEach(function (menu) {
    if (menu === except) return;
    menu.querySelector('.lang-list').hidden = true;
    menu.querySelector('.lang-trigger').setAttribute('aria-expanded', 'false');
  });
}
document.querySelectorAll('.lang-menu').forEach(function (menu) {
  var trigger = menu.querySelector('.lang-trigger');
  var list = menu.querySelector('.lang-list');
  var options = Array.prototype.slice.call(menu.querySelectorAll('.lang-opt'));
  function open() {
    closeLangMenus(menu);
    list.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    var current = options.filter(function (o) { return o.getAttribute('aria-selected') === 'true'; })[0] || options[0];
    current.focus();
  }
  function close(returnFocus) {
    list.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (returnFocus) trigger.focus();
  }
  trigger.addEventListener('click', function () {
    if (list.hidden) open(); else close(false);
  });
  trigger.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); }
  });
  options.forEach(function (opt, i) {
    opt.addEventListener('click', function () {
      chooseLang(opt.getAttribute('data-lang'));
      close(true);
    });
    opt.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); options[(i + 1) % options.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); options[(i - 1 + options.length) % options.length].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') { close(false); }
    });
  });
});
document.addEventListener('click', function (e) {
  if (!e.target.closest('.lang-menu')) closeLangMenus(null);
});

applyLanguage(STRINGS[document.documentElement.lang] ? document.documentElement.lang : 'uz');
