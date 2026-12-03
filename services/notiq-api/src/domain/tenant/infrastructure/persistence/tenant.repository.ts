import type { DbConnection } from "../../../../infra/database/connection";
import type { Tenant } from "../../domain/entities/tenant.entity";
import type { ITenantRepository } from "../../domain/repositories/tenant-repository.interface";
import { TenantMapper } from "../mappers/tenant.mapper";

export class TenantRepository implements ITenantRepository {
  public constructor(private readonly db: DbConnection) {}

  async save(tenant: Tenant): Promise<void> {
    await this.db.transaction(async (trx) => {
      await trx("tenants").insert(TenantMapper.toPersistence(tenant));
    });
  }

  async delete(tenant: Tenant): Promise<void> {
    await this.db.transaction(async (trx) => {
      await trx("tenants")
        .where("id", tenant.id)
        .update({ deleted_at: tenant.deletedAt });

      await trx("tenant_api")
        .where("tenant_id", tenant.id)
        .whereNull("revoked_at")
        .update({ revoked_at: tenant.deletedAt, updated_at: tenant.deletedAt });
    });
  }

  async findById(id: string): Promise<Tenant | null> {
    const raw = await this.db("tenants")
      .where("tenants.id", id)
      .whereNull("tenants.deleted_at")
      .select(
        "tenants.id",
        "tenants.name",
        "tenants.email",
        "tenants.password",
        "tenants.created_at",
        "tenants.deleted_at",
      )
      .first();

    if (!raw) return null;
    return TenantMapper.toDomain(raw);
  }

  async findByEmail(email: string): Promise<Tenant | null> {
    const raw = await this.db("tenants")
      .where("tenants.email", email.toLowerCase().trim())
      .whereNull("tenants.deleted_at")
      .select(
        "tenants.id",
        "tenants.name",
        "tenants.email",
        "tenants.password",
        "tenants.created_at",
        "tenants.deleted_at",
      )
      .first();

    if (!raw) return null;
    return TenantMapper.toDomain(raw);
  }
}
