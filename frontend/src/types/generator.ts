export type Preset =
  | "users"
  | "products"
  | "employees"
  | "eplTable"
  | "umamusume"
  | "orders"
  | "apiLogs";

export const CUSTOM_FIELD_TYPES = [
  "personName",
  "productName",
  "companyName",
  "number",
  "email",
  "string",
  "choice",
  "phoneNumber",
  "date",
  "pattern",
  "firstName",
  "lastName",
  "city",
  "country",
  "url",
  "ipv4",
  "uuid",
  "boolean",
] as const;

export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];

export type CustomField = {
  name: string;
  type: CustomFieldType;

  min?: number;
  max?: number;
  length?: number;
  options?: string[];
  startDate?: string;
  endDate?: string;
  pattern?: string;
};

export type EditorField = CustomField & {
  id: string;
};

export type GeneratedRecord = Record<string, string | number | boolean>;
