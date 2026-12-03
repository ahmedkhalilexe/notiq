import type { Template } from "../../domain/entities/template.entity";
import type { ITemplateRepository } from "../../domain/repositories/template-repository.interface";
import { TemplateChannel } from "../../domain/value-objects/template-channel.vo";
import type { ListTemplateDTO } from "../dtos/list-template.dto";

export class ListTemplateUsecase {
  public constructor(
    private readonly templateRepository: ITemplateRepository,
  ) {}

  public async execute(dto: ListTemplateDTO): Promise<Template[]> {
    return this.templateRepository.list(
      dto.tenantId,
      dto.page,
      dto.limit,
      // Accepts the same spellings as create ("in-app" is stored as "in_app").
      dto.channel ? TemplateChannel.create(dto.channel).value : undefined,
    );
  }
}
