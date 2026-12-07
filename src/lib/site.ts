import { url } from './url';
/**
 * Store-wide settings & copy. Everything a manager might want to change
 * (phones, socials, thresholds, delivery terms) lives here.
 */
export const site = {
  name: 'Snack Top',
  tagline: 'Топові закуски для чудового відпочинку',
  slogan: 'До кожного келиху — ідеальний смак',
  url: 'https://snacktop.com.ua',
  phones: [
    { display: '075 931 80 68', href: 'tel:+380759318068' },
    { display: '068 369 07 27', href: 'tel:+380683690727' },
  ],
  shipWeekdays: 'Відправки з понеділка по суботу',
  // TODO: replace with the real profile links
  socials: [
    { name: 'Instagram', href: 'https://instagram.com/', icon: 'instagram' },
    { name: 'TikTok', href: 'https://www.tiktok.com/', icon: 'tiktok' },
    { name: 'Facebook', href: 'https://www.facebook.com/', icon: 'facebook' },
    { name: 'YouTube', href: 'https://www.youtube.com/', icon: 'youtube' },
  ],
  minOrder: 500,
  shipDays: '2–3 робочі дні',
  shipDaysAbroad: '1–3 робочі дні',
  /**
   * Where checkout / callback / review forms are POSTed (JSON).
   * Leave empty to run in demo mode (forms are validated, nothing is sent).
   */
  formEndpoint: import.meta.env.PUBLIC_FORM_ENDPOINT ?? '',
} as const;

export const wholesaleTiers = [
  { from: 10000, to: 30000, discount: 5 },
  { from: 30000, to: 60000, discount: 7 },
  { from: 60000, to: null, discount: 10 },
] as const;

export const paymentMethods = [
  { id: 'card', title: 'Онлайн-оплата карткою', note: 'Банківською карткою прямо на сайті', icon: 'card' },
  { id: 'iban', title: 'Оплата за реквізитами IBAN', note: 'Надішлемо реквізити після підтвердження', icon: 'bank' },
  { id: 'cod', title: 'Післяплата', note: 'Оплата при отриманні у Новій пошті', icon: 'cash' },
  { id: 'wholesale', title: 'Оптовий покупець', note: 'Для замовлень від 10 000 грн — менеджер узгодить знижку', icon: 'boxes' },
] as const;

export const deliveryMethods = [
  { id: 'np-branch', title: 'Нова пошта — відділення', note: 'По всій Україні', icon: 'truck' },
  { id: 'np-locker', title: 'Нова пошта — поштомат', note: 'Цілодобово, без черг', icon: 'locker' },
  { id: 'np-courier', title: 'Кур’єр Нової пошти', note: 'Адресна доставка до дверей', icon: 'home' },
  { id: 'abroad', title: 'Доставка за кордон', note: 'Перевізником на ваш вибір, після 100% передоплати', icon: 'globe' },
] as const;

export const infoNav = [
  { href: url('/pro-nas/'), label: 'Про нас' },
  { href: url('/oplata-i-dostavka/'), label: 'Оплата і доставка' },
  { href: url('/obmin-ta-povernennya/'), label: 'Обмін та повернення' },
  { href: url('/optovym-pokuptsiam/'), label: 'Оптовим покупцям' },
  { href: url('/store-reviews/'), label: 'Відгуки' },
  { href: url('/kontaktna-informatsiya/'), label: 'Контакти' },
];

export const faq = [
  {
    q: 'Яка мінімальна сума замовлення?',
    a: 'Мінімальна сума замовлення на сайті — 500 грн. Кошик підкаже, скільки залишилось додати.',
  },
  {
    q: 'Коли відправите моє замовлення?',
    a: 'Після оформлення та підтвердження замовлення відправляємо його протягом 2–3 робочих днів Новою поштою — у відділення, поштомат або кур’єром на адресу.',
  },
  {
    q: 'Як можна оплатити?',
    a: 'Онлайн банківською карткою на сайті, за реквізитами IBAN або післяплатою (накладений платіж) при отриманні.',
  },
  {
    q: 'Чи відправляєте за кордон?',
    a: 'Так. Міжнародні замовлення відправляємо після повної передоплати перевізником, якого обираєте ви. Відправки — з понеділка по суботу протягом 1–3 робочих днів.',
  },
  {
    q: 'Чи є знижки для оптових покупців?',
    a: 'Так: від 10 000 грн — знижка 5%, від 30 000 грн — 7%, від 60 000 грн — 10%. Оберіть оплату «Оптовий покупець» під час оформлення.',
  },
  {
    q: 'Чи можна повернути товар?',
    a: 'Харчові продукти належної якості поверненню не підлягають (Закон України «Про захист прав споживачів»). Якщо продукт неналежної якості — замінимо його або повністю повернемо кошти.',
  },
];
