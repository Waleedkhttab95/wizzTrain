import { Role } from '@wizzapp/shared';
import type { ReactNode } from 'react';
import { ClientShell } from '@/components/shell/ClientShell';
import { RoleGate } from '@/components/shell/RoleGate';

export default function ClientLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGate role={Role.Client}>
      <ClientShell>{children}</ClientShell>
    </RoleGate>
  );
}
