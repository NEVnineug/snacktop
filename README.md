# Snack Top — новий сайт інтернет-магазину закусок до пива

### 👉 [Переглянути сайт: nevnineug.github.io/snacktop](https://nevnineug.github.io/snacktop/)

[![Deploy to GitHub Pages](https://github.com/NEVnineug/snacktop/actions/workflows/pages.yml/badge.svg)](https://github.com/NEVnineug/snacktop/actions/workflows/pages.yml)

Редизайн [snacktop.com.ua](https://snacktop.com.ua/): той самий асортимент і контент
(287 товарів, 14 категорій, відгуки, умови доставки, оплати, опту, повернення),
нова структура, UI та UX.

Статичний сайт на [Astro](https://astro.build): швидкий, SEO-дружній, без серверної частини.
Кошик, обране, пошук і фільтри працюють у браузері.

## Що всередині

| Сторінка | Що покращено |
| --- | --- |
| **Головна** | Hero з головною пропозицією та боксом, плитки категорій із реальними фото, хіти/новинки, блок «Бокси для компанії» зі складом, 4 кроки замовлення, оптові знижки, відгуки, FAQ |
| **Категорія / каталог** | Липка панель фільтрів: наявність, хіти, новинки, ціна, вага. Сортування за ціною, ціною за кг, новизною. Підкатегорії чипами. Стан фільтрів зберігається в URL. «Показати ще» замість пагінації. На мобільному — нижній шторка-фільтр |
| **Товар** | Галерея з лайтбоксом, ціна за кг, кількість, «Купити в 1 клік», склад боксу таблицею, характеристики, розподіл оцінок і форма відгуку, доставка, «Схожі» та «Часто беруть разом». На мобільному — липка кнопка «У кошик» |
| **Кошик** | Висувна панель із прогресом до мінімальної суми (500 грн), підказкою про оптову знижку та допродажем хітів |
| **Оформлення** | Одна сторінка, 4 блоки: контакти, доставка (відділення, поштомат, кур'єр, за кордон), оплата, коментар. Маска телефону, валідація, автоматичний розрахунок оптової знижки |
| **Пошук** | Миттєві підказки в шапці (клавіша `/`), підсвічування збігів, перехід до каталогу з усіма результатами |
| **Інформаційні сторінки** | Про нас, Оплата і доставка, Обмін та повернення, Оптовим покупцям (з калькулятором знижки), Контакти (форма зворотного дзвінка), Відгуки, Угода користувача, 404 |

Також:
- **SEO**: збережено старі адреси (`/m-yaso/`, `/dehustatsiinyi-boks-1.3-kh/`, `/chypsy/907/` тощо), тож посилання та позиції в пошуку не зламаються. Є JSON-LD (Product, Offer, AggregateRating, Review, BreadcrumbList, FAQPage, OnlineStore), canonical, Open Graph, sitemap, robots.
- **Доступність**: семантичні landmarks, `<dialog>` для модалок, видимий фокус, `prefers-reduced-motion`, контраст рівня WCAG AA (перевірено axe).
- **Швидкість**: зображення WebP у двох розмірах із `srcset`, ліниве завантаження, шрифти з кирилицею локально, мінімум JS.

## Запуск

Потрібен Node.js 22+.

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # статичний сайт у dist/
npm run preview   # перегляд зібраної версії
npm run check     # перевірка типів
```

## GitHub Pages

Сайт автоматично публікується на GitHub Pages: **https://nevnineug.github.io/snacktop/**.
Це робить `.github/workflows/pages.yml` після кожного push у `main` або `claude/awesome-turing-9np56t`
(або вручну: Actions → Deploy to GitHub Pages → Run workflow).

Одноразове налаштування: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Як це працює:
- сайт живе в підпапці `/snacktop/`, тому збірка отримує `BASE_PATH=/snacktop` і `SITE_URL`.
  Усі внутрішні посилання проходять через `url()` із `src/lib/url.ts`;
- копія на Pages закрита від індексації (`noindex`), щоб не конкурувати в Google з основним доменом.
  Канонічні адреси вказують на snacktop.com.ua. Щоб дозволити індексацію, додайте змінну репозиторію
  `PUBLIC_NOINDEX=0` (Settings → Secrets and variables → Actions → Variables);
- адресу обробника форм для Pages задає змінна репозиторію `PUBLIC_FORM_ENDPOINT`.

Локально зібрати точно як для Pages:

```bash
SITE_URL=https://nevnineug.github.io BASE_PATH=/snacktop npm run build
SITE_URL=https://nevnineug.github.io BASE_PATH=/snacktop npm run preview   # http://localhost:4321/snacktop/
```

## Приймання замовлень і заявок

Сайт статичний, тож форми (замовлення, «Купити в 1 клік», зворотний дзвінок, відгук)
надсилають JSON методом `POST` на адресу зі змінної середовища:

```bash
PUBLIC_FORM_ENDPOINT=https://example.com/api/snacktop-orders npm run build
```

Поки змінна порожня, сайт працює в **демо-режимі**: форми проходять валідацію і показують
успіх, а дані виводяться в консоль браузера. На сторінці оформлення є помітна примітка про це.

Приклад тіла запиту для замовлення:

```json
{
  "type": "order",
  "number": "ST-952317",
  "customer": { "firstName": "…", "lastName": "…", "phone": "+380671234567", "email": "" },
  "delivery": { "method": "np-branch", "city": "Київ", "branch": "12" },
  "payment": "card",
  "comment": "",
  "callMe": true,
  "items": [{ "id": "841", "title": "Дегустаційний Бокс 1,3 кг", "price": 1350, "qty": 2, "sum": 2700 }],
  "subtotal": 2700, "discountPercent": 0, "discount": 0, "total": 2700,
  "page": "https://…/checkout/", "at": "2026-12-07T10:00:00.000Z"
}
```

Обробником може бути будь-що, що приймає POST: Telegram-бот, Google Apps Script, Make/Zapier,
CRM (KeyCRM, SalesDrive) або API Horoshop, на якому зараз працює магазин.

## Дані

Каталог береться з поточного сайту і зберігається в репозиторії:

```
scripts/scrape/*.js     → data/raw/*.json      (Playwright, публічні сторінки)
scripts/normalize.py    → src/data/*.json      (очищення, структура описів, вага, ціна за кг)
                        → public/images/products/*.webp  (з --images)
```

Оновити дані:

```bash
node scripts/scrape/crawl.js data/raw      # категорії, сторінки
node scripts/scrape/products.js data/raw   # картки товарів
node scripts/scrape/reviews.js data/raw    # відгуки
npm run data                               # нормалізація
npm run data:images                        # + завантаження і стиснення фото (потрібен Pillow)
```

Тексти сторінок, телефони, умови доставки, оплати й опту зібрано в `src/lib/site.ts`.

## Що варто доповнити перед запуском

- [ ] Вказати `PUBLIC_FORM_ENDPOINT` або підключити до CRM.
- [ ] Посилання на соцмережі в `src/lib/site.ts` (зараз заглушки, позначені `TODO`).
- [ ] Фото для 13 товарів, у яких його немає на поточному сайті (зараз показується фірмова заглушка).
- [ ] Онлайн-оплату карткою (LiqPay / WayForPay / Monobank) на кроці після створення замовлення.
- [ ] Якщо потрібен облік залишків у реальному часі, оновлювати `src/data` за розкладом і перезбирати сайт.

## Структура

```
src/
  components/   Header, Footer, Overlays (кошик, меню, модалки), ProductCard, CatalogView, ProductView…
  layouts/      Base (head, SEO, JSON-LD), Info (інформаційні сторінки)
  pages/        index, [...slug] (категорії і товари), catalog, checkout, favorites, info-сторінки, 404
  scripts/      store.ts (кошик/обране), app.ts (інтерактив), catalog.ts (фільтри)
  styles/       global.css (дизайн-токени та компоненти)
  data/         нормалізований каталог
  lib/          catalog.ts (доступ до даних), site.ts (налаштування магазину)
```
