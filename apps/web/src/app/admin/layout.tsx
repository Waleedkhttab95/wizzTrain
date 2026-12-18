import { Role } from '@wizzapp/shared';
import type { ReactNode } from 'react';
import { AdminShell } from '@/components/shell/AdminShell';
import { RoleGate } from '@/components/shell/RoleGate';

/**
 * The gate here is a courtesy, not the control: it keeps a coach who types
 * `/admin` from seeing an empty console, and sends them back to their own
 * section. What actually protects the data is `@Roles(Role.Admin)` on the API,
 * which refuses their token however they reach it — this layout holds a
 * bearer token in a browser and can never be the thing standing in the way.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGate role={Role.Admin}>
      <AdminShell>{children}</AdminShell>
    </RoleGate>
  );
}
