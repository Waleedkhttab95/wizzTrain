'use client';

import type { ClientProfile } from '@wizzapp/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ClientCheckIns } from '@/components/trainer/ClientCheckIns';
import { ClientCheckInResults } from '@/components/trainer/ClientCheckInResults';
import { ClientDailyFields } from '@/components/trainer/ClientDailyFields';
import { ProfileHero } from '@/components/trainer/ProfileHero';
import { ProfileLogs } from '@/components/trainer/ProfileLogs';
import { ProfileProgram } from '@/components/trainer/ProfileProgram';
import { ProfileWorkouts } from '@/components/trainer/ProfileWorkouts';
import { cn } from '@/components/ui/cn';
import { ErrorNote, Loading } from '@/components/ui/Feedback';
import { api } from '@/lib/api';
import { useApi } from '@/lib/useApi';

const TABS = [
  { id: 'program', label: 'البرنامج والتغذية' },
  { id: 'checkins', label: 'المتابعة' },
  { id: 'workouts', label: 'نتائج التمارين' },
  { id: 'logs', label: 'السجل اليومي' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function ClientProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<TabId>('program');

  const profile = useApi<ClientProfile>(
    (signal) => api.get<ClientProfile>(`/clients/${id}`, undefined, signal),
    [id],
  );

  return (
    <div className="flex max-w-[1060px] flex-col gap-[22px]">
      <Link
        href="/trainer"
        className="flex min-h-11 w-fit items-center text-[14px] font-semibold text-text-muted transition-colors hover:text-accent-pressed"
      >
        ← رجوع للمتدربين
      </Link>

      {profile.loading ? (
        <Loading />
      ) : profile.error || !profile.data ? (
        <ErrorNote
          message={profile.error?.message ?? 'تعذّر تحميل بيانات المتدرب'}
          onRetry={profile.reload}
        />
      ) : (
        <>
          <ProfileHero client={profile.data} onChanged={profile.reload} />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              className="flex gap-1 self-start rounded-full bg-surface-alt p-[5px] sm:gap-2"
            >
              {TABS.map((option) => {
                const on = tab === option.id;
                return (
                  <button
                    key={option.id}
                    role="tab"
                    aria-selected={on}
                    onClick={() => setTab(option.id)}
                    className={cn(
                      'min-h-11 rounded-full px-3 text-[13px] font-semibold whitespace-nowrap transition-colors duration-150 sm:px-5 sm:text-[14.5px]',
                      on ? 'bg-accent text-accent-ink' : 'text-text-muted hover:text-text',
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <Link
              href={`/trainer/weekly?client=${profile.data.id}`}
              className="flex h-12 items-center rounded-full border border-border px-5 text-[14.5px] font-semibold transition-colors hover:bg-surface-alt"
            >
              الملخص الأسبوعي
            </Link>
          </div>

          <div key={tab} className="rise">
            {tab === 'program' ? (
              <ProfileProgram client={profile.data} />
            ) : tab === 'checkins' ? (
              /* Everything this trainee is asked, and everything they have
                 answered, on one screen. The daily fields and the check-ins
                 sit together because they are one decision — what this
                 person reports — split only by how often it is reported. */
              <div className="flex flex-col gap-6">
                <ClientDailyFields clientId={profile.data.id} />
                <div className="rounded-[16px] bg-surface p-5">
                  <ClientCheckIns clientId={profile.data.id} />
                </div>
                <ClientCheckInResults clientId={profile.data.id} />
              </div>
            ) : tab === 'workouts' ? (
              <ProfileWorkouts clientId={profile.data.id} />
            ) : (
              <ProfileLogs clientId={profile.data.id} />
            )}
          </div>
        </>
      )}
    </div>
  );
}
