'use client';

import { ApiRoutes, type WorkoutProgramView } from '@wizzapp/shared';
import { useState, type FormEvent } from 'react';
import { ErrorNote } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { GhostPill, PillField, PrimaryPill } from '@/components/ui/PillField';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api';

/** Puts a copy of one client's programme on the shelf. Mount only while open. */
export function SaveAsTemplateDialog({
  program,
  onClose,
}: {
  program: WorkoutProgramView;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const [title, setTitle] = useState(program.title);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (title.trim().length < 2) {
      setError('اسم الجدول مطلوب');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.post(ApiRoutes.programs.saveAsTemplate(program.id), { title: title.trim() });
      notify('انحفظ في جداول التمارين');
      onClose();
    } catch (caught) {
      setError(
        caught instanceof ApiError ? (caught.fieldMessages[0] ?? caught.message) : 'تعذّر الحفظ',
      );
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="حفظ كجدول جاهز">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {error && <ErrorNote message={error} />}
        <PillField
          label="اسم الجدول"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <p className="text-[13px] leading-relaxed text-text-muted">
          تُنسخ الأيام والتمارين والفيديوهات والملاحظات. تسجيلات المتدرب لا تُنسخ.
        </p>
        <div className="flex justify-end gap-2.5">
          <GhostPill type="button" onClick={onClose} disabled={saving}>
            إلغاء
          </GhostPill>
          <PrimaryPill type="submit" disabled={saving}>
            {saving ? 'جارٍ الحفظ…' : 'حفظ الجدول'}
          </PrimaryPill>
        </div>
      </form>
    </Modal>
  );
}
