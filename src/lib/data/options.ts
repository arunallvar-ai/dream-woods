import 'server-only';
import type { Db } from '@/services/db';
import { listClientOptions } from '@/services/clients';
import { listProjectOptions } from '@/services/projects';
import { listVendorOptions } from '@/services/vendors';

/** Lists used by the income / expense forms (client → project dependency, vendor directory). */
export async function getFinanceFormOptions(db: Db) {
  const [clients, projects, vendors] = await Promise.all([listClientOptions(db), listProjectOptions(db), listVendorOptions(db)]);
  return { clients, projects, vendors };
}
