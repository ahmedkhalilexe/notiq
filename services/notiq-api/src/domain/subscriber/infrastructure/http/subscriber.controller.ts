import type { Request, Response } from "express";
import { getTenantId } from "../../../../infra/http/middleware/jwt-auth";
import { validate } from "../../../shared/validation/validate";
import type { CreateSubscriberUseCase } from "../../application/use-cases/create-subscriber.use-case";
import type { DeleteSubscriberUseCase } from "../../application/use-cases/delete-subscriber.use-case";
import type { GetSubscriberUseCase } from "../../application/use-cases/get-subscriber.use-case";
import type { ListSubscribersUseCase } from "../../application/use-cases/list-subscribers.use-case";
import type { UpdateSubscriberUseCase } from "../../application/use-cases/update-subscriber.use-case";
import type { UpdateSubscriberPreferenceUseCase } from "../../application/use-cases/update-subscriber-preference.use-case";
import { SubscriberMapper } from "../mappers/subscriber.mapper";
import {
  createSubscriberSchema,
  findSubscriberParamSchema,
  listSubscribersQuerySchema,
  updatePreferenceSchema,
  updateSubscriberSchema,
} from "./subscriber.validator";

export class SubscriberController {
  public constructor(
    private readonly createSubscriberUseCase: CreateSubscriberUseCase,
    private readonly getSubscriberUseCase: GetSubscriberUseCase,
    private readonly updateSubscriberUseCase: UpdateSubscriberUseCase,
    private readonly updateSubscriberPreferenceUseCase: UpdateSubscriberPreferenceUseCase,
    private readonly deleteSubscriberUseCase: DeleteSubscriberUseCase,
    private readonly listSubscribersUseCase: ListSubscribersUseCase,
  ) {}

  public async create(req: Request, res: Response): Promise<void> {
    const tenantId = getTenantId(req);
    const body = validate(createSubscriberSchema, req.body);

    const subscriber = await this.createSubscriberUseCase.execute({
      tenantId,
      externalId: body.external_id ?? body.externalId,
      name: body.name,
      email: body.email,
      phone: body.phone,
      channels: body.channels,
    });

    res.status(201).json({
      subscriber: SubscriberMapper.toResponse(subscriber),
      message: "subscriber created successfully",
    });
  }

  public async findById(req: Request, res: Response): Promise<void> {
    const params = validate(findSubscriberParamSchema, req.params);
    const tenantId = getTenantId(req);

    const subscriber = await this.getSubscriberUseCase.execute({
      id: params.id,
      tenantId,
    });

    res.status(200).json({
      subscriber: SubscriberMapper.toResponse(subscriber),
      message: "subscriber retrieved successfully",
    });
  }

  public async update(req: Request, res: Response): Promise<void> {
    const params = validate(findSubscriberParamSchema, req.params);
    const body = validate(updateSubscriberSchema, req.body);
    const tenantId = getTenantId(req);

    const subscriber = await this.updateSubscriberUseCase.execute({
      id: params.id,
      tenantId,
      // `??` would turn an explicit null into "not provided".
      externalId:
        body.external_id !== undefined ? body.external_id : body.externalId,
      name: body.name,
      email: body.email,
      phone: body.phone,
      channels: body.channels,
    });

    res.status(200).json({
      subscriber: SubscriberMapper.toResponse(subscriber),
      message: "subscriber updated successfully",
    });
  }

  public async updatePreference(req: Request, res: Response): Promise<void> {
    const params = validate(findSubscriberParamSchema, req.params);
    const body = validate(updatePreferenceSchema, req.body);
    const tenantId = getTenantId(req);

    const subscriber = await this.updateSubscriberPreferenceUseCase.execute({
      id: params.id,
      tenantId,
      channel: body.channel,
      enabled: body.enabled,
      value: body.value,
    });

    res.status(200).json({
      subscriber: SubscriberMapper.toResponse(subscriber),
      message: "subscriber preference updated successfully",
    });
  }

  public async list(req: Request, res: Response): Promise<void> {
    const query = validate(listSubscribersQuerySchema, req.query);
    const tenantId = getTenantId(req);

    const subscribers = await this.listSubscribersUseCase.execute({
      tenantId,
      page: query.page,
      limit: query.limit,
      channel: query.channel,
      enabled: query.enabled,
    });

    res.status(200).json({
      subscribers: subscribers.map((s) => SubscriberMapper.toResponse(s)),
      page: query.page || 1,
      limit: query.limit || 10,
      message: "subscribers retrieved successfully",
    });
  }

  public async delete(req: Request, res: Response): Promise<void> {
    const params = validate(findSubscriberParamSchema, req.params);
    const tenantId = getTenantId(req);

    await this.deleteSubscriberUseCase.execute({
      id: params.id,
      tenantId,
    });

    res.status(204).send();
  }
}
