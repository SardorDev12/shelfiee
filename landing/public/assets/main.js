document.getElementById('year').textContent = new Date().getFullYear();

var nav = document.getElementById('nav');
var menuBtn = document.getElementById('menuBtn');
menuBtn.addEventListener('click', function () {
  var open = nav.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
});
document.getElementById('mobilePanel').addEventListener('click', function (e) {
  if (e.target.tagName === 'A') nav.classList.remove('open');
});

// ---------- Theme ----------
// Light is the default regardless of OS preference — styles.css no longer
// auto-switches on prefers-color-scheme, only on an explicit data-theme
// attribute. theme-init.js (blocking, in <head>) already applied any
// stored explicit choice before first paint; with no stored choice, no
// attribute is set, which is exactly the light-mode default.
function currentTheme() {
  var attr = document.documentElement.getAttribute('data-theme');
  return attr === 'dark' ? 'dark' : 'light';
}
document.querySelectorAll('.theme-toggle').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('kj-theme', next); } catch (e) {}
  });
});

// ---------- Language ----------
// Plain object, no i18n library — this page has no build step (see
// landing/README.md), so a flat dictionary + textContent swap is simpler
// than pulling in a framework for three languages' worth of static copy.
var STRINGS = {
  uz: {
    "meta.title": "Shelfiee — kutubxonangiz choʻntagingizda",
    "meta.description": "Kitoblaringizni yigʻing, har kuni oʻqing, seriyangizni saqlang va yil natijalaringizni doʻstlar bilan ulashing. iOS, Android va veb uchun bepul.",
    "controls.langAriaLabel": "Til",
    "controls.themeAriaLabel": "Mavzuni almashtirish",
    "nav.menuAriaLabel": "Menyu",
    "nav.library": "Kutubxona",
    "nav.reading": "Mutolaa",
    "nav.friends": "Doʻstlar",
    "nav.exchange": "Almashuv",
    "nav.start": "Boshlash",
    "hero.eyebrow": "Kitobxonlar uchun",
    "hero.title": "Kutubxonangiz — choʻntagingizda.",
    "hero.subtitle": "Kitoblaringizni bir joyga yigʻing, har kuni oʻqing, seriyangizni saqlang va yil oxirida natijalaringizni doʻstlaringiz bilan ulashing.",
    "hero.ctaPrimary": "Bepul boshlash",
    "hero.ctaSecondary": "Nimalar bor",
    "hero.note": "Veb, iOS va Android uchun — oʻzbek, rus va ingliz tillarida.",
    "p1.reading": "Oʻqilmoqda 3",
    "p1.streak": "12 kun",
    "p1.book": "Oʻtkan kunlar",
    "p1.author": "Abdulla Qodiriy",
    "p1.pages": "184 / 412 sahifa · 45%",
    "p1.read": "Mutolaa",
    "p1.update": "Yangilash",
    "p1.goal": "Kunlik maqsad · 18 / 30 daqiqa",
    "p2.title": "Mutolaa",
    "p2.goal": "30 daqiqalik maqsad",
    "p2.friends": "Hozir doʻstlaringiz oʻqiyapti: 3",
    "p2.finish": "Tugatish",
    "p3.title": "Statistika",
    "p3.period": "Oy",
    "p3.books": "kitob",
    "p3.pages": "sahifa",
    "p3.streak": "Eng uzun seriya: 31 kun",
    "lib.eyebrow": "Shaxsiy kutubxona",
    "lib.title": "Barcha kitoblaringiz bir joyda",
    "lib.subtitle": "Qayerda turgani, qancha oʻqilgani va nimani xohlayotganingiz — bittasi ham esdan chiqmaydi.",
    "lib.c1.t": "Soniyalarda qoʻshing",
    "lib.c1.b": "Shtrix-kodni skanerlang yoki nom boʻyicha qidiring: muallif, muqova va sahifalar soni oʻzi toʻldiriladi.",
    "lib.c2.t": "Javonlar va turkumlar",
    "lib.c2.b": "Kitoblarni javonga joylang, turkum va holat boʻyicha saralang.",
    "lib.c3.t": "Istaklar roʻyxati",
    "lib.c3.b": "Hali sizda yoʻq kitoblarni yozib qoʻying — topganingizda darrov eslaysiz.",
    "lib.c4.t": "Eksport",
    "lib.c4.b": "Kutubxonangizni Excel, CSV yoki JSON fayl qilib oling. Maʼlumot sizniki.",
    "read.eyebrow": "Mutolaa",
    "read.title": "Har kuni oʻqing, seriyani saqlang",
    "read.subtitle": "Taymerni yoqing, 30 daqiqalik maqsadga yeting va kunlik seriyangizni oʻstiring. Hafta, oy va yil boʻyicha statistikangizni koʻring.",
    "read.c1.t": "Taymer",
    "read.c1.b": "Maqsaddan oshsangiz ham davom etadi.",
    "read.c2.t": "Statistika",
    "read.c2.b": "Hafta, oy, yil va butun vaqt.",
    "yc.title": "Mening 2026-yilim",
    "yc.books": "KITOB",
    "yc.pages": "SAHIFA",
    "yc.streak": "KUN SERIYA",
    "yc.type": "SPRINTER",
    "fr.eyebrow": "Doʻstlar",
    "fr.title": "Birga oʻqish yaxshiroq",
    "fr.subtitle": "Kitobxonlarni toping, birga taymer boshlang va yil hikoyangizni bir bosishda ulashing.",
    "fr.c1.t": "Kitobxonlar reytingi",
    "fr.c1.b": "Hafta, oy yoki butun vaqt boʻyicha eng koʻp oʻqiganlar.",
    "fr.c2.t": "Birga oʻqish",
    "fr.c2.b": "Doʻstingizni taklif qiling: ikkalangiz bir vaqtda, har biringiz oʻz kitobingizni oʻqiysiz.",
    "fr.c3.t": "Yil hikoyasi",
    "fr.c3.b": "Yil davomidagi natijalaringiz — ulashishga tayyor rasm va havola bilan.",
    "ex.eyebrow": "Almashuv",
    "ex.title": "Keraksiz kitobga — yangi uy",
    "ex.subtitle": "Endi ochilmaydigan kitoblarni boshqa kitobxonlarga bering yoki soting, kerakli kitobni esa shu yerdan toping.",
    "ex.c1.t": "Tekinga bering",
    "ex.c1.b": "Kitobni roʻyxatga qoʻying, kimdir olib ketadi.",
    "ex.c2.t": "Soting yoki almashtiring",
    "ex.c2.b": "Narx va shartlarni oʻzingiz belgilang.",
    "ex.c3.t": "Yaqinda toping",
    "ex.c3.b": "Viloyat va tuman boʻyicha eʼlonlarni koʻring.",
    "how.eyebrow": "Qanday ishlaydi",
    "how.title": "Uch qadamda boshlang",
    "how.s1.t": "Roʻyxatdan oʻting",
    "how.s1.b": "Telegram, Google yoki email orqali.",
    "how.s2.t": "Kitoblarni qoʻshing",
    "how.s2.b": "Skanerlang yoki nom boʻyicha qidiring.",
    "how.s3.t": "Oʻqing",
    "how.s3.b": "Taymerni yoqing, yil oxirida natijangizni ulashing.",
    "cta.title": "Mutolaangizni bugundan boshlang",
    "cta.body": "Bepul. Telefonda ham, kompyuterda ham.",
    "cta.button": "Ilovani ochish",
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
    "meta.title": "Shelfiee — ваша библиотека в кармане",
    "meta.description": "Собирайте книги, читайте каждый день, храните серию и делитесь итогами года с друзьями. Бесплатно для iOS, Android и веба.",
    "controls.langAriaLabel": "Язык",
    "controls.themeAriaLabel": "Сменить тему",
    "nav.menuAriaLabel": "Меню",
    "nav.library": "Библиотека",
    "nav.reading": "Чтение",
    "nav.friends": "Друзья",
    "nav.exchange": "Обмен",
    "nav.start": "Начать",
    "hero.eyebrow": "Для читателей",
    "hero.title": "Ваша библиотека — в кармане.",
    "hero.subtitle": "Собирайте книги в одном месте, читайте каждый день, храните серию и в конце года делитесь итогами с друзьями.",
    "hero.ctaPrimary": "Начать бесплатно",
    "hero.ctaSecondary": "Что внутри",
    "hero.note": "Для веба, iOS и Android — на узбекском, русском и английском.",
    "p1.reading": "Читаю 3",
    "p1.streak": "12 дней",
    "p1.book": "Минувшие дни",
    "p1.author": "Абдулла Кадыри",
    "p1.pages": "184 / 412 стр. · 45%",
    "p1.read": "Читать",
    "p1.update": "Обновить",
    "p1.goal": "Цель дня · 18 / 30 мин",
    "p2.title": "Чтение",
    "p2.goal": "Цель — 30 минут",
    "p2.friends": "Сейчас читают друзья: 3",
    "p2.finish": "Закончить",
    "p3.title": "Статистика",
    "p3.period": "Месяц",
    "p3.books": "книг",
    "p3.pages": "страниц",
    "p3.streak": "Лучшая серия: 31 день",
    "lib.eyebrow": "Личная библиотека",
    "lib.title": "Все ваши книги в одном месте",
    "lib.subtitle": "Где стоит книга, сколько прочитано и что вы хотите — ничего не потеряется.",
    "lib.c1.t": "Добавляйте за секунды",
    "lib.c1.b": "Отсканируйте штрихкод или найдите по названию: автор, обложка и число страниц заполнятся сами.",
    "lib.c2.t": "Полки и категории",
    "lib.c2.b": "Расставляйте книги по полкам, сортируйте по категориям и статусу.",
    "lib.c3.t": "Список желаний",
    "lib.c3.b": "Записывайте книги, которых у вас ещё нет, — найдёте и сразу вспомните.",
    "lib.c4.t": "Экспорт",
    "lib.c4.b": "Выгрузите библиотеку в Excel, CSV или JSON. Данные — ваши.",
    "read.eyebrow": "Чтение",
    "read.title": "Читайте каждый день, храните серию",
    "read.subtitle": "Включите таймер, дойдите до цели в 30 минут и растите серию. Смотрите статистику за неделю, месяц и год.",
    "read.c1.t": "Таймер",
    "read.c1.b": "Продолжается, даже если цель выполнена.",
    "read.c2.t": "Статистика",
    "read.c2.b": "Неделя, месяц, год и всё время.",
    "yc.title": "Мой 2026 год",
    "yc.books": "КНИГ",
    "yc.pages": "СТРАНИЦ",
    "yc.streak": "ДНЕЙ СЕРИИ",
    "yc.type": "СПРИНТЕР",
    "fr.eyebrow": "Друзья",
    "fr.title": "Вместе читать лучше",
    "fr.subtitle": "Находите читателей, запускайте общий таймер и делитесь историей года в одно касание.",
    "fr.c1.t": "Рейтинг читателей",
    "fr.c1.b": "Кто читает больше всех — за неделю, месяц или всё время.",
    "fr.c2.t": "Читать вместе",
    "fr.c2.b": "Пригласите друга: вы читаете одновременно, каждый свою книгу.",
    "fr.c3.t": "История года",
    "fr.c3.b": "Итоги года — готовая картинка и ссылка, чтобы поделиться.",
    "ex.eyebrow": "Обмен",
    "ex.title": "Ненужной книге — новый дом",
    "ex.subtitle": "Отдайте или продайте книги, которые вы больше не открываете, а нужную найдите здесь.",
    "ex.c1.t": "Отдайте даром",
    "ex.c1.b": "Добавьте книгу в список — кто-нибудь заберёт.",
    "ex.c2.t": "Продайте или обменяйте",
    "ex.c2.b": "Цену и условия задаёте вы.",
    "ex.c3.t": "Найдите рядом",
    "ex.c3.b": "Смотрите объявления по области и району.",
    "how.eyebrow": "Как это работает",
    "how.title": "Три шага до старта",
    "how.s1.t": "Зарегистрируйтесь",
    "how.s1.b": "Через Telegram, Google или почту.",
    "how.s2.t": "Добавьте книги",
    "how.s2.b": "Сканируйте или ищите по названию.",
    "how.s3.t": "Читайте",
    "how.s3.b": "Включайте таймер и делитесь итогом в конце года.",
    "cta.title": "Начните читать уже сегодня",
    "cta.body": "Бесплатно. И на телефоне, и на компьютере.",
    "cta.button": "Открыть Shelfiee",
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
    "meta.title": "Shelfiee — your library in your pocket",
    "meta.description": "Gather your books, read every day, keep your streak and share your year with friends. Free for iOS, Android and web.",
    "controls.langAriaLabel": "Language",
    "controls.themeAriaLabel": "Toggle theme",
    "nav.menuAriaLabel": "Menu",
    "nav.library": "Library",
    "nav.reading": "Reading",
    "nav.friends": "Friends",
    "nav.exchange": "Exchange",
    "nav.start": "Get started",
    "hero.eyebrow": "For book lovers",
    "hero.title": "Your library in your pocket.",
    "hero.subtitle": "Gather your books in one place, read every day, keep your streak and share your year with friends when it ends.",
    "hero.ctaPrimary": "Start for free",
    "hero.ctaSecondary": "See what's inside",
    "hero.note": "On web, iOS and Android — in Uzbek, Russian and English.",
    "p1.reading": "Reading 3",
    "p1.streak": "12 days",
    "p1.book": "Bygone Days",
    "p1.author": "Abdulla Qodiriy",
    "p1.pages": "184 / 412 pages · 45%",
    "p1.read": "Read",
    "p1.update": "Update",
    "p1.goal": "Daily goal · 18 / 30 min",
    "p2.title": "Reading",
    "p2.goal": "30-minute goal",
    "p2.friends": "Friends reading now: 3",
    "p2.finish": "Finish",
    "p3.title": "Stats",
    "p3.period": "Month",
    "p3.books": "books",
    "p3.pages": "pages",
    "p3.streak": "Longest streak: 31 days",
    "lib.eyebrow": "Personal library",
    "lib.title": "All your books in one place",
    "lib.subtitle": "Where each book sits, how far you've read and what you want next — nothing slips through the cracks.",
    "lib.c1.t": "Add in seconds",
    "lib.c1.b": "Scan the barcode or search by title: author, cover and page count fill in on their own.",
    "lib.c2.t": "Shelves and categories",
    "lib.c2.b": "Put books on shelves, sort by category and status.",
    "lib.c3.t": "Wishlist",
    "lib.c3.b": "Note the books you don't own yet — you'll remember the moment you spot one.",
    "lib.c4.t": "Export",
    "lib.c4.b": "Take your library as an Excel, CSV or JSON file. The data is yours.",
    "read.eyebrow": "Reading",
    "read.title": "Read every day, keep the streak",
    "read.subtitle": "Start the timer, reach the 30-minute goal and grow your daily streak. See your stats by week, month and year.",
    "read.c1.t": "Timer",
    "read.c1.b": "Keeps going even after you hit the goal.",
    "read.c2.t": "Stats",
    "read.c2.b": "Week, month, year and all time.",
    "yc.title": "My 2026",
    "yc.books": "BOOKS",
    "yc.pages": "PAGES",
    "yc.streak": "DAY STREAK",
    "yc.type": "SPRINTER",
    "fr.eyebrow": "Friends",
    "fr.title": "Reading is better together",
    "fr.subtitle": "Find readers, start a timer together and share your year story with one tap.",
    "fr.c1.t": "Readers ranking",
    "fr.c1.b": "Who reads the most this week, this month or all time.",
    "fr.c2.t": "Read together",
    "fr.c2.b": "Invite a friend: you both read at the same time, each your own book.",
    "fr.c3.t": "Year story",
    "fr.c3.b": "Your year's results — a ready-made picture and link to share.",
    "ex.eyebrow": "Exchange",
    "ex.title": "A new home for books you don't need",
    "ex.subtitle": "Give away or sell books you no longer open, and find the ones you're looking for right here.",
    "ex.c1.t": "Give it away",
    "ex.c1.b": "List a book and someone will take it.",
    "ex.c2.t": "Sell or swap",
    "ex.c2.b": "You set the price and the terms.",
    "ex.c3.t": "Find it nearby",
    "ex.c3.b": "Browse listings by region and district.",
    "how.eyebrow": "How it works",
    "how.title": "Start in three steps",
    "how.s1.t": "Sign up",
    "how.s1.b": "With Telegram, Google or email.",
    "how.s2.t": "Add your books",
    "how.s2.b": "Scan or search by title.",
    "how.s3.t": "Read",
    "how.s3.b": "Turn on the timer and share your results at year end.",
    "cta.title": "Start reading today",
    "cta.body": "Free. On your phone and on your computer.",
    "cta.button": "Open Shelfiee",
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
  try { localStorage.setItem('kj-lang', lang); } catch (e) {}
}

// Uzbek is the default regardless of browser language — no navigator.language
// sniffing. A visitor's explicit choice via the UZ/RU/EN buttons is what
// changes it from then on.
function detectInitialLang() {
  try {
    var stored = localStorage.getItem('kj-lang');
    if (stored && STRINGS[stored]) return stored;
  } catch (e) {}
  return 'uz';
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
      applyLanguage(opt.getAttribute('data-lang'));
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

applyLanguage(detectInitialLang());
