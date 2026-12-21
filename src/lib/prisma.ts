// Cliente Prisma BASE — alias estable para «@/lib/prisma».
// Re-exporta el singleton de @/lib/db (cliente SIN scope de tenant, llamado
// `db`). Todo el dominio del dashboard debe seguir pasando por
// createTenantClient(clubId) / requireTenantContext, como marca el Tenant
// Guard; este módulo solo existe para las rutas de plataforma (bootstrap de
// auth, importación) que necesitan el cliente base directo.
import { db } from "@/lib/db";

export const prisma = db;
export { db };
