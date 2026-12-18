import Image from "next/image";
import Link from "next/link";
import { type ReactNode } from "react";
import { NavActions } from "./LandingActions";
import { RequestAccess } from "./RequestAccess";
import styles from "./landing.module.css";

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
  flame: (
    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
  ),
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
const LIME = "#C6FF00";
const NAVY = "#0B1033";
const INK = "#00004F";
const FAINT = "#7A7E9A";
const WHITE = "#FFFFFF";

function Ic({
  name,
  size = 20,
  stroke = "currentColor",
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
function N({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <span className={`${styles.ltr} ${className ?? ""}`}>{children}</span>;
}

/* ── Page data ──────────────────────────────────────────────────────────── */

const navLinks = [
  { href: "#roster", label: "لوحة المدرب" },
  { href: "#progress", label: "المتابعة" },
  { href: "#checkins", label: "المراجعة الأسبوعية" },
  { href: "#app", label: "تطبيق المتدرب" },
  { href: "#plans", label: "الباقات" },
  { href: "#faq", label: "الأسئلة" },
];

/**
 * The four states a roster card can be in, with the rules the API actually
 * applies — not a paraphrase of them.
 *
 * Worth knowing when reading this: the window is the last seven calendar days
 * **ending today**, not the trainer's configured week. `weekStartDay` governs
 * the weekly summary and when check-ins arrive; the roster strip deliberately
 * does not use it, because "have they logged lately" is answered badly by a
 * week that resets on a Monday morning. The copy here must not conflate the
 * two, so it says «آخر سبعة أيام» and never «هذا الأسبوع».
 *
 * `committed` is a share of the days they could have logged, not a flat five
 * out of seven — somebody five days in is measured against five days.
 * (`apps/api/src/clients/adherence.ts`.)
 */
const rosterStates = [
  {
    name: "جديد",
    dot: "#4a4e72",
    rule: "في أيامه الثلاثة الأولى، أو لم يقبل الدعوة بعد. لا أحد متأخر في يومه الأول.",
  },
  {
    name: "ملتزم",
    dot: "#146b4b",
    rule: "سجّل خمسة أيام فأكثر من كل سبعة كان بإمكانه التسجيل فيها.",
  },
  { name: "متقطع", dot: "#8a5600", rule: "سجّل، لكن أقل من ذلك." },
  {
    name: "متأخر",
    dot: "#b4262b",
    rule: "مرّت ثلاثة أيام بلا تسجيل، مهما بدأ أسبوعه جيدًا.",
  },
] as const;

/** The roster mock. Illustrative — labelled as such on the page. */
const rosterMock = [
  {
    initial: "ف",
    color: "#1d6b7a",
    name: "فهد العتيبي",
    last: "آخر تسجيل: اليوم",
    strip: [true, true, true, true, true, true, true],
    state: "ملتزم",
    bg: "#e8f6f0",
    ink: "#11543b",
  },
  {
    initial: "ن",
    color: "#2f4470",
    name: "نورة القحطاني",
    last: "آخر تسجيل: أمس",
    strip: [true, false, true, true, false, true, true],
    state: "متقطع",
    bg: "#fdf1dc",
    ink: "#8a5600",
  },
  {
    initial: "ع",
    color: "#143c57",
    name: "عبدالله الدوسري",
    last: "آخر تسجيل: قبل 4 أيام",
    strip: [true, true, false, false, false, false, false],
    state: "متأخر",
    bg: "#fdecec",
    ink: "#b4262b",
  },
  {
    initial: "س",
    color: "#2a5a63",
    name: "سارة الشمري",
    last: "لم يسجّل بعد",
    strip: [false, false, false, false, false, false, false],
    state: "جديد",
    bg: "#e4f5f9",
    ink: "#4a4e72",
  },
] as const;

/** The five question types a check-in form can mix, named as the builder names them. */
const questionTypes = [
  "إجابة مكتوبة",
  "رقم",
  "مقياس من… إلى…",
  "اختيار واحد",
  "اختيار متعدد",
];

/* Three white cards and a navy fourth, as the reference has it. */
const steps = [
  {
    n: "01",
    title: "أنشئ حساب المتدرب",
    text: "أضفه من لوحتك ببياناته الأساسية.",
  },
  {
    n: "02",
    title: "طبّق جدولًا جاهزًا",
    text: "اختر قالبًا من برامجك، ثم عدّل نسخته وحدها.",
  },
  {
    n: "03",
    title: "حدّد أهدافه الغذائية",
    text: "سعرات وماكروز وماء وخطوات، يومية وأسبوعية.",
  },
  {
    n: "04",
    title: "هو يبدأ التسجيل",
    text: "يصله رابط دعوة صالح سبعة أيام، يفتحه من جواله ويسجّل من أول يوم.",
  },
];

const beforeItems = [
  { icon: "fileText", text: "البرنامج في ملف" },
  { icon: "messageCircle", text: "التغذية في رسالة" },
  { icon: "messagesSquare", text: "المتابعة في محادثة لا تنتهي" },
] as const;

const afterItems = [
  "البرنامج والتغذية والمتابعة في مكان واحد",
  "المتدرب يسجّل يومه في عشرة حقول",
  "يصلك أسبوعه أرقامًا محسوبة",
];

const appFeatures = [
  {
    icon: "video",
    title: "فيديو لأي حركة",
    text: "رابطًا أو ملفًا ترفعه أنت — وشرحك أنت، فلا نزوّدك بمكتبة جاهزة.",
  },
  {
    icon: "timer",
    title: "عشرة حقول",
    text: "تمارين ووجبات وماء وخطوات ووزن ونوم.",
  },
  {
    icon: "chartColumn",
    title: "يرى تقدّمه",
    text: "وزنه والتزامه مقابل أهدافه.",
  },
  { icon: "gift", title: "مجاني للمتدرب", text: "الاشتراك على المدرب وحده." },
] as const;

/* The phone mock's list. Illustrative, as the handoff notes. */
const todayMock = [
  { name: "بنش برس", reps: "4×8", state: "done" },
  { name: "ضغط أكتاف", reps: "3×10", state: "done" },
  { name: "تفتيح صدر", reps: "3×12", state: "now" },
  { name: "تراي سبس", reps: "3×12", state: "next" },
] as const;

/** A bar that reaches its goal earns the "تحقّق" badge; all of them are lime. */
const macros = [
  { label: "بروتين", now: 165, goal: 180, unit: "جم" },
  { label: "كارب", now: 272, goal: 280, unit: "جم" },
  { label: "دهون", now: 75, goal: 75, unit: "جم" },
  { label: "ماء", now: 2.8, goal: 3.5, unit: "لتر" },
  { label: "خطوات", now: 8200, goal: 9000, unit: "" },
];

/** What the platform is written to do, and what it is not written to do yet. */
const worksToday = [
  "البرامج والقوالب ومكتبة التمارين",
  "الخطط الغذائية المربوطة بالأهداف",
  "التسجيل اليومي من جوال المتدرب",
  "الملخص الأسبوعي المحسوب",
  "المراجعة الأسبوعية بأسئلتك",
];

const notYet = [
  "الإشعارات والتذكيرات التلقائية",
  "المدفوعات والاشتراك داخل المنصة",
  "استعادة كلمة مرور المدرب بنفسه",
  "تصدير البيانات وحسابات الفرق",
];

/**
 * The three cards, as price intentions rather than as products.
 *
 * None of this is enforced anywhere: there is no billing, no plan gating and
 * no trainee limit in the API. The section says so in its own lede rather
 * than leaving a reader to infer it from a `قريبًا` chip, and the features
 * listed are only features that exist — the daily backup, the multi-coach
 * account and the data export that used to sit here are either not running or
 * not built, and a promise about where a coach's clients' data lives is the
 * worst place on a page to be approximately right.
 */
const plans: {
  name: string;
  note: string;
  price: number;
  picked?: boolean;
  features: ReactNode[];
}[] = [
  {
    name: "Starter",
    note: "للبداية مع أول متدربين",
    price: 0,
    features: [
      "برامج وقوالب وخطط غذائية",
      "تسجيل يومي وملخص أسبوعي محسوب",
      "مراجعة أسبوعية بأسئلتك",
      "روابط فيديو للتمارين",
    ],
  },
  {
    name: "Pro",
    note: "لمدرب بقائمة متدربين كاملة",
    price: 149,
    picked: true,
    features: [
      "كل ما في Starter",
      <>
        رفع فيديوهات حتى <N>50</N> ميجابايت لكل حركة
      </>,
      <>
        حتى <N>20</N> مجموعة في التمرين الواحد
      </>,
      "مكتبة تمارين تكبر معك",
    ],
  },
  {
    name: "Studio",
    note: "لصالات وفرق التدريب",
    price: 399,
    features: [
      "كل ما في Pro",
      "دعم عبر واتساب",
      <>
        حسابات متعددة على نفس الفريق{" "}
        <span className={styles.soonChip}>قادم</span>
      </>,
      <>
        تصدير بيانات المتدربين <span className={styles.soonChip}>قادم</span>
      </>,
    ],
  },
];

const faqs = [
  {
    q: "هل يحتاج متدربي إلى تنزيل تطبيق؟",
    a: "لا. يصله رابط يفتحه من متصفح جواله ويسجّل منه مباشرة — لا متجر تطبيقات ولا تحديثات ولا مساحة على جهازه.",
    open: true,
  },
  {
    q: "هل أحتاج إلى نقل متدربيي من واتساب؟",
    a: "لا. المحادثة تبقى حيث هي؛ ما ينتقل هو الجدول والتغذية والأرقام. ورابط دعوة المتدرب يُنسَخ ويُرسَل في واتساب كأي رابط.",
  },
  {
    q: "هل تطبيق المتدرب مجاني؟",
    a: "نعم، مجاني للمتدرب. الاشتراك على المدرب وحده.",
  },
  {
    q: "هل أستطيع تعديل جدول متدرب دون أن يتغيّر القالب؟",
    a: "نعم. النسخة التي تصل المتدرب ملكه، تعدّل أوزانها وتكراراتها دون أن تمسّ الجدول الأصلي.",
  },
  {
    q: "ماذا يظهر إن لم أضع خطة غذائية؟",
    a: "تبقى خانة الماكروز فارغة، لا صفرًا. والهدف الأسبوعي يُحسب دائمًا: الهدف اليومي × 7.",
  },
  {
    q: "هل أستطيع رفع فيديوهاتي أنا؟",
    a: "نعم، رابط أو ملف حتى 50 ميجابايت لكل حركة — mp4 أو mov أو webm. ولا نزوّدك بمكتبة فيديوهات جاهزة: الشرح شرحك.",
  },
  {
    q: "هل أبدأ أسبوعي يوم الأحد؟",
    a: "نعم، تختار يوم بداية أسبوعك من إعداداتك، ويُحسب عليه الملخص الأسبوعي ويصل عليه موعد المراجعة.",
  },
  {
    q: "هل توجد تذكيرات للمتدرب؟",
    a: "لا، ليس بعد. اليوم ترى في لوحتك من تأخر وتتواصل معه أنت. التذكيرات أول ما نبنيه.",
  },
  {
    q: "ماذا لو نسي متدربي كلمة مروره؟",
    a: "تعيّن له كلمة مرور جديدة من ملفه في ثانية، أو تصدر له رابط دعوة جديدًا — والسابق يتوقف مباشرة.",
  },
  {
    q: "كيف أحصل على حساب؟",
    a: "اطلبه من النموذج في أسفل الصفحة؛ تسجيل المدربين الذاتي لم يُفتح بعد، فنحن ننشئ الحساب ونرسل لك رابطًا تختار فيه كلمة مرورك بنفسك.",
  },
];

/* The hero card's own two bars. */
const heroBars = [
  { label: "بروتين", value: "165 / 180", unit: "جم", pct: 92 },
  { label: "التزام التمارين", value: "3 / 4", unit: "", pct: 75 },
];

/** Six of the seven days logged, the fourth missed. */
const weekDays = [true, true, true, false, true, true, true];

/* ── Weight chart geometry ──────────────────────────────────────────────── */
const weights = [85.9, 85.4, 84.9, 84.3, 83.8, 83.3, 82.9, 82.6];
const firstWeek = 30;
const plot = { left: 60, right: 580, top: 20, bottom: 190, min: 82, max: 86 };
const xAt = (i: number) =>
  plot.left + (i * (plot.right - plot.left)) / (weights.length - 1);
const yAt = (w: number) =>
  plot.top +
  ((plot.max - w) / (plot.max - plot.min)) * (plot.bottom - plot.top);
const points = weights.map(
  (w, i) => [Number(xAt(i).toFixed(1)), Number(yAt(w).toFixed(1))] as const,
);

/* Straight segments, as the reference draws them. */
const linePath = points
  .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`)
  .join(" ");
const areaPath = `${linePath} L${plot.right} ${plot.bottom} L${plot.left} ${plot.bottom} Z`;
const [firstX, firstY] = points[0];
const [lastX, lastY] = points[points.length - 1];
const gridRows = [86, 85, 84, 83, 82];

/** The marker every invented figure on this page carries. */
function Mock({ children = "صورة توضيحية" }: { children?: ReactNode }) {
  return (
    <span className={styles.mockLabel}>
      <Ic name="info" size={13} stroke="currentColor" />
      {children}
    </span>
  );
}

/* ── Page ───────────────────────────────────────────────────────────────── */

/**
 * The landing page.
 *
 * The order is the argument: name the reader's week (§problem), show the one
 * screen that fixes it (§roster), prove the numbers are real (§progress),
 * cover what numbers cannot say (§checkins), remove the "I'd have to rebuild
 * everything" objection (§programs), reassure that the trainee will use it
 * (§app), make the claim nobody else can (§arabic), shrink the effort right
 * before the ask (§how), set price expectation honestly (§plans), answer the
 * objections (§faq), say what is not built (§status), then ask (§start).
 *
 * Two things that used to be here are gone. The marquee said six things in
 * passing that the sections now say with evidence attached, one of them
 * («فيديو شرح لكل حركة») untrue. And «ما يتغيّر في يوم المدرب» described the
 * same three subsystems the three sections above it now show.
 *
 * Every invented figure carries a <Mock /> marker. The page has no customers
 * yet, so it has no testimonials, no logos, no ratings and no counts — the
 * honesty block is doing that work instead, which is the only credible
 * alternative to pretending.
 */
export function Landing() {
  return (
    <div className={styles.page}>
      {/* ═══ 1 · Header ═══ */}
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.headerStart}>
            <Link
              className={styles.logo}
              href="/"
              aria-label="ترين مي — الرئيسية"
            >
              <Image
                className={styles.logoImg}
                src="/brand/logo-light.png"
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
              متدربوك في شاشة واحدة،
              <br />
              لا في <span className={styles.mark}>ثلاثين محادثة</span>
            </h1>
            <p className={`${styles.heroSub} ${styles.in} ${styles.d3}`}>
              اكتب الجدول مرة وطبّقه على من شئت، واربط خطته الغذائية بأهدافه، ثم
              افتح لوحتك فتعرف من التزم في آخر سبعة أيام ومن صمت ثلاثة — أرقامًا
              محسوبة، لا رسائل تُقرأ.
            </p>
            <div className={`${styles.heroActions} ${styles.in} ${styles.d4}`}>
              <a className={`${styles.btn} ${styles.btnLime}`} href="#start">
                اطلب حسابك
                <Ic name="arrowLeft" stroke={NAVY} className={styles.arrow} />
              </a>
              <a className={`${styles.btn} ${styles.btnNavy}`} href="#roster">
                شاهد لوحة المدرب
              </a>
            </div>
            <div className={`${styles.heroChecks} ${styles.in} ${styles.d5}`}>
              {[
                "تطبيق المتدرب بلا تنزيل — يفتح الرابط من جواله",
                "عربي بالكامل، من اليمين لليسار",
                "أسبوعك يبدأ يوم الأحد إن أردت",
              ].map((text) => (
                <span key={text}>
                  <span className={styles.checkDot}>
                    <Ic name="check" size={12} stroke={LIME} width={3} />
                  </span>
                  {text}
                </span>
              ))}
            </div>
          </div>

          {/* Weekly summary card — navy, with the lime reserved for the
              numbers, the day strip and the bars. */}
          <div className={`${styles.heroCardWrap} ${styles.in} ${styles.d3}`}>
            <div
              className={`${styles.chipTop} ${styles.float2} ${styles.hideSm}`}
            >
              <span className={styles.chipTopIco}>
                <Ic name="trendingUp" stroke={INK} />
              </span>
              <span className={styles.chipLines}>
                <span className={styles.chipLabel}>التزام التمارين</span>
                <span className={`${styles.chipValue} ${styles.ltrEnd}`}>
                  +12%
                </span>
              </span>
            </div>
            <div
              className={`${styles.chipBottom} ${styles.float} ${styles.hideSm}`}
            >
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
                    <span className={styles.heroCardNote}>
                      محسوب من تسجيلات المتدرب
                    </span>
                  </span>
                </span>
                <span className={styles.weekTag}>
                  أسبوع <N>37</N>
                </span>
              </div>

              <div className={styles.heroStats}>
                <div className={styles.statTile}>
                  <span className={styles.statLabel}>الوزن الحالي</span>
                  <span className={styles.statBig}>
                    <N>82.6</N>
                    <span className={styles.statUnit}> كجم</span>
                  </span>
                  <span className={styles.statNote}>
                    <N>−3.3</N> منذ أسبوع <N>30</N>
                  </span>
                </div>
                <div className={styles.statTile}>
                  <span className={styles.statLabel}>أيام سجّلها</span>
                  <span className={`${styles.statBig} ${styles.ltrEnd}`}>
                    6 / 7
                  </span>
                  <span className={styles.statNote}>
                    <N>+2</N> عن الأسبوع الماضي
                  </span>
                </div>
              </div>

              <div
                className={styles.dayStrip}
                aria-label="أيام الأسبوع: 6 من 7 مسجّلة"
              >
                {weekDays.map((logged, i) => (
                  <span
                    key={i}
                    className={`${styles.day} ${logged ? "" : styles.dayOff} ${styles.pop}`}
                    style={{ animationDelay: `${0.9 + i * 0.1}s` }}
                  />
                ))}
              </div>

              <div className={styles.bars}>
                {heroBars.map((bar) => (
                  <div key={bar.label} className={styles.barRow}>
                    <div className={styles.barHead}>
                      <span>{bar.label}</span>
                      <span className={styles.barValue}>
                        <N>{bar.value}</N> {bar.unit}
                      </span>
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

              <Mock />
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 3 · The problem ═══ */}
      <section
        id="problem"
        className={`${styles.wrap} ${styles.section} ${styles.storySection}`}
      >
        <div className={styles.storyRow}>
          <div className={`${styles.storyCopy} ${styles.reveal}`}>
            <span className={styles.eyebrow}>01 · THE PROBLEM</span>
            <h2 className={styles.h2}>ثلاثة أماكن لمتدرب واحد</h2>
            <p className={styles.lede}>
              البرنامج في ملف، والتغذية في رسالة، والمتابعة في محادثة لا تنتهي.
              ثم يسألك عن تمرين الثلاثاء فتبحث عنه في مرفقات الشهر الماضي.
            </p>
            <p className={styles.lede}>
              المدرب يبني الجدول ويحدّد الأهداف، والمتدرب يفتح رابطه فيجد تمارين
              يومه ووجباته ويسجّل ما أنجزه. ما يصل المدرب بعدها ليس رسالة، بل
              أرقامًا محسوبة.
            </p>
          </div>
          <div className={`${styles.statPair} ${styles.reveal}`}>
            <div
              className={`${styles.tileBig} ${styles.tileNavy} ${styles.dark}`}
            >
              <span aria-hidden="true" className={styles.tileRing} />
              <span className={`${styles.tileNum} ${styles.tileNumLime}`}>
                10
              </span>
              <span className={styles.tileLabel}>حقول في تسجيل اليوم</span>
            </div>
            <div className={`${styles.tileBig} ${styles.tileLime}`}>
              <span
                aria-hidden="true"
                className={`${styles.tileRing} ${styles.tileRingInk}`}
              />
              <span className={`${styles.tileNum} ${styles.ltrEnd}`}>7</span>
              <span className={styles.tileLabel}>أيام في شريط واحد</span>
            </div>
          </div>
        </div>

        {/* Was an unattributed blockquote. It is our own line, so it says so. */}
        <div className={`${styles.founderNote} ${styles.reveal}`}>
          <Ic name="quote" size={32} stroke={INK} />
          <p className={styles.founderLine}>
            بنيت هذا لأن المتدرب لا يترك المتابعة كسلًا، يتركها لأن التسجيل
            طويل.
          </p>
          <span className={styles.founderWho}>— مؤسس ترين مي</span>
        </div>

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
          <div
            className={`${styles.arrowBubble} ${styles.hideSm}`}
            aria-hidden="true"
          >
            <span>
              <Ic name="arrowLeft" size={24} stroke={NAVY} />
            </span>
          </div>
          <div
            className={`${styles.afterCard} ${styles.reveal} ${styles.dark}`}
          >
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

      {/* ═══ 4 · The coach dashboard ═══ */}
      <section id="roster" className={styles.cloud}>
        <div className={`${styles.wrap} ${styles.section} ${styles.stack40}`}>
          <div className={`${styles.head} ${styles.reveal}`}>
            <span className={styles.eyebrow}>02 · DASHBOARD</span>
            <h2 className={styles.h2}>لوحتك تقول لك من يحتاجك اليوم</h2>
            <p className={styles.lede}>
              كل متدرب وشريط أيامه أمامك: من سجّل اليوم، ومن سجّل خمسة من سبعة،
              ومن مرّت عليه ثلاثة أيام بلا تسجيل. لا تجمع شيئًا بيدك — الحالة
              محسوبة من تسجيلاته هو، على آخر سبعة أيام تنتهي اليوم.
            </p>
          </div>

          <div
            className={`${styles.rosterCard} ${styles.reveal} ${styles.dark}`}
          >
            {rosterMock.map((row) => (
              <div key={row.name} className={styles.rosterRow}>
                <span
                  className={styles.rosterAvatar}
                  style={{ background: row.color }}
                >
                  {row.initial}
                </span>
                <span className={styles.rosterWho}>
                  <span className={styles.rosterName}>{row.name}</span>
                  <span className={styles.rosterLast}>{row.last}</span>
                </span>
                <span className={styles.rosterStrip} aria-hidden="true">
                  {row.strip.map((on, i) => (
                    <span
                      key={i}
                      className={`${styles.rosterDay} ${on ? "" : styles.rosterDayOff}`}
                    />
                  ))}
                </span>
                <span
                  className={styles.rosterState}
                  style={{ background: row.bg, color: row.ink }}
                >
                  {row.state}
                </span>
              </div>
            ))}
            <Mock />
          </div>

          <div className={`${styles.stateChips} ${styles.reveal}`}>
            {rosterStates.map((state) => (
              <div key={state.name} className={styles.stateChip}>
                <span className={styles.stateChipName}>
                  <span
                    className={styles.stateChipDot}
                    style={{ background: state.dot }}
                  />
                  {state.name}
                </span>
                <span className={styles.stateChipRule}>{state.rule}</span>
              </div>
            ))}
          </div>

          <p className={styles.note}>
            <Ic name="info" size={18} stroke={INK} />
            «ملتزم» نسبة إلى الأيام التي كان بإمكانه التسجيل فيها، لا خمسة من
            سبعة دائمًا — فمن بدأ قبل خمسة أيام يُقاس على خمسة.
          </p>
        </div>
      </section>

      {/* ═══ 5 · Weekly summary ═══ */}
      <section
        id="progress"
        className={`${styles.wrap} ${styles.section} ${styles.stack40}`}
      >
        <div className={`${styles.head} ${styles.reveal}`}>
          <span className={styles.eyebrow}>03 · WEEKLY SUMMARY</span>
          <h2 className={styles.h2}>أسبوعه يصلك محسوبًا، لا مكتوبًا</h2>
          <p className={styles.lede}>
            الوزن وتغيّره، وكم يومًا سجّل، وكم تمرينًا من المخطَّط أنجز،
            والماكروز مقابل هدفها، والأسبوع الماضي بجانب هذا الأسبوع. كل رقم من
            تسجيلاته، لحظة فتحك للشاشة.
          </p>
        </div>
        <div className={`${styles.panel} ${styles.reveal} ${styles.dark}`}>
          <div className={styles.chartCol}>
            <div className={styles.chartHead}>
              <span className={styles.chartTitle}>
                تطوّر الوزن · آخر <N>8</N> أسابيع
              </span>
              <span className={styles.chartRange}>
                <N>85.9 → 82.6</N> كجم
              </span>
            </div>
            <div className={styles.chartBox}>
              <svg
                className={styles.chart}
                viewBox="0 0 620 230"
                role="img"
                aria-label="منحنى الوزن من 85.9 إلى 82.6 كجم بين الأسبوع 30 و37"
                style={{ fontFamily: "var(--font-urbanist), sans-serif" }}
              >
                <g stroke="rgba(255,255,255,0.1)" strokeWidth="1">
                  {gridRows.map((w) => (
                    <line
                      key={w}
                      x1={plot.left - 20}
                      y1={yAt(w)}
                      x2={600}
                      y2={yAt(w)}
                    />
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
                <circle
                  cx={firstX}
                  cy={firstY}
                  r="5"
                  fill={NAVY}
                  stroke={LIME}
                  strokeWidth="2.5"
                />
                <circle
                  className={styles.area}
                  cx={lastX}
                  cy={lastY}
                  r="8"
                  fill={LIME}
                  stroke={NAVY}
                  strokeWidth="3"
                />
                <text
                  x={firstX + 12}
                  y={firstY - 6}
                  fontSize="13"
                  fontWeight="800"
                  fill={WHITE}
                >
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
                <span className={`${styles.tileValue} ${styles.ltrEnd}`}>
                  82.6
                </span>
                <span className={styles.tileNote}>
                  <N>−3.3</N> منذ أسبوع <N>30</N>
                </span>
              </div>
              <div className={styles.tile}>
                <span className={styles.tileLabelSm}>أيام سجّلها</span>
                <span className={`${styles.tileValue} ${styles.ltrEnd}`}>
                  6 / 7
                </span>
                <span className={styles.tileNote}>
                  <N>+2</N> يوم
                </span>
              </div>
              <div className={styles.tile}>
                <span className={styles.tileLabelSm}>التزام التمارين</span>
                <span className={`${styles.tileValue} ${styles.ltrEnd}`}>
                  3 / 4
                </span>
                <span className={`${styles.tileNote} ${styles.ltrEnd}`}>
                  +12%
                </span>
              </div>
            </div>

            <span className={styles.macroHead}>الماكروز مقابل الهدف</span>
            {macros.map((macro) => {
              const pct = Math.min(
                100,
                Math.round((macro.now / macro.goal) * 100),
              );
              const met = macro.now >= macro.goal;
              return (
                <div key={macro.label} className={styles.barRow}>
                  <div className={styles.barHead}>
                    <span>
                      {macro.label}
                      {met && <span className={styles.okChip}>تحقّق</span>}
                    </span>
                    <span className={styles.barValue}>
                      <N>{`${macro.now.toLocaleString("en-US")} / ${macro.goal.toLocaleString("en-US")}`}</N>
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

          <Mock />
        </div>

        <p className={styles.note}>
          <Ic name="info" size={18} stroke={INK} />
          الهدف الأسبوعي = الهدف اليومي × 7. وإن لم توجد خطة غذائية تبقى الخانة
          فارغة، لا صفرًا.
        </p>
        <p className={styles.note}>
          <Ic name="info" size={18} stroke={INK} />
          ويفرّق الملخص بين يوم بدأه ولم يُنهه، ويوم أنهاه فعلًا — تمرين واحد
          مسجَّل لم يعد يُقرأ كحصّة كاملة.
        </p>
      </section>

      {/* ═══ 6 · Weekly check-ins ═══ */}
      <section id="checkins" className={styles.cloud}>
        <div className={`${styles.wrap} ${styles.section} ${styles.stack40}`}>
          <div className={`${styles.head} ${styles.reveal}`}>
            <span className={styles.eyebrow}>04 · CHECK-INS</span>
            <h2 className={styles.h2}>اسأله أسبوعيًا، بسبعة أسئلة من عندك</h2>
            <p className={styles.lede}>
              نموذج تبنيه بنفسك ويصل متدربك في بداية أسبوعك. وإجابته تُحفظ كما
              قالها: سؤال أُجيب عليه لا يمكن تعديل نصّه ولا نوعه بعدها، حتى لا
              يتغيّر معناه بأثر رجعي — وإن أردت تغييره، تؤرشفه وتضيف سؤالًا
              جديدًا بدله.
            </p>
          </div>
          <div className={`${styles.qList} ${styles.reveal}`}>
            {questionTypes.map((type) => (
              <span key={type} className={styles.qItem}>
                {type}
              </span>
            ))}
          </div>
          <p className={styles.note}>
            <Ic name="info" size={18} stroke={INK} />
            حتى <N>7</N> أسئلة في النموذج الواحد، وتصل إجاباته بجانب أرقام
            أسبوعه في الشاشة نفسها.
          </p>
        </div>
      </section>

      {/* ═══ 7 · Templates ═══ */}
      <section
        id="programs"
        className={`${styles.wrap} ${styles.section} ${styles.stack40}`}
      >
        <div className={`${styles.head} ${styles.reveal}`}>
          <span className={styles.eyebrow}>05 · TEMPLATES</span>
          <h2 className={styles.h2}>قوالبك أنت، لا قوالبنا</h2>
          <p className={styles.lede}>
            احفظ جدولك مرة وطبّقه بضغطة على أي متدرب. النسخة التي تصل إليه ملكه:
            عدّل أوزانها وتكراراتها دون أن تمسّ الأصل. ومكتبة تمارينك تكبر معك —
            كل حركة كتبتها مرة تعود إليك باقتراح في المرة القادمة.
          </p>
        </div>
        <div className={styles.gridPlans}>
          {[
            {
              icon: "clipboardList" as const,
              title: "قالب واحد، متدربون كثر",
              text: "احفظ الجدول قالبًا وطبّقه بضغطة. ثم عدّل نسخة كل متدرب وحدها، فالأصل لا يتأثر.",
            },
            {
              icon: "dumbbell" as const,
              title: "مكتبة تكبر معك",
              text: "كل حركة كتبتها تُحفظ في مكتبتك وتُقترح عليك في المرة القادمة. حتى 20 مجموعة في التمرين الواحد.",
            },
            {
              icon: "video" as const,
              title: "فيديو لأي حركة",
              text: "رابط أو ملف حتى 50 ميجابايت لكل حركة — mp4 أو mov أو webm. الشرح شرحك، فلا مكتبة فيديوهات جاهزة.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className={`${styles.card} ${styles.changeCard} ${styles.reveal}`}
            >
              <span className={`${styles.ico} ${styles.icoLg}`}>
                <Ic name={item.icon} size={24} stroke={LIME} />
              </span>
              <h3 className={styles.cardTitle}>{item.title}</h3>
              <p className={`${styles.cardText} ${styles.changeText}`}>
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ═══ 8 · Trainee app ═══ */}
      <section id="app" className={styles.appSection}>
        <div aria-hidden="true" className={styles.appBlob} />
        <div className={styles.appInner}>
          <div className={`${styles.appCopy} ${styles.reveal}`}>
            <span className={styles.eyebrow}>06 · TRAINEE APP</span>
            <h2 className={styles.h2}>
              يومه في شاشة،
              <br />
              وعشرة حقول ليسجّله
            </h2>
            <p className={styles.lede}>
              يفتح الرابط من متصفح جواله فيجد تمارين يومه ووجباته — بلا تنزيل
              ولا متجر تطبيقات. كل مجموعة سطر، الوزن والتكرارات، ويضغط «أنهيت
              التمرين» حين ينتهي.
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
                <span className={`${styles.phoneBadge} ${styles.ltr}`}>
                  2/4
                </span>
              </div>
              <div className={styles.phoneTrack}>
                <div
                  className={`${styles.phoneFill} ${styles.bar}`}
                  style={{ width: "50%" }}
                />
              </div>
              <div className={styles.rows}>
                {todayMock.map((move) => (
                  <div
                    key={move.name}
                    className={`${styles.row} ${
                      move.state === "done"
                        ? styles.rowDone
                        : move.state === "now"
                          ? styles.rowNow
                          : styles.rowNext
                    }`}
                  >
                    {move.state === "done" ? (
                      <span className={styles.rowCheck}>
                        <Ic name="check" size={14} stroke={LIME} width={3} />
                      </span>
                    ) : move.state === "now" ? (
                      <span
                        className={`${styles.rowDotNow} ${styles.pulseInk}`}
                      />
                    ) : (
                      <span className={styles.rowDotNext} />
                    )}
                    <span
                      className={`${styles.rowName} ${
                        move.state === "done"
                          ? styles.rowNameDone
                          : move.state === "now"
                            ? styles.rowNameNow
                            : ""
                      }`}
                    >
                      {move.name}
                    </span>
                    <span className={`${styles.rowReps} ${styles.ltr}`}>
                      {move.reps}
                    </span>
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
                  <span className={styles.miniValue}>
                    <N>2.8</N> لتر
                  </span>
                </div>
              </div>
              {/* A picture of the app's primary action, not a control. */}
              <span className={styles.phoneCta}>سجّل اليوم</span>
            </div>
            <Mock>صورة توضيحية لشاشة المتدرب</Mock>
          </div>
        </div>
      </section>

      {/* ═══ 9 · Arabic and the Gulf week ═══ */}
      <section
        id="arabic"
        className={`${styles.wrap} ${styles.section} ${styles.stack40}`}
      >
        <div className={`${styles.head} ${styles.reveal}`}>
          <span className={styles.eyebrow}>07 · ARABIC</span>
          <h2 className={styles.h2}>مكتوبة بالعربية، لا مترجمة إليها</h2>
          <p className={styles.lede}>
            الاتجاه من اليمين لليسار في بنية الصفحة نفسها، لا طبقة فوق تصميم
            إنجليزي. والأرقام لا تنقلب داخل الجملة. والأهم: أسبوعك يبدأ يوم
            الأحد إن أردت — والملخص كله يُحسب على تقويمك أنت، لا على أسبوع يبدأ
            الإثنين لأن أحدًا في مكان آخر قرّر ذلك.
          </p>
        </div>
        <div className={styles.gridPlans}>
          {[
            {
              icon: "fileText" as const,
              title: "من اليمين لليسار بنيةً",
              text: "كل شاشة مكتوبة بالعربية أصلًا، والأرقام معزولة حتى لا ينقلب ترتيبها في الجملة.",
            },
            {
              icon: "timer" as const,
              title: "أسبوعك أنت",
              text: "تختار يوم بداية الأسبوع من إعداداتك، فيُحسب عليه الملخص ويصل عليه موعد المراجعة.",
            },
            {
              icon: "chartColumn" as const,
              title: "تقويم واحد للجميع",
              text: "كل التواريخ تُحسب على توقيت واحد، فلا يختلف «اليوم» بين شاشتك وشاشته.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className={`${styles.card} ${styles.changeCard} ${styles.reveal}`}
            >
              <span className={`${styles.ico} ${styles.icoLg}`}>
                <Ic name={item.icon} size={24} stroke={LIME} />
              </span>
              <h3 className={styles.cardTitle}>{item.title}</h3>
              <p className={`${styles.cardText} ${styles.changeText}`}>
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ═══ 10 · How it works ═══ */}
      <section id="how" className={styles.cloud}>
        <div className={`${styles.wrap} ${styles.section} ${styles.stack}`}>
          <div className={`${styles.head} ${styles.reveal}`}>
            <span className={styles.eyebrow}>08 · HOW IT WORKS</span>
            <h2 className={styles.h2}>من لا شيء إلى أول يوم مسجَّل</h2>
            <p className={styles.lede}>
              أربع خطوات، دون ملفات ولا رسائل متفرقة.
            </p>
          </div>
          <div className={styles.gridSteps}>
            {steps.map((step, i) => {
              const last = i === steps.length - 1;
              return (
                <div
                  key={step.n}
                  className={`${styles.step} ${styles.reveal} ${
                    last ? `${styles.stepLast} ${styles.dark}` : ""
                  }`}
                >
                  <span
                    className={`${styles.stepNum} ${last ? styles.stepNumLast : ""} ${styles.ltr}`}
                  >
                    {step.n}
                  </span>
                  <h3 className={styles.stepTitle}>{step.title}</h3>
                  <p className={styles.stepText}>{step.text}</p>
                </div>
              );
            })}
          </div>
          <div className={styles.headCenter}>
            <a className={`${styles.btn} ${styles.btnLime}`} href="#start">
              اطلب حسابك
              <Ic name="arrowLeft" stroke={NAVY} className={styles.arrow} />
            </a>
          </div>
        </div>
      </section>

      {/* ═══ 11 · Plans ═══ */}
      <section
        id="plans"
        className={`${styles.wrap} ${styles.section} ${styles.stack}`}
      >
        <div className={`${styles.head} ${styles.headCenter} ${styles.reveal}`}>
          <span className={styles.eyebrow}>09 · PLANS</span>
          <h2 className={styles.h2}>الباقات</h2>
          <p className={styles.lede}>
            الاشتراك على المدرب وحده؛ متدربك لا يدفع ولا ينزّل شيئًا. والأسعار
            أدناه مبدئية ولم تُفعَّل بعد: لا فوترة في المنصة اليوم، ولا حدّ لعدد
            متدربيك. نثبّت سعر الإطلاق لمن يطلب حسابه الآن.
          </p>
        </div>
        <div className={styles.gridPlans}>
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`${styles.reveal} ${
                plan.picked
                  ? `${styles.planPro} ${styles.dark}`
                  : styles.planCard
              }`}
            >
              {plan.picked && (
                <div aria-hidden="true" className={styles.planRing} />
              )}
              <div className={styles.planId}>
                <span className={`${styles.planName} ${styles.ltrEnd}`}>
                  {plan.name}
                </span>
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
              <a
                className={`${styles.btnFull} ${styles.btnPlan}`}
                href="#start"
              >
                احجز سعر الإطلاق
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* ═══ 12 · FAQ ═══ */}
      <section id="faq" className={styles.cloud}>
        <div className={styles.faqInner}>
          <div className={`${styles.faqHead} ${styles.reveal}`}>
            <span className={styles.eyebrow}>10 · FAQ</span>
            <h2 className={styles.h2}>أسئلة تتكرر</h2>
            <p className={styles.lede}>
              ما يسأله المدربون قبل أن يضيفوا أول متدرب.
            </p>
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

      {/* ═══ 13 · Where we are now ═══ */}
      <section
        id="status"
        className={`${styles.wrap} ${styles.section} ${styles.stack40}`}
      >
        <div className={`${styles.head} ${styles.reveal}`}>
          <span className={styles.eyebrow}>11 · STATUS</span>
          <h2 className={styles.h2}>أين نحن الآن</h2>
          <p className={styles.lede}>
            ترين مي منصة جديدة، وهذه أول دفعة من المدربين. نقولها قبل أن تسأل.
          </p>
        </div>
        <div className={`${styles.statusGrid} ${styles.reveal}`}>
          <div>
            <p className={styles.statusTitle}>يعمل اليوم</p>
            <ul className={styles.statusList}>
              {worksToday.map((item) => (
                <li key={item} className={styles.statusItem}>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className={styles.statusTitle}>لم يُبنَ بعد</p>
            <ul className={styles.statusList}>
              {notYet.map((item) => (
                <li key={item} className={styles.statusItem}>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ═══ 14 · CTA + the form ═══ */}
      <section id="start" className={styles.ctaSection}>
        <div className={`${styles.ctaBand} ${styles.reveal} ${styles.dark}`}>
          <div
            aria-hidden="true"
            className={`${styles.ctaRing} ${styles.spin}`}
          />
          <div aria-hidden="true" className={styles.ctaRing2} />
          <div className={styles.ctaGrid}>
            <div className={styles.ctaCopy}>
              <h2 className={styles.ctaTitle}>أول متدرب في ربع ساعة</h2>
              <p className={styles.ctaText}>
                أنشئ حسابه، طبّق عليه جدولًا جاهزًا، وحدّد أهدافه الغذائية. هو
                يفتح الرابط من جواله ويبدأ التسجيل من أول يوم.
              </p>
              <p className={styles.ctaText}>
                الوصول المبكر مفتوح لعدد محدود من المدربين. نرد على واتساب خلال
                يوم عمل.
              </p>
            </div>
            <div className={styles.formPanel}>
              <RequestAccess />
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 15 · Footer ═══ */}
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
              <span className={styles.footerTag}>
                منصة إدارة التدريب الشخصي · عربي بالكامل
              </span>
            </div>
            <nav className={styles.footerNav} aria-label="روابط المنتج">
              <span className={styles.footerNavTitle}>المنتج</span>
              <a href="#roster">لوحة المدرب</a>
              <a href="#progress">المتابعة</a>
              <a href="#app">تطبيق المتدرب</a>
              <a href="#plans">الباقات</a>
            </nav>
            <nav className={styles.footerNav} aria-label="روابط الحساب">
              <span className={styles.footerNavTitle}>الحساب</span>
              <a href="#start">اطلب حسابك</a>
              <Link href="/login">تسجيل دخول</Link>
              <a href="#faq">الأسئلة الشائعة</a>
              <a href="#status">أين نحن الآن</a>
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
