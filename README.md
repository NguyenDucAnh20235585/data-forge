# Data Forge

A simple fullstack application for generating fake data for development and testing.

Built as a personal project to practice fullstack development, API integration, and basic application security.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Backend:** NestJS, TypeScript
- **Data Generation:** Faker.js

## Features

- Quick generation with predefined presets
- Custom generation with 18 field types
- Configurable fields and record counts
- Data preview
- Export to JSON and CSV
- English, Vietnamese, and Japanese support
- Responsive interface
- NDJSON streaming for Quick and Custom generation
- Support for up to 10,000 records per streaming request
- Generation cancellation with partial data preservation
- Detailed API error handling with preservation of previously generated data
- Dark mode with persistent user preferences
- Real-time generation progress with Shimmer loading animation

## Getting Started

Clone the repository and install dependencies.

**Backend**

```bash
cd backend
npm install
npm run start:dev
```

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`.

Backend runs at `http://localhost:3000`.

## Configuration

For production environments:

- `VITE_API_URL` — Backend API URL
- `CORS_ORIGIN` — Allowed frontend origin

Local development uses default localhost settings.

## Testing & Code Quality

**Backend**

- `npm run test` — Unit tests
- `npm run test:e2e` — End-to-end tests
- `npm run lint` — Check code quality
- `npm run build` — Production build

**Frontend**

- `npm run test` — Vitest unit tests
- `npm run lint` — Check code quality
- `npm run build` — TypeScript and production build

GitHub Actions automatically runs build, lint, and tests for both frontend and backend.

## Notes

Quick and Custom generation use NDJSON streaming to deliver data in batches and update generation progress in real time.

Streaming supports up to 10,000 records per request. Custom generation is also subject to field count and total cell limits.

The backend includes input validation, rate limiting, response size estimation, and response size protection.

This project is still being improved as part of my learning process.
