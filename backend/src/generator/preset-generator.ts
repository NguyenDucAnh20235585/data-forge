import { GeneratePreset } from './dto/generate-data.dto';
import { getFaker, generatePersonName, type DataLocale } from './faker-locale';
import { UMAMUSUME_NAMES } from './umamusume-names';
import { generateEplTable } from './epl-generator';

import {
  PRODUCT_CATALOG,
  CATEGORY_LABELS,
  COLOR_VARIANTS,
  CURRENCY_BY_LOCALE,
} from './product-catalog';

function getCareerRank(total: number): string {
  if (total >= 6000) return 'UF';
  if (total >= 5000) return 'UG';
  if (total >= 4800) return 'SS+';
  if (total >= 4000) return 'SS';
  if (total >= 3700) return 'S+';
  if (total >= 3000) return 'S';
  if (total >= 2800) return 'A+';
  if (total >= 2400) return 'A';
  if (total >= 2200) return 'B+';
  if (total >= 1800) return 'B';
  if (total >= 1600) return 'C+';
  if (total >= 1000) return 'C';
  if (total >= 700) return 'D+';
  return 'D';
}

const API_ROUTES = [
  {
    method: 'GET',
    endpoint: '/api/users',
    successStatus: 200,
    errorStatuses: [401, 403, 429, 500],
  },
  {
    method: 'GET',
    endpoint: '/api/products',
    successStatus: 200,
    errorStatuses: [429, 500],
  },
  {
    method: 'GET',
    endpoint: '/api/orders',
    successStatus: 200,
    errorStatuses: [401, 403, 429, 500],
  },
  {
    method: 'GET',
    endpoint: '/api/health',
    successStatus: 200,
    errorStatuses: [503],
  },
  {
    method: 'POST',
    endpoint: '/api/orders',
    successStatus: 201,
    errorStatuses: [400, 401, 403, 409, 429, 500],
  },
  {
    method: 'POST',
    endpoint: '/api/auth/login',
    successStatus: 200,
    errorStatuses: [400, 401, 429, 500],
  },
  {
    method: 'PATCH',
    endpoint: '/api/users/me',
    successStatus: 200,
    errorStatuses: [400, 401, 403, 409, 429, 500],
  },
];

const EMPLOYEE_DEPARTMENTS = [
  {
    en: 'Engineering',
    vi: 'Kỹ thuật',
    ja: '技術部',
    jobs: [
      {
        en: 'Software Engineer',
        vi: 'Kỹ sư phần mềm',
        ja: 'ソフトウェアエンジニア',
      },
      { en: 'QA Engineer', vi: 'Kỹ sư kiểm thử', ja: 'QAエンジニア' },
    ],
  },
  {
    en: 'Human Resources',
    vi: 'Nhân sự',
    ja: '人事部',
    jobs: [
      { en: 'HR Manager', vi: 'Trưởng phòng nhân sự', ja: '人事部長' },
      { en: 'Recruiter', vi: 'Chuyên viên tuyển dụng', ja: '採用担当者' },
    ],
  },
  {
    en: 'Sales',
    vi: 'Kinh doanh',
    ja: '営業部',
    jobs: [
      { en: 'Sales Manager', vi: 'Trưởng phòng kinh doanh', ja: '営業部長' },
      {
        en: 'Sales Representative',
        vi: 'Nhân viên kinh doanh',
        ja: '営業担当者',
      },
    ],
  },
  {
    en: 'Marketing',
    vi: 'Tiếp thị',
    ja: 'マーケティング部',
    jobs: [
      {
        en: 'Marketing Manager',
        vi: 'Trưởng phòng tiếp thị',
        ja: 'マーケティング部長',
      },
      {
        en: 'Content Specialist',
        vi: 'Chuyên viên nội dung',
        ja: 'コンテンツ担当者',
      },
    ],
  },
  {
    en: 'Finance',
    vi: 'Tài chính',
    ja: '財務部',
    jobs: [
      { en: 'Accountant', vi: 'Kế toán viên', ja: '経理担当者' },
      {
        en: 'Financial Analyst',
        vi: 'Chuyên viên phân tích tài chính',
        ja: '財務アナリスト',
      },
    ],
  },
  {
    en: 'Operations',
    vi: 'Vận hành',
    ja: '業務部',
    jobs: [
      { en: 'Operations Manager', vi: 'Quản lý vận hành', ja: '業務管理者' },
      {
        en: 'Operations Specialist',
        vi: 'Chuyên viên vận hành',
        ja: '業務担当者',
      },
    ],
  },
];

