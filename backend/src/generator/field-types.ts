export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];

export const CUSTOM_FIELD_TYPES = [
  'personName',
  'productName',
  'companyName',
  'number',
  'email',
  'string',
  'choice',
  'phoneNumber',
  'date',
  'pattern',
  'firstName',
  'lastName',
  'city',
  'country',
  'url',
  'ipv4',
  'uuid',
  'boolean',
] as const;
