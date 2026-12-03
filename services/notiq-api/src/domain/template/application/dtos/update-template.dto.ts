export type UpdateTemplateDTO = {
  tenantId: string;
  id: string;
  name?: string;
  channel?: string;
  subject?: string | null;
  body?: string;
  variables?: { key: string; required?: boolean }[];
};
