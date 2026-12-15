'use client';

import { ClientPicker } from '@/components/trainer/ClientPicker';

/** The sidebar's "ملف المتدرب": choose whose profile to open. */
export default function ClientsIndex() {
  return (
    <div className="flex max-w-[1060px] flex-col gap-5">
      <h1 className="font-[family-name:var(--font-display)] text-[36px] font-bold">ملف المتدرب</h1>
      <ClientPicker hrefFor={(id) => `/trainer/clients/${id}`} />
    </div>
  );
}
