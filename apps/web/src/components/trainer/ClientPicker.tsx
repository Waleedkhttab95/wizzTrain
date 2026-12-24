'use client';

import type { ClientSummary } from '@wizzapp/shared';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState, ErrorNote, Loading } from '@/components/ui/Feedback';
import { api } from '@/lib/api';
import { initials } from '@/lib/format';
import { useApi } from '@/lib/useApi';
import { avatarColor, lastLogLabel } from './clientStatus';

/**
 * "Which client?" — what a per-client screen shows when it is opened from the
 * sidebar rather than from a profile. Picking one carries straight on to the
 * screen the trainer asked for.
 */
export function ClientPicker({ hrefFor }: { hrefFor: (clientId: string) => string }) {
  const [query, setQuery] = useState('');
  const clients = useApi<ClientSummary[]>(
    (signal) => api.get<ClientSummary[]>('/clients', undefined, signal),
    [],
  );

  if (clients.loading) return <Loading />;
  if (clients.error) return <ErrorNote message={clients.error.message} onRetry={clients.reload} />;

  const all = clients.data ?? [];
  if (all.length === 0) {
    return (
      <EmptyState
        title="لا يوجد متدربون بعد"
        body="أضف أول متدرب، ثم يمكنك فتح هذه الشاشة له."
        action={
          <Link
            href="/trainer/add"
            className="flex h-[46px] items-center rounded-full bg-accent px-5 font-[family-name:var(--font-display)] text-[16px] font-bold text-accent-ink transition-colors hover:bg-accent-hover"
          >
            إضافة أول متدرب
          </Link>
        }
      />
    );
  }

  const term = query.trim().toLowerCase();
  const visible = all.filter((client) => client.name.toLowerCase().includes(term));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[15px] text-text-muted">اختر المتدرب</p>
      {all.length > 6 && (
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ابحث باسم المتدرب…"
          aria-label="ابحث باسم المتدرب"
          className="h-[46px] max-w-[420px] rounded-full border border-border bg-input-bg px-5 text-[15px] transition-colors focus:border-accent-pressed focus:outline-none"
        />
      )}
      {visible.length === 0 ? (
        <p className="py-8 text-[14px] text-text-muted">لا نتائج مطابقة.</p>
      ) : (
        <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(240px,1fr))]">
          {visible.map((client) => (
            <li key={client.id}>
              <Link
                href={hrefFor(client.id)}
                className="flex items-center gap-3 rounded-[14px] border border-line-soft bg-surface p-4 transition-colors hover:border-border hover:bg-accent-tint"
              >
                <span
                  aria-hidden="true"
                  className="grid size-11 flex-none place-items-center rounded-full text-[15px] font-bold text-accent-ink"
                  style={{ background: avatarColor(client.id) }}
                >
                  {initials(client.name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-bold">{client.name}</span>
                  <span className="block text-[12.5px] text-text-muted">
                    آخر تسجيل: {lastLogLabel(client.lastLogDate)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
