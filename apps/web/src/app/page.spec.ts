import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The front door has two states now, and the one that matters most is the one
 * nobody is looking at: turning the landing page back on. A flag that hides a
 * page and then cannot un-hide it has deleted the page, so both directions
 * are pinned here.
 *
 * `redirect` and the landing component are stubbed. The real `redirect` needs
 * a request context, and the real `Landing` pulls in next/image and a CSS
 * module — neither of which this suite has, by design. Nothing is rendered:
 * the page function is called and its answer inspected, so the node-only,
 * one-dependency rule this project's vitest config states still holds.
 */
const redirect = vi.fn((path: string) => {
  throw new Error(`redirected to ${path}`);
});

function Landing() {
  return null;
}

vi.mock('next/navigation', () => ({ redirect }));
vi.mock('@/components/marketing/Landing', () => ({ Landing }));

const SAVED = process.env.LANDING_ENABLED;

function setFlag(value: string | undefined) {
  if (value === undefined) delete process.env.LANDING_ENABLED;
  else process.env.LANDING_ENABLED = value;
  // The flag is read at module scope, so the module has to be re-evaluated.
  vi.resetModules();
}

beforeEach(() => {
  redirect.mockClear();
});

afterEach(() => {
  setFlag(SAVED);
});

describe('the root route', () => {
  it('sends an unannounced visitor to the sign-in form while the landing is off', async () => {
    setFlag(undefined);
    const Home = (await import('./page')).default;

    expect(() => Home()).toThrow();
    expect(redirect).toHaveBeenCalledWith('/login');
  });

  it('shows the landing page once someone deliberately enables it', async () => {
    setFlag('true');
    const Home = (await import('./page')).default;

    expect(Home()).toMatchObject({ type: Landing });
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each(['false', 'TRUE', '1', 'yes', ''])(
    'treats %o as off, so only an exact "true" opens the door',
    async (value) => {
      setFlag(value);
      const Home = (await import('./page')).default;

      expect(() => Home()).toThrow();
      expect(redirect).toHaveBeenCalledWith('/login');
    },
  );
});

describe('robots.txt', () => {
  async function rules(landing: string | undefined, indexable: string | undefined) {
    const savedIndexable = process.env.SITE_INDEXABLE;
    if (indexable === undefined) delete process.env.SITE_INDEXABLE;
    else process.env.SITE_INDEXABLE = indexable;
    setFlag(landing);

    try {
      return (await import('./robots')).default().rules;
    } finally {
      if (savedIndexable === undefined) delete process.env.SITE_INDEXABLE;
      else process.env.SITE_INDEXABLE = savedIndexable;
    }
  }

  it('blocks everything while the landing page is hidden, even if indexing is on', async () => {
    expect(await rules(undefined, 'true')).toEqual({ userAgent: '*', disallow: '/' });
  });

  it('blocks everything while indexing is off, even with the landing page up', async () => {
    expect(await rules('true', undefined)).toEqual({ userAgent: '*', disallow: '/' });
  });

  it('blocks everything when both are off', async () => {
    expect(await rules(undefined, undefined)).toEqual({ userAgent: '*', disallow: '/' });
  });

  it('opens the landing page, and only that, when both are deliberately on', async () => {
    const opened = await rules('true', 'true');

    expect(opened).toMatchObject({ userAgent: '*', allow: '/' });
    // The signed-in half of the app stays out of the results either way.
    expect(opened).toHaveProperty('disallow', [
      '/trainer/',
      '/client/',
      '/admin/',
      '/coach-setup/',
      '/login',
      '/invite/',
    ]);
  });
});
