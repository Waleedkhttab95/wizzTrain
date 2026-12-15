'use client';

import { ApiRoutes, type ClientProfile } from '@wizzapp/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { ErrorNote } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { GhostPill, PillField, PillTextArea, PrimaryPill } from '@/components/ui/PillField';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api';
import { nameError, phoneError, rangeError } from '@/lib/clientForm';

const KEYS = [
  'name',
  'phone',
  'heightCm',
  'age',
  'startWeightKg',
  'goalWeightKg',
  'startDate',
  'goalNote',
] as const;
type Key = (typeof KEYS)[number];
type Form = Record<Key, string>;

const NUMERIC = new Set<Key>(['heightCm', 'age', 'startWeightKg', 'goalWeightKg']);

function toForm(client: ClientProfile): Form {
  return Object.fromEntries(KEYS.map((key) => [key, String(client[key] ?? '')])) as Form;
}

/**
 * Corrects what was entered when the client was added. The email is shown but
 * not editable: it is their sign-in, and the API leaves it alone on purpose.
 */
export function EditClientDialog({
  open,
  client,
  onClose,
  onSaved,
}: {
  open: boolean;
  client: ClientProfile;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { notify } = useToast();
  const [form, setForm] = useState<Form>(() => toForm(client));
  const [errors, setErrors] = useState<Partial<Form>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(toForm(client));
    setErrors({});
    setError(null);
  }, [open, client]);

  const field = (key: Key) => ({
    value: form[key],
    error: errors[key],
    onChange: (event: { target: { value: string } }) => {
      const { value } = event.target;
      setForm((current) => ({ ...current, [key]: value }));
      setErrors((current) => ({ ...current, [key]: undefined }));
    },
  });

  async function onSubmit(event: FormEvent) {
    event.preventDefault();

    const found: Partial<Form> = {
      name: nameError(form.name),
      phone: phoneError(form.phone),
      heightCm: rangeError(form.heightCm, 50, 260, 'الطول'),
      age: rangeError(form.age, 10, 100, 'العمر'),
      startWeightKg: rangeError(form.startWeightKg, 30, 300, 'وزن البداية'),
      goalWeightKg: rangeError(form.goalWeightKg, 30, 300, 'هدف الوزن'),
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;

    // Only what changed, and an emptied field goes up as null so it is cleared
    // rather than left as it was.
    const before = toForm(client);
    const body: Partial<Record<Key, string | number | null>> = {};
    for (const key of KEYS) {
      const value = form[key].trim();
      if (value === before[key].trim()) continue;
      body[key] = value === '' ? null : NUMERIC.has(key) ? Number(value) : value;
    }
    if (Object.keys(body).length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await api.patch(ApiRoutes.clients.byId(client.id), body);
      notify('تم حفظ بيانات المتدرب');
      onClose();
      onSaved();
    } catch (caught) {
      setError(
        caught instanceof ApiError ? (caught.fieldMessages[0] ?? caught.message) : 'تعذّر الحفظ',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="تعديل بيانات المتدرب">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {error && <ErrorNote message={error} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <PillField label="الاسم الكامل" autoComplete="off" {...field('name')} />
          <PillField label="رقم التواصل" type="tel" latin autoComplete="off" {...field('phone')} />
          <PillField label="الطول (سم)" type="number" inputMode="decimal" step="any" {...field('heightCm')} />
          <PillField label="العمر" type="number" inputMode="numeric" {...field('age')} />
          <PillField label="وزن البداية (كجم)" type="number" inputMode="decimal" step="0.1" {...field('startWeightKg')} />
          <PillField label="هدف الوزن (كجم)" type="number" inputMode="decimal" step="0.1" {...field('goalWeightKg')} />
          <PillField label="تاريخ بداية البرنامج" type="date" {...field('startDate')} />
        </div>
        <PillTextArea
          label="ملاحظة الهدف"
          rows={3}
          hint="تظهر للمتدرب في صفحته الرئيسية."
          {...field('goalNote')}
        />
        <p className="text-[12.5px] text-text-faint">
          البريد <span dir="ltr">{client.email}</span> هو حساب دخول المتدرب، ولا يتغيّر من هنا.
        </p>
        <div className="flex justify-end gap-2.5">
          <GhostPill type="button" onClick={onClose} disabled={saving}>
            إلغاء
          </GhostPill>
          <PrimaryPill type="submit" disabled={saving}>
            {saving ? 'جارٍ الحفظ…' : 'حفظ'}
          </PrimaryPill>
        </div>
      </form>
    </Modal>
  );
}
