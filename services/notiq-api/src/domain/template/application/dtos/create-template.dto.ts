export type CreateTemplateDTO = {
  tenantId: string;
  name: string;
  channel: string;
  subject?: string | null;
  body: string;
  variables?: { key: string; required?: boolean }[];
};
