import { fakerEN, fakerVI, fakerJA } from '@faker-js/faker';

const fakerByLocale = {
  en: fakerEN,
  vi: fakerVI,
  ja: fakerJA,
};

export type DataLocale = keyof typeof fakerByLocale;

export function getFaker(locale: DataLocale) {
  return fakerByLocale[locale];
}

export function generatePersonName(locale: DataLocale) {
  const faker = getFaker(locale);

  const firstName = faker.person.firstName();
  const lastName = faker.person.lastName();

  const fullName =
    locale === 'en' ? `${firstName} ${lastName}` : `${lastName} ${firstName}`;

  return { firstName, lastName, fullName };
}
