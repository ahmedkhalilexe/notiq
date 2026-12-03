import type { Tenant } from "../entities/tenant.entity";

export interface ITenantRepository {
  save(tenant: Tenant): Promise<void>;
  /**
   * Persists a soft-deleted tenant and revokes its API keys, atomically, so a
   * deleted tenant never has a key that still looks active.
   */
  delete(tenant: Tenant): Promise<void>;
  findById(id: string): Promise<Tenant | null>;
  findByEmail(email: string): Promise<Tenant | null>;
}
