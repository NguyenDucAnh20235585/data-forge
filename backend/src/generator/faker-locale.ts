import { faker as fakerEN } from '@faker-js/faker/locale/en';
import { faker as fakerVI } from '@faker-js/faker/locale/vi';
import { faker as fakerJA } from '@faker-js/faker/locale/ja';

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
