import { Role } from '@wizzapp/shared';
import type { ReactNode } from 'react';
import { RoleGate } from '@/components/shell/RoleGate';
import { TrainerShell } from '@/components/shell/TrainerShell';

export default function TrainerLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGate role={Role.Trainer}>
      <TrainerShell>{children}</TrainerShell>
    </RoleGate>
  );
}
