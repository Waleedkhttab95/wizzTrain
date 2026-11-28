import Image from 'next/image';
import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { AuthLink, NavActions } from './LandingActions';
import styles from './landing.module.css';

/* ── Icons ──────────────────────────────────────────────────────────────────
   Lucide, stroke 2 with round caps and joins, as the handoff specifies. The
   shapes are inlined from the reference rather than pulled in as a package:
   eighteen icons do not justify a dependency, and `lucide-react` would ship
   its own component layer for what is a single <svg> wrapper here.

   Lucide is ISC-licensed. © Lucide Contributors; the icons are derived from
   Feather (© 2013-2022 Cole Bemis). https://lucide.dev/license
   ────────────────────────────────────────────────────────────────────────── */

const ic = {
  dumbbell: (
    <>
      <path d="M14.4 14.4 9.6 9.6" />
      <path d="M18.657 21.485a2 2 0 1 1-2.829-2.828l-1.767 1.768a2 2 0 1 1-2.829-2.829l6.364-6.364a2 2 0 1 1 2.829 2.829l-1.768 1.767a2 2 0 1 1 2.828 2.829z" />
      <path d="m21.5 21.5-1.4-1.4" />
      <path d="M3.9 3.9 2.5 2.5" />
      <path d="M6.404 12.768a2 2 0 1 1-2.829-2.829l1.768-1.767a2 2 0 1 1-2.828-2.829l2.828-2.828a2 2 0 1 1 2.829 2.828l1.767-1.768a2 2 0 1 1 2.829 2.829z" />
    </>
  ),
  weight: (
    <>
      <circle cx="12" cy="5" r="3" />
      <path d="M6.5 8a2 2 0 0 0-1.905 1.46L2.1 18.5A2 2 0 0 0 4 21h16a2 2 0 0 0 1.925-2.54L19.4 9.5A2 2 0 0 0 17.48 8Z" />
    </>
  ),
  flame: <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />,
  heartPulse: (
    <>
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      <path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  /* Forward is leftward in RTL, so the arrow points that way. */
  arrowLeft: (
    <>
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </>
  ),
  trendingUp: (
    <>
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </>
  ),
  fileText: (
    <>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 9H8" />
      <path d="M16 13H8" />
      <path d="M16 17H8" />
    </>
  ),
  messageCircle: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
  messagesSquare: (
    <>
      <path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z" />
      <path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1" />
    </>
  ),
  video: (
    <>
      <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
      <rect x="2" y="6" width="14" height="12" rx="2" />
    </>
  ),
  timer: (
    <>
      <line x1="10" x2="14" y1="2" y2="2" />
      <line x1="12" x2="15" y1="14" y2="11" />
      <circle cx="12" cy="14" r="8" />
    </>
  ),
  chartColumn: (
    <>
      <path d="M3 3v18h18" />
      <path d="M18 17V9" />
      <path d="M13 17V5" />
      <path d="M8 17v-3" />
    </>
  ),
  gift: (
    <>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13" />
      <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
    </>
  ),
  clipboardList: (
    <>
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M12 11h4" />
      <path d="M12 16h4" />
      <path d="M8 11h.01" />
      <path d="M8 16h.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </>
  ),
  plus: (
    <>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </>
  ),
  quote: (
    <>
      <path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z" />
      <path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z" />
    </>
  ),
} as const;

type IconName = keyof typeof ic;

/* SVG presentation attributes do not resolve `var()`, so stroke colours are
   the brand literals. */
const LIME = '#C6FF00';
const NAVY = '#0B1033';
const INK = '#00004F';
const FAINT = '#7A7E9A';
const WHITE = '#FFFFFF';

function Ic({
  name,
  size = 20,
  stroke = 'currentColor',
  width = 2,
  className,
}: {
  name: IconName;
  size?: number;
  stroke?: string;
  width?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ic[name]}
    </svg>
  );
}

/* A figure that must keep its written order inside RTL text. Digits and Latin
   only — an Arabic word in here lands on the wrong side of the number. */
