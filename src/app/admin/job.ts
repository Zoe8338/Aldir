import type { AdminJobStatus } from "./actions";

const g = globalThis as unknown as { __aldirAdminJob?: AdminJobStatus | null };

export function readJobStatus(): AdminJobStatus | null {
  return g.__aldirAdminJob ?? null;
}
