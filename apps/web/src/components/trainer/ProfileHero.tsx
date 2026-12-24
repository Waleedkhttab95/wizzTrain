'use client';

import { ApiRoutes, type ClientProfile } from '@wizzapp/shared';
import { useState } from 'react';
import { Num } from '@/components/ui/Num';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api';
import { decimal, initials, longDate } from '@/lib/format';
import { EditClientDialog } from './EditClientDialog';
import { InvitePanel } from './InvitePanel';
import { ResetClientPasswordDialog } from './ResetClientPasswordDialog';
import { avatarColor, lastLogLabel } from './clientStatus';

/**
 * The band at the top of a client's profile: who they are, when they started,
 * and the three figures the trainer checks first.
 */
export function ProfileHero({
  client,
  onChanged,
}: {
  client: ClientProfile;
  onChanged?: () => void;
}) {
  const { notify } = useToast();
  // Their latest logged weight, falling back to what the trainer recorded at
  // sign-up so the tile is never blank for a client who hasn't logged yet.
  const current = client.latestWeightKg ?? client.startWeightKg;
  const [resetOpen, setResetOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const archived = client.archivedAt !== null;
  // Held here, not refetched: the raw link exists only in this response.
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const invited = client.inviteStatus === 'INVITED' && !archived;

  async function renewInvite() {
    setBusy(true);
    try {
      const { inviteUrl: url } = await api.post<{ inviteUrl: string }>(
        ApiRoutes.clients.invite(client.id),
      );
      setInviteUrl(url);
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'تعذّر إنشاء الرابط', 'bad');
    } finally {
      setBusy(false);
    }
  }

  async function toggleArchive() {
    if (
      !archived &&
      !window.confirm(
        `أرشفة «${client.name}»؟ لن يستطيع الدخول إلى التطبيق بعدها، وسجلّه يبقى محفوظًا ويمكنك إرجاعه متى شئت.`,
      )
    ) {
      return;
    }
    const route = ApiRoutes.clients.archive(client.id);
    setBusy(true);
    try {
      if (archived) {
        await api.del(route);
        notify('أُعيد المتدرب إلى اللوحة');
      } else {
        await api.post<void>(route);
        notify('تمت أرشفة المتدرب');
      }
      onChanged?.();
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'تعذّر تنفيذ الطلب', 'bad');
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="flex flex-wrap items-center gap-[22px] rounded-[16px] bg-surface-alt p-[26px]">
      {archived && (
        <p className="w-full rounded-[12px] border border-line bg-surface px-4 py-3 text-[13.5px] leading-relaxed text-text-muted">
          هذا المتدرب مؤرشف. سجلّه محفوظ كاملًا، لكنه خارج اللوحة والإحصاءات ولا يستطيع
          الدخول إلى التطبيق.
        </p>
      )}
      <div
        className="grid size-21 flex-none place-items-center rounded-full text-[26px] font-bold text-accent-ink"
        style={{ background: avatarColor(client.id) }}
      >
        {initials(client.name)}
      </div>

      <div className="min-w-[200px] flex-1">
        <h1 className="font-[family-name:var(--font-display)] text-[34px] leading-[1.15] font-bold">
          {client.name}
        </h1>
        <p className="text-[14px] text-text-muted">
          {client.startDate ? <>بدأ البرنامج {longDate(client.startDate)}</> : 'لم يُحدَّد تاريخ البدء'}
          {' · '}
          آخر تسجيل {lastLogLabel(client.lastLogDate)}
        </p>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13.5px]">
          <a href={`mailto:${client.email}`} dir="ltr" className="text-text-muted hover:underline">
            {client.email}
          </a>
          {client.phone && (
            <a
              href={`tel:${client.phone.replace(/[^+0-9]/g, '')}`}
              dir="ltr"
              className="font-semibold hover:underline"
            >
              {client.phone}
            </a>
          )}
        </p>
        {client.goalNote && (
          <p className="mt-2 max-w-[60ch] text-[14px] leading-relaxed whitespace-pre-line text-text-2">
            <span className="font-semibold">الهدف:</span> {client.goalNote}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="min-h-11 rounded-full border border-border bg-surface px-4 text-[13px] font-semibold transition-colors hover:bg-accent-tint-2 md:min-h-9"
          >
            تعديل البيانات
          </button>
          <button
            type="button"
            onClick={() => setResetOpen(true)}
            className="min-h-11 rounded-full border border-border bg-surface px-4 text-[13px] font-semibold transition-colors hover:bg-accent-tint-2 md:min-h-9"
          >
            تعيين كلمة مرور جديدة
          </button>
          <button
            type="button"
            onClick={toggleArchive}
            disabled={busy}
            className="min-h-11 rounded-full border border-border bg-surface px-4 text-[13px] font-semibold transition-colors hover:bg-accent-tint-2 md:min-h-9 disabled:opacity-50"
          >
            {archived ? 'إرجاع للوحة المتدربين' : 'أرشفة المتدرب'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Tile label="الطول" value={client.heightCm ? `${decimal(client.heightCm)} سم` : '—'} />
        <Tile label="العمر" value={client.age ? `${client.age} سنة` : '—'} />
        <WeightTile current={current} goal={client.goalWeightKg} />
      </div>

      {invited &&
        (inviteUrl ? (
          <InvitePanel url={inviteUrl} className="w-full" />
        ) : (
          <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line bg-surface px-4 py-3">
            <p className="min-w-[220px] flex-1 text-[13.5px] leading-relaxed text-text-muted">
              <strong className="font-bold text-text">لم يفعّل حسابه بعد.</strong> أنشئ رابط دعوة
              جديدًا وأرسله له — الرابط السابق يتوقف مباشرة.
            </p>
            <button
              type="button"
              onClick={renewInvite}
              disabled={busy}
              className="h-11 rounded-full bg-accent px-5 text-[14px] font-bold text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-50"
            >
              رابط دعوة جديد
            </button>
          </div>
        ))}

      <EditClientDialog
        open={editOpen}
        client={client}
        onClose={() => setEditOpen(false)}
        onSaved={() => onChanged?.()}
      />

      <ResetClientPasswordDialog
        open={resetOpen}
        clientId={client.id}
        clientName={client.name}
        onClose={() => setResetOpen(false)}
      />
    </header>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-24 rounded-[12px] bg-surface px-[18px] py-3">
      <p className="text-[12.5px] font-semibold text-text-muted">{label}</p>
      <p className="font-[family-name:var(--font-display)] text-[22px] font-bold">{value}</p>
    </div>
  );
}

/** "92 → 82" on the orange tint — isolated so the arrow doesn't flip in RTL. */
function WeightTile({ current, goal }: { current: number | null; goal: number | null }) {
  return (
    <div className="min-w-[150px] rounded-[12px] bg-accent-tint px-[18px] py-3">
      <p className="text-[12.5px] font-semibold text-accent-pressed">الوزن · الهدف</p>
      <Num className="font-[family-name:var(--font-display)] text-[22px] font-bold text-accent-tint-ink">
        {current === null && goal === null
          ? '—'
          : `${current === null ? '—' : decimal(current)} → ${goal === null ? '—' : decimal(goal)}`}
      </Num>
    </div>
  );
}