function N({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={`${styles.ltr} ${className ?? ''}`}>{children}</span>;
}

/* ── Page data ──────────────────────────────────────────────────────────── */

const navLinks = [
  { href: '#programs', label: 'البرامج' },
  { href: '#how', label: 'كيف تبدأ' },
  { href: '#app', label: 'تطبيق المتدرب' },
  { href: '#progress', label: 'المتابعة' },
  { href: '#plans', label: 'الباقات' },
  { href: '#faq', label: 'الأسئلة' },
];

const marqueeItems = [
  'برامج جاهزة',
  'خطط غذائية مربوطة بالأهداف',
  'تسجيل يومي في دقيقة',
  'ملخص أسبوعي محسوب',
  'فيديو شرح لكل حركة',
  'عربي بالكامل',
];

/** The four programs, flat so each one can carry its own chip and icon. */
const programs = [
  {
    category: 'قوة وتضخيم',
    icon: 'dumbbell',
    name: 'تضخيم كامل',
    days: 4,
    moves: 22,
    desc: 'تقسيمة دفع وسحب وأرجل على أربعة أيام، مع تدرّج أسبوعي في الأوزان.',
  },
  {
    category: 'قوة وتضخيم',
    icon: 'weight',
    name: 'قوة أساسية',
    days: 3,
    moves: 12,
    desc: 'ثلاث حركات مركّبة في كل يوم، تكرارات منخفضة وراحات طويلة.',
  },
  {
    category: 'تنشيف ولياقة',
    icon: 'flame',
    name: 'تنشيف متدرّج',
    days: 5,
    moves: 26,
    desc: 'خمسة أيام مع كارديو خفيف وخطة غذائية مربوطة بهدف السعرات.',
  },
  {
    category: 'تنشيف ولياقة',
    icon: 'heartPulse',
    name: 'لياقة للمبتدئين',
    days: 3,
    moves: 15,
    desc: 'بداية هادئة بثلاثة أيام، وتركيز على الأداء الصحيح قبل الوزن.',
  },
] as const;

/* Three white cards and a navy fourth, as the reference has it. */
const steps = [
  { n: '01', title: 'أنشئ حساب المتدرب', text: 'أضفه من لوحتك ببياناته الأساسية.' },
  { n: '02', title: 'طبّق جدولًا جاهزًا', text: 'اختر قالبًا من برامجك، ثم عدّل نسخته وحدها.' },
  { n: '03', title: 'حدّد أهدافه الغذائية', text: 'سعرات وماكروز وماء وخطوات، يومية وأسبوعية.' },
  {
    n: '04',
    title: 'هو يبدأ التسجيل',
    text: 'ينزّل التطبيق ويسجّل من أول يوم، وأنت تستلم الأرقام.',
  },
];

const beforeItems = [
  { icon: 'fileText', text: 'البرنامج في ملف' },
  { icon: 'messageCircle', text: 'التغذية في رسالة' },
  { icon: 'messagesSquare', text: 'المتابعة في محادثة لا تنتهي' },
] as const;

const afterItems = [
  'البرنامج والتغذية والمتابعة في مكان واحد',
  'المتدرب يسجّل يومه في دقيقة',
  'يصلك أسبوعه أرقامًا محسوبة',
];

const appFeatures = [
  {
    icon: 'video',
    title: 'فيديو لكل حركة',
    text: 'شرح الأداء الصحيح داخل التمرين نفسه.',
  },
  {
    icon: 'timer',
    title: 'تسجيل في دقيقة',
    text: 'تمارين ووجبات وماء وخطوات.',
  },
  {
    icon: 'chartColumn',
    title: 'يرى تقدّمه',
    text: 'وزنه والتزامه مقابل أهدافه.',
  },
  { icon: 'gift', title: 'مجاني دائمًا', text: 'الاشتراك على المدرب وحده.' },
] as const;

/* The phone mock's list. Illustrative, as the handoff notes. */
const todayMock = [
  { name: 'بنش برس', reps: '4×8', state: 'done' },
  { name: 'ضغط أكتاف', reps: '3×10', state: 'done' },
  { name: 'تفتيح صدر', reps: '3×12', state: 'now' },
  { name: 'تراي سبس', reps: '3×12', state: 'next' },
] as const;

/** A bar that reaches its goal earns the "تحقّق" badge; all of them are lime. */
const macros = [
  { label: 'بروتين', now: 165, goal: 180, unit: 'g' },
  { label: 'كارب', now: 272, goal: 280, unit: 'g' },
  { label: 'دهون', now: 75, goal: 75, unit: 'g' },
  { label: 'ماء', now: 2.8, goal: 3.5, unit: 'L' },
  { label: 'خطوات', now: 8200, goal: 9000, unit: '' },
];

const changes = [
  {
    icon: 'clipboardList',
    title: 'البرامج',
    text: 'بدل أن تبني الجدول نفسه من الصفر لكل متدرب، تحفظه قالبًا وتطبّقه بضغطة، ثم تعدّل نسخته وحدها.',
  },
  {
    icon: 'timer',
    title: 'التسجيل اليومي',
    text: 'المتدرب يفتح تطبيقه فيجد تمارين يومه ووجباته، وينهي التسجيل في أقل من دقيقة.',
  },
  {
    icon: 'chartColumn',
    title: 'الملخص الأسبوعي',
    text: 'تفتح الملخص فتعرف من التزم ومن يحتاج مكالمة، دون أن تجمع الأرقام من المحادثات.',
  },
] as const;

const plans: {
  name: string;
  note: string;
  price: number;
  picked?: boolean;
  features: ReactNode[];
  cta: string;
  ctaTone: 'ghost' | 'lime' | 'navy';
}[] = [
  {
    name: 'Starter',
    note: 'للبداية مع أول متدربين',
    price: 0,
    features: [
      <>
        حتى <N>3</N> متدربين
      </>,
      'برامج وخطط غذائية',
      'تسجيل يومي وملخص أسبوعي',
      'روابط فيديو للتمارين',
    ],
    cta: 'ابدأ مجانًا',
    ctaTone: 'ghost',
  },
  {
    name: 'Pro',
    note: 'لمدرب بقائمة متدربين كاملة',
    price: 149,
    picked: true,
    features: [
      <>
        حتى <N>30</N> متدربًا
      </>,
      'جداول جاهزة بلا حدود',
      <>
        رفع فيديوهات حتى <N>50</N> ميجابايت
      </>,
      'نسخ احتياطي يومي',
    ],
    cta: 'جرّب 14 يومًا مجانًا',
    ctaTone: 'lime',
  },
  {
    name: 'Studio',
    note: 'لصالات وفرق التدريب',
    price: 399,
    features: [
      'متدربون بلا حدود',
      'أكثر من مدرب على نفس الحساب',
      'تصدير بيانات المتدربين',
      'دعم عبر واتساب',
    ],
    cta: 'تواصل معنا',
    ctaTone: 'navy',
  },
];

const faqs = [
  {
    q: 'هل تطبيق المتدرب مجاني؟',
    a: 'نعم، تطبيق المتدرب مجاني دائمًا. الاشتراك على المدرب وحده.',
    open: true,
  },
  {
    q: 'هل أستطيع تعديل جدول متدرب دون أن يتغيّر القالب؟',
    a: 'نعم. النسخة التي تصل المتدرب ملكه، تعدّلها دون أن تمسّ الجدول الأصلي.',
  },
  {
    q: 'ماذا يظهر إن لم أضع خطة غذائية؟',
    a: 'تبقى خانة الماكروز فارغة، لا صفرًا. والهدف الأسبوعي يُحسب دائمًا: الهدف اليومي × 7.',
  },
  {
    q: 'هل أستطيع رفع فيديوهات التمارين؟',
    a: 'في Starter تضيف روابط فيديو للتمارين، وفي Pro ترفع فيديوهات حتى 50 ميجابايت.',
  },
  { q: 'هل أستطيع تغيير الباقة لاحقًا؟', a: 'نعم، تغيّر الباقة متى شئت.' },
];

/* The hero card's own two bars. */
const heroBars = [
  { label: 'بروتين', value: '165 / 180 g', pct: 92 },
  { label: 'التزام التمارين', value: '3 / 4', pct: 75 },
];

/** Six of the seven days logged, the fourth missed. */
const weekDays = [true, true, true, false, true, true, true];

/* ── Weight chart geometry ──────────────────────────────────────────────── */
const weights = [85.9, 85.4, 84.9, 84.3, 83.8, 83.3, 82.9, 82.6];
const firstWeek = 30;
const plot = { left: 60, right: 580, top: 20, bottom: 190, min: 82, max: 86 };
const xAt = (i: number) => plot.left + (i * (plot.right - plot.left)) / (weights.length - 1);
const yAt = (w: number) =>
  plot.top + ((plot.max - w) / (plot.max - plot.min)) * (plot.bottom - plot.top);
const points = weights.map(
  (w, i) => [Number(xAt(i).toFixed(1)), Number(yAt(w).toFixed(1))] as const,
);

/* Straight segments, as the reference draws them. */
const linePath = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');
const areaPath = `${linePath} L${plot.right} ${plot.bottom} L${plot.left} ${plot.bottom} Z`;
const [firstX, firstY] = points[0];
const [lastX, lastY] = points[points.length - 1];
const gridRows = [86, 85, 84, 83, 82];

/* ── Page ───────────────────────────────────────────────────────────────── */

export function Landing() {
  return (
    <div className={styles.page}>
      {/* ═══ 1 · Header ═══ */}
      <header className={`${styles.header} ${styles.dark}`}>
        <div className={styles.headerInner}>
          <div className={styles.headerStart}>
            <Link className={styles.logo} href="/" aria-label="ترين مي — الرئيسية">
              <Image
                className={styles.logoImg}
                src="/brand/logo-dark.png"
                alt="ترين مي"
                width={640}
                height={152}
                priority
              />
            </Link>
            <nav className={styles.nav} aria-label="القائمة الرئيسية">
              {navLinks.map((link) => (
                <a key={link.href} href={link.href}>
                  {link.label}
                </a>
              ))}
            </nav>
          </div>
          <div className={styles.headerEnd}>
            <NavActions />
          </div>
        </div>
      </header>

      {/* ═══ 2 · Hero ═══ */}
      <section id="top" className={styles.hero}>
        <div aria-hidden="true" className={styles.heroDots} />
        <div
          aria-hidden="true"
          className={`${styles.heroRing} ${styles.spin} ${styles.hideSm}`}
        />
        <div aria-hidden="true" className={styles.heroCircle} />
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <span className={`${styles.badge} ${styles.in} ${styles.d1}`}>
              <span className={`${styles.badgeDot} ${styles.pulseInk}`} />
              منصة عربية للمدرب الشخصي
            </span>
            <h1 className={`${styles.heroTitle} ${styles.in} ${styles.d2}`}>
              جدول تكتبه مرة،
              <br />
              ومتدرب يسجّل <span className={styles.mark}>كل يوم</span>
            </h1>
            <p className={`${styles.heroSub} ${styles.in} ${styles.d3}`}>
              طبّق جداولك الجاهزة على كل متدرب، واربط خطته الغذائية بأهدافه، واستلم أسبوعه
              أرقامًا محسوبة بدل رسائل.
            </p>
            <div className={`${styles.heroActions} ${styles.in} ${styles.d4}`}>
              <AuthLink
                className={`${styles.btn} ${styles.btnLime}`}
                label="ابدأ تجربة 14 يومًا"
                signedInLabel="افتح لوحتي"
              >
                <Ic name="arrowLeft" stroke={NAVY} className={styles.arrow} />
              </AuthLink>
              <a className={`${styles.btn} ${styles.btnNavy}`} href="#programs">
                تصفّح البرامج
              </a>
            </div>
            <div className={`${styles.heroChecks} ${styles.in} ${styles.d5}`}>
              {['تطبيق المتدرب مجاني دائمًا', 'عربي بالكامل', 'غيّر الباقة متى شئت'].map(
                (text) => (
                  <span key={text}>
                    <span className={styles.checkDot}>
                      <Ic name="check" size={12} stroke={LIME} width={3} />
                    </span>
                    {text}
                  </span>
                ),
              )}
            </div>
          </div>

          {/* Weekly summary card — navy, with the lime reserved for the
              numbers, the day strip and the bars. */}
          <div className={`${styles.heroCardWrap} ${styles.in} ${styles.d3}`}>
            <div className={`${styles.chipTop} ${styles.float2} ${styles.hideSm}`}>
              <span className={styles.chipTopIco}>
                <Ic name="trendingUp" stroke={INK} />
              </span>
              <span className={styles.chipLines}>
                <span className={styles.chipLabel}>التزام التمارين</span>
                <span className={`${styles.chipValue} ${styles.ltrEnd}`}>+12%</span>
              </span>
            </div>
            <div className={`${styles.chipBottom} ${styles.float} ${styles.hideSm}`}>
              <span className={styles.chipBottomIco}>
                <Ic name="check" size={16} stroke={LIME} width={2.6} />
              </span>
              <span>تم تسجيل اليوم</span>
            </div>

            <div className={`${styles.heroCard} ${styles.dark}`}>
              <div className={styles.heroCardTop}>
                <span className={styles.heroCardId}>
                  <Image
                    className={styles.cardMark}
                    src="/brand/icon-dark.png"
                    alt=""
                    width={256}
                    height={139}
                  />
                  <span className={styles.chipLines}>
                    <span className={styles.heroCardTitle}>ملخص الأسبوع</span>
                    <span className={styles.heroCardNote}>محسوب من تسجيلات المتدرب</span>
                  </span>
                </span>
                <span className={styles.weekTag}>WEEK 37</span>
              </div>

              <div className={styles.heroStats}>
                <div className={styles.statTile}>
                  <span className={styles.statLabel}>الوزن الحالي</span>
                  <span className={`${styles.statBig} ${styles.ltrEnd}`}>
                    82.6<span className={styles.statUnit}> kg</span>
                  </span>
                  <span className={`${styles.statNote} ${styles.ltrEnd}`}>−3.3 · W30</span>
                </div>
                <div className={styles.statTile}>
                  <span className={styles.statLabel}>أيام سجّلها</span>
                  <span className={`${styles.statBig} ${styles.ltrEnd}`}>6 / 7</span>
                  <span className={styles.statNote}>
                    <N>+2</N> عن الأسبوع الماضي
                  </span>
                </div>
              </div>

              <div className={styles.dayStrip} aria-label="أيام الأسبوع: 6 من 7 مسجّلة">
                {weekDays.map((logged, i) => (
                  <span
                    key={i}
                    className={`${styles.day} ${logged ? '' : styles.dayOff} ${styles.pop}`}
                    style={{ animationDelay: `${0.9 + i * 0.1}s` }}
                  />
                ))}
              </div>

              <div className={styles.bars}>
                {heroBars.map((bar) => (
                  <div key={bar.label} className={styles.barRow}>
                    <div className={styles.barHead}>
                      <span>{bar.label}</span>
                      <span className={`${styles.barValue} ${styles.ltr}`}>{bar.value}</span>
                    </div>
                    <div className={styles.barTrack}>
                      <div
                        className={`${styles.barFill} ${styles.bar}`}
                        style={{ width: `${bar.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 3 · Marquee ═══ */}
      <div className={styles.marqueeWrap}>
        <div className={`${styles.marquee} ${styles.marqueeAnim}`}>
          {[false, true].map((duplicate) => (
            <span
              key={String(duplicate)}
              className={styles.marqueeRun}
              aria-hidden={duplicate || undefined}
            >
              {marqueeItems.map((item) => (
                <Fragment key={item}>
                  <span>{item}</span>
                  <span aria-hidden="true" className={styles.marqueeDot} />
                </Fragment>
              ))}
            </span>
          ))}
        </div>
      </div>

      {/* ═══ 4 · Programs ═══ */}
      <section id="programs" className={`${styles.wrap} ${styles.section} ${styles.stack}`}>
        <div className={`${styles.headRow} ${styles.reveal}`}>
          <div className={styles.head}>
            <span className={styles.eyebrow}>01 · PROGRAMS</span>
            <h2 className={styles.h2}>قائمة البرامج</h2>
            <p className={styles.lede}>
              جداول جاهزة تحفظها مرة وتطبّقها بضغطة، مع فيديو شرح لكل حركة. النسخة التي تصل
              المتدرب ملكه، تعدّلها دون أن تمسّ الجدول الأصلي.
            </p>
          </div>
          <AuthLink className={styles.moreLink} label="كل البرامج">
            <Ic name="arrowLeft" size={18} />
          </AuthLink>
        </div>
        <div className={styles.gridCards}>
          {programs.map((program) => (
            <article key={program.name} className={`${styles.card} ${styles.reveal}`}>
              <div className={styles.cardTop}>
                <span className={styles.chip}>{program.category}</span>
                <span className={styles.ico}>
                  <Ic name={program.icon} size={22} stroke={LIME} />
                </span>
              </div>
              <h3 className={styles.cardTitle}>{program.name}</h3>
              <span className={styles.cardMeta}>
                <N>{program.days}</N> أيام · <N>{program.moves}</N> تمرينًا
              </span>
              <p className={styles.cardText}>{program.desc}</p>
              <div className={styles.intensity} aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => (
                  <span
                    key={i}
                    className={`${styles.iBar} ${i < program.days ? styles.iBarOn : ''}`}
                  />
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ═══ 5 · How it works ═══ */}
      <section id="how" className={styles.cloud}>
        <div className={`${styles.wrap} ${styles.section} ${styles.stack}`}>
          <div className={`${styles.head} ${styles.reveal}`}>
            <span className={styles.eyebrow}>02 · HOW IT WORKS</span>
            <h2 className={styles.h2}>أربع خطوات، وأول متدرب جاهز</h2>
            <p className={styles.lede}>
              من إنشاء الحساب إلى أول تسجيل يومي، دون ملفات ولا رسائل متفرقة.
            </p>
          </div>
          <div className={styles.gridSteps}>
            {steps.map((step, i) => {
              const last = i === steps.length - 1;
              return (
                <div
                  key={step.n}
                  className={`${styles.step} ${styles.reveal} ${
                    last ? `${styles.stepLast} ${styles.dark}` : ''
                  }`}
                >
                  <span
                    className={`${styles.stepNum} ${last ? styles.stepNumLast : ''} ${styles.ltr}`}
                  >
                    {step.n}
                  </span>
                  <h3 className={styles.stepTitle}>{step.title}</h3>
                  <p className={styles.stepText}>{step.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ 6 · Why ═══ */}
      <section
        id="story"
        className={`${styles.wrap} ${styles.section} ${styles.storySection}`}
      >
        <div className={styles.storyRow}>
          <div className={`${styles.storyCopy} ${styles.reveal}`}>
            <span className={styles.eyebrow}>03 · WHY</span>
            <h2 className={styles.h2}>لماذا ترين مي</h2>
            <p className={styles.lede}>
              بدأت المنصة من شكوى يكرّرها كل مدرب: البرنامج في ملف، والتغذية في رسالة،
              والمتابعة في محادثة لا تنتهي. جمعنا الثلاثة في مكان واحد.
            </p>
            <p className={styles.lede}>
              المدرب يبني الجدول ويحدّد الأهداف، والمتدرب يفتح تطبيقه فيجد تمارين يومه
              ووجباته ويسجّل ما أنجزه. ما يصل المدرب بعدها ليس رسالة، بل أرقامًا محسوبة.
            </p>
          </div>
          <div className={`${styles.statPair} ${styles.reveal}`}>
            <div className={`${styles.tileBig} ${styles.tileNavy} ${styles.dark}`}>
              <span aria-hidden="true" className={styles.tileRing} />
              <span className={`${styles.tileNum} ${styles.tileNumLime}`}>10</span>
              <span className={styles.tileLabel}>خطوات في تسجيل اليوم</span>
            </div>
            <div className={`${styles.tileBig} ${styles.tileLime}`}>
              <span aria-hidden="true" className={`${styles.tileRing} ${styles.tileRingInk}`} />
              <span className={`${styles.tileNum} ${styles.ltrEnd}`}>1:00</span>
              <span className={styles.tileLabel}>دقيقة واحدة لإنهائه</span>
            </div>
          </div>
        </div>

        <blockquote className={`${styles.quote} ${styles.reveal}`}>
          <Ic name="quote" size={36} stroke={INK} />
          <span>المتدرب لا يترك المتابعة لأنه كسول، يتركها لأن التسجيل طويل.</span>
        </blockquote>

        <div className={styles.beforeAfter}>
          <div className={`${styles.beforeCard} ${styles.reveal}`}>
            <span className={styles.baLabel}>قبل</span>
            <div className={styles.baRows}>
              {beforeItems.map((item) => (
                <div key={item.text} className={styles.beforeRow}>
                  <Ic name={item.icon} stroke={FAINT} />
                  {item.text}
                </div>
              ))}
            </div>
          </div>
          <div className={`${styles.arrowBubble} ${styles.hideSm}`} aria-hidden="true">
            <span>
              <Ic name="arrowLeft" size={24} stroke={NAVY} />
            </span>
          </div>
          <div className={`${styles.afterCard} ${styles.reveal} ${styles.dark}`}>
            <span className={styles.afterHead}>
              <Image
                className={styles.afterMark}
                src="/brand/icon-dark.png"
                alt=""
                width={256}
                height={139}
              />
              بعد · مع ترين مي
            </span>
            <div className={styles.baRows}>
              {afterItems.map((item) => (
                <div key={item} className={styles.afterRow}>
                  <span className={styles.afterCheck}>
                    <Ic name="check" size={14} stroke={NAVY} width={3} />
                  </span>
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 7 · Trainee app ═══ */}
      <section id="app" className={styles.appSection}>
        <div aria-hidden="true" className={styles.appBlob} />
        <div className={styles.appInner}>
          <div className={`${styles.appCopy} ${styles.reveal}`}>
            <span className={styles.eyebrow}>04 · TRAINEE APP</span>
            <h2 className={styles.h2}>
              تطبيق المتدرب:
              <br />
              يومه كله في شاشة واحدة
            </h2>
            <p className={styles.lede}>
              يفتح التطبيق فيجد تمارين يومه ووجباته، يضغط على ما أنجزه، وينتهي.
            </p>
            <div className={styles.featGrid}>
              {appFeatures.map((feature) => (
                <div key={feature.title} className={styles.feat}>
                  <span className={styles.featIco}>
                    <Ic name={feature.icon} stroke={LIME} />
                  </span>
                  <span className={styles.featLines}>
                    <span className={styles.featTitle}>{feature.title}</span>
                    <span className={styles.featText}>{feature.text}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className={`${styles.phoneWrap} ${styles.reveal}`}>
            <div className={`${styles.phone} ${styles.float}`}>
              <div aria-hidden="true" className={styles.notch} />
              <div className={styles.phoneHead}>
                <span className={styles.phoneHeadLines}>
                  <span className={styles.phoneHeadLabel}>تمارين اليوم</span>
                  <span className={styles.phoneHeadTitle}>
                    دفع · <N>4</N> تمارين
                  </span>
                </span>
                <span className={`${styles.phoneBadge} ${styles.ltr}`}>2/4</span>
              </div>
              <div className={styles.phoneTrack}>
                <div className={`${styles.phoneFill} ${styles.bar}`} style={{ width: '50%' }} />
              </div>
              <div className={styles.rows}>
                {todayMock.map((move) => (
                  <div
                    key={move.name}
                    className={`${styles.row} ${
                      move.state === 'done'
                        ? styles.rowDone
                        : move.state === 'now'
                          ? styles.rowNow
                          : styles.rowNext
                    }`}
                  >
                    {move.state === 'done' ? (
                      <span className={styles.rowCheck}>
                        <Ic name="check" size={14} stroke={LIME} width={3} />
                      </span>
                    ) : move.state === 'now' ? (
                      <span className={`${styles.rowDotNow} ${styles.pulseInk}`} />
                    ) : (
                      <span className={styles.rowDotNext} />
                    )}
                    <span
                      className={`${styles.rowName} ${
                        move.state === 'done'
                          ? styles.rowNameDone
                          : move.state === 'now'
                            ? styles.rowNameNow
                            : ''
                      }`}
                    >
                      {move.name}
                    </span>
                    <span className={`${styles.rowReps} ${styles.ltr}`}>{move.reps}</span>
                  </div>
                ))}
              </div>
              <div className={styles.miniTiles}>
                <div className={styles.miniTile}>
                  <span className={styles.miniLabel}>الوجبات</span>
                  <span className={styles.miniValue}>
                    <N>2 / 4</N>
                  </span>
                </div>
                <div className={styles.miniTile}>
                  <span className={styles.miniLabel}>ماء</span>
                  <span className={`${styles.miniValue} ${styles.ltrEnd}`}>2.8 L</span>
                </div>
              </div>
              {/* A picture of the app's primary action, not a control. */}
              <span className={styles.phoneCta}>سجّل اليوم</span>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 8 · Progress ═══ */}
      <section
        id="progress"
        className={`${styles.wrap} ${styles.section} ${styles.stack40}`}
      >
        <div className={`${styles.head} ${styles.reveal}`}>
          <span className={styles.eyebrow}>05 · PROGRESS</span>
          <h2 className={styles.h2}>أسبوع المتدرب في شاشة</h2>
          <p className={styles.lede}>
            محسوب لحظيًا من تسجيلاته، دون تقارير تجهّزها ولا جداول تحدّثها بيدك.
          </p>
        </div>

        <div className={`${styles.panel} ${styles.reveal} ${styles.dark}`}>
          <div className={styles.chartCol}>
            <div className={styles.chartHead}>
              <span className={styles.chartTitle}>
                تطوّر الوزن · آخر <N>8</N> أسابيع
              </span>
              <span className={`${styles.chartRange} ${styles.ltr}`}>85.9 → 82.6 kg</span>
            </div>
            <div className={styles.chartBox}>
              <svg
                className={styles.chart}
                viewBox="0 0 620 230"
                role="img"
                aria-label="منحنى الوزن من 85.9 إلى 82.6 كجم بين الأسبوع 30 و37"
                style={{ fontFamily: 'var(--font-urbanist), sans-serif' }}
              >
                <g stroke="rgba(255,255,255,0.1)" strokeWidth="1">
                  {gridRows.map((w) => (
                    <line key={w} x1={plot.left - 20} y1={yAt(w)} x2={600} y2={yAt(w)} />
                  ))}
                </g>
                <g
                  fill="rgba(255,255,255,0.62)"
                  fontSize="12"
                  fontWeight="600"
                  textAnchor="end"
                >
                  {gridRows.map((w) => (
                    <text key={w} x={30} y={yAt(w) + 4}>
                      {w}
                    </text>
                  ))}
                </g>
                <g
                  fill="rgba(255,255,255,0.62)"
                  fontSize="12"
                  fontWeight="600"
                  textAnchor="middle"
                >
                  {weights.map((_, i) => (
                    <text key={i} x={xAt(i)} y={215}>
                      {firstWeek + i}
                    </text>
                  ))}
                </g>
                <path
                  className={styles.area}
                  d={areaPath}
                  fill={LIME}
                  fillOpacity="0.1"
                />
                <path
                  className={styles.line}
                  pathLength="1"
                  d={linePath}
                  fill="none"
                  stroke={LIME}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx={firstX} cy={firstY} r="5" fill={NAVY} stroke={LIME} strokeWidth="2.5" />
                <circle
                  className={styles.area}
                  cx={lastX}
                  cy={lastY}
                  r="8"
                  fill={LIME}
                  stroke={NAVY}
                  strokeWidth="3"
                />
                <text x={firstX + 12} y={firstY - 6} fontSize="13" fontWeight="800" fill={WHITE}>
                  {weights[0]}
                </text>
                <text
                  className={styles.area}
                  x={lastX - 14}
                  y={lastY - 14}
                  fontSize="13"
                  fontWeight="800"
                  fill={LIME}
                  textAnchor="end"
                >
                  {weights[weights.length - 1]}
                </text>
              </svg>
            </div>
          </div>

          <div className={styles.statsCol}>
            <div className={styles.grid3}>
              <div className={styles.tile}>
                <span className={styles.tileLabelSm}>الوزن الحالي</span>
                <span className={`${styles.tileValue} ${styles.ltrEnd}`}>82.6</span>
                <span className={`${styles.tileNote} ${styles.ltrEnd}`}>−3.3 · W30</span>
              </div>
              <div className={styles.tile}>
                <span className={styles.tileLabelSm}>أيام سجّلها</span>
                <span className={`${styles.tileValue} ${styles.ltrEnd}`}>6 / 7</span>
                <span className={styles.tileNote}>
                  <N>+2</N> يوم
                </span>
              </div>
              <div className={styles.tile}>
                <span className={styles.tileLabelSm}>التزام التمارين</span>
                <span className={`${styles.tileValue} ${styles.ltrEnd}`}>3 / 4</span>
                <span className={`${styles.tileNote} ${styles.ltrEnd}`}>+12%</span>
              </div>
            </div>

            <span className={styles.macroHead}>الماكروز مقابل الهدف</span>
            {macros.map((macro) => {
              const pct = Math.min(100, Math.round((macro.now / macro.goal) * 100));
              const met = macro.now >= macro.goal;
              return (
                <div key={macro.label} className={styles.barRow}>
                  <div className={styles.barHead}>
                    <span>
                      {macro.label}
                      {met && <span className={styles.okChip}>تحقّق</span>}
                    </span>
                    <span className={`${styles.barValue} ${styles.ltr}`}>
                      {macro.now.toLocaleString('en-US')} / {macro.goal.toLocaleString('en-US')}
                      {macro.unit && ` ${macro.unit}`}
                    </span>
                  </div>
                  <div className={styles.barTrack}>
                    <div
                      className={`${styles.barFill} ${styles.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className={styles.note}>
          <Ic name="info" size={18} stroke={INK} />
          الهدف الأسبوعي = الهدف اليومي × 7. وإن لم توجد خطة غذائية تبقى الخانة فارغة، لا
          صفرًا.
        </p>
      </section>

      {/* ═══ 9 · Coach day ═══ */}
      <section className={styles.cloud}>
        <div className={`${styles.wrap} ${styles.section} ${styles.stack40}`}>
          <div className={`${styles.head} ${styles.reveal}`}>
            <span className={styles.eyebrow}>06 · COACH DAY</span>
            <h2 className={styles.h2}>ما يتغيّر في يوم المدرب</h2>
            <p className={styles.lede}>ثلاث مهام كانت تأخذ وقته، وكيف تبدو الآن.</p>
          </div>
          <div className={styles.gridPlans}>
            {changes.map((change) => (
              <div
                key={change.title}
                className={`${styles.card} ${styles.changeCard} ${styles.reveal}`}
              >
                <span className={`${styles.ico} ${styles.icoLg}`}>
                  <Ic name={change.icon} size={24} stroke={LIME} />
                </span>
                <h3 className={styles.cardTitle}>{change.title}</h3>
                <p className={`${styles.cardText} ${styles.changeText}`}>{change.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 10 · Plans ═══ */}
      <section id="plans" className={`${styles.wrap} ${styles.section} ${styles.stack}`}>
        <div className={`${styles.head} ${styles.headCenter} ${styles.reveal}`}>
          <span className={styles.eyebrow}>07 · PLANS</span>
          <h2 className={styles.h2}>الباقات</h2>
          <p className={styles.lede}>
            تطبيق المتدرب مجاني دائمًا. الاشتراك على المدرب وحده، وتغيّر الباقة متى شئت.
          </p>
        </div>
        <div className={styles.gridPlans}>
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`${styles.reveal} ${
                plan.picked ? `${styles.planPro} ${styles.dark}` : styles.planCard
              }`}
            >
              {plan.picked && <div aria-hidden="true" className={styles.planRing} />}
              <div className={styles.planId}>
                <span className={`${styles.planName} ${styles.ltrEnd}`}>{plan.name}</span>
                <span className={styles.planNote}>{plan.note}</span>
              </div>
              <div className={styles.priceRow}>
                <span className={styles.price}>{plan.price}</span>
                <span className={styles.priceUnit}>ريال شهريًا</span>
              </div>
              <ul className={styles.planList}>
                {plan.features.map((feature, i) => (
                  <li key={i} className={styles.planItem}>
                    <Ic
                      name="check"
                      size={18}
                      width={2.4}
                      stroke={plan.picked ? LIME : INK}
                    />
                    {feature}
                  </li>
                ))}
              </ul>
              <AuthLink
                className={`${styles.btn} ${styles.btnFull} ${
                  plan.ctaTone === 'lime'
                    ? styles.btnFullLime
                    : plan.ctaTone === 'navy'
                      ? styles.btnFullNavy
                      : styles.btnGhost
                }`}
                label={plan.cta}
                signedInLabel="افتح لوحتي"
              />
            </div>
          ))}
        </div>
      </section>

      {/* ═══ 11 · FAQ ═══ */}
      <section id="faq" className={styles.cloud}>
        <div className={styles.faqInner}>
          <div className={`${styles.faqHead} ${styles.reveal}`}>
            <span className={styles.eyebrow}>08 · FAQ</span>
            <h2 className={styles.h2}>أسئلة تتكرر</h2>
            <p className={styles.lede}>ما يسأله المدربون قبل أن يضيفوا أول متدرب.</p>
          </div>
          <div className={styles.faqList}>
            {faqs.map((faq) => (
              <details
                key={faq.q}
                className={`${styles.faq} ${styles.reveal}`}
                open={faq.open}
              >
                <summary>
                  {faq.q}
                  <span aria-hidden="true" className={styles.plus}>
                    <Ic name="plus" size={18} />
                  </span>
                </summary>
                <p className={styles.faqAnswer}>{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 12 · CTA ═══ */}
      <section id="start" className={styles.ctaSection}>
        <div className={`${styles.ctaBand} ${styles.reveal} ${styles.dark}`}>
          <div aria-hidden="true" className={`${styles.ctaRing} ${styles.spin}`} />
          <div aria-hidden="true" className={styles.ctaRing2} />
          <div className={styles.ctaCopy}>
            <h2 className={styles.ctaTitle}>أول متدرب في ربع ساعة</h2>
            <p className={styles.ctaText}>
              أنشئ حسابه، طبّق عليه جدولًا جاهزًا، وحدّد أهدافه الغذائية. هو ينزّل التطبيق
              ويبدأ التسجيل من أول يوم.
            </p>
          </div>
          <AuthLink
            className={`${styles.btn} ${styles.btnCta}`}
            label="ابدأ الآن مجانًا"
            signedInLabel="افتح لوحتي"
          >
            <Ic name="arrowLeft" stroke={NAVY} className={styles.arrow} />
          </AuthLink>
        </div>
      </section>

      {/* ═══ 13 · Footer ═══ */}
      <footer className={`${styles.footer} ${styles.dark}`}>
        <div className={styles.footerInner}>
          <div className={styles.footerTop}>
            <div className={styles.footerBrand}>
              <Image
                className={styles.footerLogo}
                src="/brand/logo-dark.png"
                alt="ترين مي"
                width={640}
                height={152}
              />
              <span className={styles.footerTag}>منصة إدارة التدريب الشخصي · عربي بالكامل</span>
            </div>
            <nav className={styles.footerNav} aria-label="روابط المنتج">
              <span className={styles.footerNavTitle}>المنتج</span>
              <a href="#programs">البرامج</a>
              <a href="#app">تطبيق المتدرب</a>
              <a href="#progress">المتابعة</a>
              <a href="#plans">الباقات</a>
            </nav>
            <nav className={styles.footerNav} aria-label="روابط الحساب">
              <span className={styles.footerNavTitle}>الحساب</span>
              <Link href="/login">تسجيل دخول</Link>
              <a href="#start">ابدأ مجانًا</a>
              <a href="#faq">الأسئلة الشائعة</a>
            </nav>
          </div>
          <div className={styles.footerBottom}>
            <span>© ترين مي</span>
            <span className={styles.ltr}>Trainmee</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
