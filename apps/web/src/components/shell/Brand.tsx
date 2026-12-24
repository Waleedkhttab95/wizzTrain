import Image from 'next/image';
import { cn } from '@/components/ui/cn';

/**
 * The Trainmee lock-up, from the brand files rather than drawn in CSS.
 *
 * The logo rules set two floors: the full lock-up is never shown below 140px
 * wide, and the "ee" mark never below 24px. `size` is the mark's height, so
 * anything that would put the wordmark under the floor gets the mark alone —
 * which is what the mobile header and other tight spots want anyway.
 *
 * Both files are the dark-background cuts, which is what the whole app is
 * now: ink and navy end to end. The light-background pair stays in
 * `public/brand/` for anything printed or placed on white — a PDF, an
 * email — and must never be put on one of these screens.
 */
export function Brand({
  size = 40,
  className,
  markOnly = false,
}: {
  size?: number;
  className?: string;
  markOnly?: boolean;
}) {
  /* 640 × 152 and 256 × 139 are the files' own dimensions. */
  const logoWidth = Math.round((size * 640) / 152);

  if (markOnly || logoWidth < 140) {
    return (
      <Image
        src="/brand/icon-dark.png"
        alt="ترين مي"
        width={256}
        height={143}
        className={cn('w-auto', className)}
        style={{ height: Math.max(size, 24) }}
        priority
      />
    );
  }

  return (
    <Image
      src="/brand/logo-dark.png"
      alt="ترين مي"
      width={640}
      height={152}
      className={cn('h-auto', className)}
      style={{ width: logoWidth }}
      priority
    />
  );
}