export function generatePreset(
  count: number,
  preset: GeneratePreset,
  locale: DataLocale = 'en',
  timeline = {
    total: count,
    offset: 0,
    now: Date.now(),
  },
) {
  if (preset === GeneratePreset.EPL_TABLE) {
    return generateEplTable(locale);
  }

  const faker = getFaker(locale);

  const recentDateAt = (days: number, index: number): string => {
    const duration = days * 24 * 60 * 60 * 1000;
    const start = timeline.now - duration;
    const position = timeline.offset + index;

    const min = start + Math.floor((duration * position) / timeline.total);

    const max =
      start + Math.floor((duration * (position + 1)) / timeline.total) - 1;

    return new Date(faker.number.int({ min, max })).toISOString();
  };

  return Array.from({ length: count }, (_, index) => {
    switch (preset) {
      case GeneratePreset.PRODUCTS: {
        const product = faker.helpers.arrayElement(PRODUCT_CATALOG);
        const color = faker.helpers.arrayElement(COLOR_VARIANTS);

        return {
          id: faker.string.uuid(),
          name: `${product.name[locale]} - ${color[locale]}`,
          category: CATEGORY_LABELS[product.category][locale],
          price: product.price[locale],
          currency: CURRENCY_BY_LOCALE[locale],
        };
      }

      case GeneratePreset.UMAMUSUME: {
        const stats = {
          speed: faker.number.int({ min: 100, max: 1600 }),
          stamina: faker.number.int({ min: 100, max: 1300 }),
          power: faker.number.int({ min: 100, max: 1400 }),
          guts: faker.number.int({ min: 100, max: 1400 }),
          wit: faker.number.int({ min: 100, max: 1300 }),
        };

        const total = Object.values(stats).reduce(
          (sum, value) => sum + value,
          0,
        );

        return {
          name: faker.helpers.arrayElement(UMAMUSUME_NAMES),
          rank: getCareerRank(total),
          ...stats,
        };
      }

      case GeneratePreset.EMPLOYEES: {
        const { firstName, lastName, fullName } = generatePersonName(locale);
        const department = faker.helpers.arrayElement(EMPLOYEE_DEPARTMENTS);
        const jobTitle = faker.helpers.arrayElement(department.jobs);

        return {
          id: faker.string.uuid(),
          fullName,
          email: faker.internet.exampleEmail({ firstName, lastName }),
          jobTitle: jobTitle[locale],
          department: department[locale],
        };
      }

      case GeneratePreset.ORDERS: {
        const product = faker.helpers.arrayElement(PRODUCT_CATALOG);
        const color = faker.helpers.arrayElement(COLOR_VARIANTS);

        const quantity = faker.number.int({ min: 1, max: 5 });
        const unitPrice = product.price[locale];

        const status = faker.helpers.arrayElement([
          'pending',
          'shipped',
          'delivered',
          'delivered',
          'cancelled',
        ]);

        return {
          orderId: faker.string.uuid(),
          customerName: generatePersonName(locale).fullName,
          product: `${product.name[locale]} - ${color[locale]}`,
          quantity,
          unitPrice,
          total: quantity * unitPrice,
          currency: CURRENCY_BY_LOCALE[locale],
          status,
          createdAt: recentDateAt(90, index),
        };
      }
      case GeneratePreset.API_LOGS: {
        const route = faker.helpers.arrayElement(API_ROUTES);

        const isSuccess =
          faker.number.int({
            min: 1,
            max: 100,
          }) <= 80;

        const statusCode = isSuccess
          ? route.successStatus
          : faker.helpers.arrayElement(route.errorStatuses);

        const responseTimeMs = faker.number.int({
          min: statusCode >= 500 ? 500 : 20,
          max: statusCode >= 500 ? 3000 : 800,
        });

        return {
          timestamp: recentDateAt(7, index),
          method: route.method,
          endpoint: route.endpoint,
          ipAddress: faker.internet.ipv4(),
          statusCode,
          responseTimeMs,
        };
      }

      case GeneratePreset.USERS: {
        const { firstName, lastName, fullName } = generatePersonName(locale);

        return {
          id: faker.string.uuid(),
          fullName,
          email: faker.internet.exampleEmail({ firstName, lastName }),
          phone: faker.phone.number(),
        };
      }

      default: {
        const exhaustiveCheck: never = preset;
        throw new Error(`Unhandled preset: ${String(exhaustiveCheck)}`);
      }
    }
  });
}
