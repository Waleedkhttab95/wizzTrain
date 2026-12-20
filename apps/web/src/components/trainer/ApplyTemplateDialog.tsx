'use client';

import { ApiRoutes, type ClientSummary, type ProgramTemplateSummary } from '@wizzapp/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ErrorNote, Loading } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { GhostPill, PillField, PrimaryPill } from '@/components/ui/PillField';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api';
import { todayIso } from '@/lib/format';
import { useApi } from '@/lib/useApi';

/**
 * Copies a template onto a client as a new draft. Mount it only while open, so
 * every opening starts clean.
 *
 * Nothing the client is following is touched: the copy is a draft, and their
 * current programme stays live until the trainer publishes this one.
 */
export function ApplyTemplateDialog({
  template,
  onClose,
}: {
  template: ProgramTemplateSummary;
  onClose: () => void;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const clients = useApi<ClientSummary[]>(
    (signal) => api.get<ClientSummary[]>(ApiRoutes.clients.list, undefined, signal),
    [],
  );

  const [clientId, setClientId] = useState('');
  const [title, setTitle] = useState(template.title);
  const [startDate, setStartDate] = useState(todayIso());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const missing = !clientId
      ? 'اختر المتدرب'
      : title.trim().length < 2
        ? 'عنوان البرنامج مطلوب'
        : !startDate
          ? 'تاريخ البداية مطلوب'
          : null;
    setError(missing);
    if (missing) return;

    setSaving(true);
    try {
      await api.post(ApiRoutes.clients.programs(clientId), {
        title: title.trim(),
        startDate,
        templateId: template.id,
      });
      notify('تم إنشاء المسودة — راجعها ثم انشرها');
      router.push(`/trainer/program?client=${clientId}`);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? (caught.fieldMessages[0] ?? caught.message)
          : 'تعذّر تطبيق الجدول',
      );
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={`تطبيق «${template.title}»`}>
      {clients.loading ? (
        <Loading />
      ) : clients.error ? (
        <ErrorNote message={clients.error.message} onRetry={clients.reload} />
      ) : (clients.data ?? []).length === 0 ? (
        <div className="flex flex-col items-start gap-4">
          <p className="text-[14.5px] text-text-muted">لا متدربون لديك بعد.</p>
          <Link
            href="/trainer/add"
            className="flex h-12 items-center rounded-full bg-accent px-6 font-bold text-accent-ink transition-colors hover:bg-accent-hover"
          >
            إضافة أول متدرب
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          {error && <ErrorNote message={error} />}
          <label className="flex flex-col gap-[7px] text-[14px] font-semibold">
            المتدرب
            <select
              value={clientId}
              onChange={(event) => setClientId(event.target.value)}
              className="h-12 rounded-full border border-border bg-input-bg px-[18px] text-[15px] font-normal transition-colors focus:border-accent-pressed focus:outline-none"
            >
              <option value="">اختر المتدرب…</option>
              {clients.data!.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
          </label>
          <PillField
            label="عنوان البرنامج"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <PillField
            label="تاريخ البداية"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
          <p className="text-[13px] leading-relaxed text-text-muted">
            يُنشأ البرنامج كمسودة. وإن كان للمتدرب برنامج منشور، يبقى هو الظاهر له إلى أن تنشر هذا.
          </p>
          <div className="flex justify-end gap-2.5">
            <GhostPill type="button" onClick={onClose} disabled={saving}>
              إلغاء
            </GhostPill>
            <PrimaryPill type="submit" disabled={saving}>
              {saving ? 'جارٍ التطبيق…' : 'إنشاء المسودة'}
            </PrimaryPill>
          </div>
        </form>
      )}
    </Modal>
  );
}
