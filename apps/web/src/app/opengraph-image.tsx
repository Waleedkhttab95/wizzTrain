import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * The link preview.
 *
 * In this market the page will be pasted into WhatsApp far more often than it
 * will be found in Google, so this image is the first impression for most
 * people who ever see the product — and there was none at all, which means a
 * grey text-only card.
 *
 * Drawn here rather than shipped as a flat file so it stays in step with the
 * page: navy ground, lime rationed to the mark and the day strip, and the
 * six-of-seven week the hero card leads with. Nothing on it is a claim. There
 * are no figures, no counts and no logos — only the product's own shape — so
 * there is nothing here that can turn out to be untrue.
 *
 * The typeface is the one Arabic face with a path on disk in this repository.
 * The brand face is Tajawal, which arrives through next/font at build time
 * and is never written somewhere this file could read it; matching it here
 * means vendoring the .ttf, which is a one-line change when someone wants it.
 */
export const alt = 'ترين مي — متدربوك في شاشة واحدة، لا في ثلاثين محادثة';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const display = await readFile(join(process.cwd(), 'src/fonts/Brando-Arabic-Bold.otf'));

const NAVY = '#0B1033';
const LIME = '#C6FF00';

/**
 * satori breaks a string at every ASCII space and lays the pieces out as
 * separate flex items, which spreads a sentence across the full width of its
 * line — Arabic worst of all, because the words are short. A non-breaking
 * space leaves it one unbroken run, correctly shaped and correctly ordered.
 *
 * Nothing is lost by it: every line below is sized to fit as it is, so there
 * is no wrap to keep a break opportunity for.
 */
const run = (text: string) => text.replace(/ /g, ' ');

/** One line of Arabic: a single run, reading right to left. */
const line = { display: 'flex', direction: 'rtl' } as const;

/** Six of the seven days logged, the fourth missed — as on the page itself. */
const WEEK = [true, true, true, false, true, true, true];

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          background: NAVY,
          padding: '64px 72px',
          fontFamily: 'Brando',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, direction: 'rtl' }}>
          {/* The lime mark, drawn rather than loaded: no runtime dependency
              on a file in /public, and it is the one shape the brand owns. */}
          <div
            style={{ display: 'flex', width: 52, height: 52, borderRadius: 999, background: LIME }}
          />
          <div style={{ ...line, fontSize: 32, color: 'rgba(255,255,255,0.72)' }}>
            {run('منصة عربية للمدرب الشخصي')}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 28 }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              fontSize: 74,
              lineHeight: 1.3,
              color: '#FFFFFF',
            }}
          >
            <div style={line}>{run('متدربوك في شاشة واحدة،')}</div>
            <div style={{ ...line, color: LIME }}>{run('لا في ثلاثين محادثة')}</div>
          </div>

          <div style={{ ...line, fontSize: 30, color: 'rgba(255,255,255,0.78)' }}>
            {run('البرنامج والتغذية والمتابعة في مكان واحد، بالعربية')}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            width: '100%',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {/* The day strip — the page's own motif, and the one picture that
              says "seven days, six of them logged" without a sentence. */}
          <div style={{ display: 'flex', gap: 12 }}>
            {WEEK.map((logged, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: logged ? LIME : 'transparent',
                  border: logged ? 'none' : '3px solid rgba(255,255,255,0.28)',
                }}
              />
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              fontSize: 30,
              color: 'rgba(255,255,255,0.58)',
              letterSpacing: 3,
            }}
          >
            trainmee
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: 'Brando', data: display, style: 'normal', weight: 700 }],
    },
  );
}
