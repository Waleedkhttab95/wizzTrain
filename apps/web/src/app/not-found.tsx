import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="flex flex-col items-center gap-4">
        <p className="stat-num text-[64px] text-accent-pressed">404</p>
        <h1 className="text-[19px] font-bold">الصفحة غير موجودة</h1>
        <Link
          href="/"
          className="flex min-h-11 items-center rounded-full border border-line bg-surface-alt px-5 text-[14px] font-semibold transition-colors hover:bg-surface-3"
        >
          العودة للرئيسية
        </Link>
      </div>
    </main>
  );
}
