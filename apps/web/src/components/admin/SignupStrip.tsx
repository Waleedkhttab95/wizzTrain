import type { AdminSignupPoint } from "@wizzapp/shared";
import { Num } from "@/components/ui/Num";
import { shortDate } from "@/lib/format";
import { palette, sectionDot } from "@/lib/palette";

/**
 * New accounts per week, as a pair of stacked bars.
 *
 * Drawn in CSS rather than with a charting library — the app has none, and
 * eight weeks of two numbers does not justify adding one. Heights are relative
 * to the busiest week in the window, which is the only honest baseline when
 * the absolute numbers are small: scaling to a fixed ceiling would draw a week
 * with three signups as nothing at all.
 *
 * Every figure is also in the table below it, so the bars are a shape to scan
 * and never the only way to read the data.
 */
export function SignupStrip({ points }: { points: AdminSignupPoint[] }) {
  const peak = Math.max(
    1,
    ...points.map((point) => point.coaches + point.trainees),
  );
  const total = points.reduce(
    (sum, point) => sum + point.coaches + point.trainees,
    0,
  );

  return (
    <section className="flex flex-col gap-4 rounded-[16px] border border-line-soft bg-surface p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-[family-name:var(--font-display)] text-[20px] font-bold">
          حسابات جديدة بالأسابيع
        </h2>
        <div className="flex items-center gap-4 text-[12.5px] text-text-faint">
          <span className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-full"
              style={{ background: palette.accent }}
            />
            مدربون
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-full"
              style={{ background: sectionDot.violet }}
            />
            متدربون
          </span>
        </div>
      </div>

      {total === 0 ? (
        <p className="py-6 text-center text-[14px] text-text-muted">
          لا توجد حسابات جديدة خلال الأسابيع الثمانية الماضية.
        </p>
      ) : (
        <>
          <div className="flex items-end gap-2" role="presentation">
            {points.map((point) => {
              const sum = point.coaches + point.trainees;
              return (
                <div
                  key={point.weekStart}
                  className="flex min-w-0 flex-1 flex-col items-center gap-2"
                >
                  <span className="text-[12px] font-semibold text-text-faint">
                    {sum > 0 ? <Num>{sum}</Num> : ""}
                  </span>
                  <div
                    className="flex w-full flex-col justify-end overflow-hidden rounded-t-[6px]"
                    style={{ height: 120 }}
                  >
                    <div
                      style={{
                        height: `${(point.coaches / peak) * 100}%`,
                        background: palette.accent,
                      }}
                    />
                    <div
                      style={{
                        height: `${(point.trainees / peak) * 100}%`,
                        background: sectionDot.violet,
                      }}
                    />
                  </div>
                  <span className="text-[11.5px] whitespace-nowrap text-text-faint">
                    {shortDate(point.weekStart)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* The same figures as text. The bars are a shape, not the data. */}
          <table className="w-full text-[13px]">
            <caption className="sr-only">حسابات جديدة لكل أسبوع</caption>
            <thead>
              <tr className="text-text-faint">
                <th scope="col" className="py-1.5 text-start font-semibold">
                  بداية الأسبوع
                </th>
                <th scope="col" className="py-1.5 text-start font-semibold">
                  مدربون
                </th>
                <th scope="col" className="py-1.5 text-start font-semibold">
                  متدربون
                </th>
              </tr>
            </thead>
            <tbody>
              {points
                .filter((point) => point.coaches + point.trainees > 0)
                .map((point) => (
                  <tr
                    key={point.weekStart}
                    className="border-t border-line-soft"
                  >
                    <td className="py-1.5">{shortDate(point.weekStart)}</td>
                    <td className="py-1.5">
                      <Num>{point.coaches}</Num>
                    </td>
                    <td className="py-1.5">
                      <Num>{point.trainees}</Num>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
