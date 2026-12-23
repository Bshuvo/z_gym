**🔗 Live Demo:** [https://your-live-link.example.com](https://your-live-link.example.com)

# Z Gym: Smart Gym Management System

A full-stack web app for small and medium gyms, covering members, memberships, payments, attendance, trainer bookings and workout plans. Built as a learning project with React, Express, TypeScript and PostgreSQL.

> 

## Features

- **Members and memberships:** registration, search, plans, renewals and status tracking
- **Payments:** offline payment records, printable receipts and outstanding balances
- **Attendance:** front-desk check-in using a unique member code, validated on the server
- **Trainers and bookings:** weekly availability and protection against overlapping sessions
- **Workout plans:** exercise plans with member progress logging
- **Retention alerts:** scheduled, rule-based checks for inactivity and expiring memberships
- **Dashboard and reports:** live figures and charts
- **Role-based access:** Admin, Receptionist, Trainer and Member

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Recharts |
| Backend | Node.js, Express, TypeScript, Zod, node-cron |
| Database | PostgreSQL, Prisma |
| Authentication | JWT in HttpOnly cookies, bcrypt |
| Testing and quality | Vitest, Supertest, ESLint, Prettier |

## Getting Started

### Prerequisites

- Node.js 20+ and npm 10+
- PostgreSQL 14+

### 1. Install dependencies

From the project root:

```bash
npm install
```

### 2. Create the database

```sql
CREATE DATABASE zgym_dev;
```

### 3. Configure environment variables

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Set `DATABASE_URL` and `JWT_SECRET` in `server/.env`.

### 4. Migrate and seed

```bash
cd server
npx prisma migrate dev --name init
npm run prisma:seed
cd ..
```

Commit the generated `server/prisma/migrations` folder.

### 5. Run the app

Use two terminals, both in the project root:

```bash
npm run dev:server   # API: http://localhost:4000/api
npm run dev:client   # App: http://localhost:5173
```

## Demo Accounts

The password is the value of `SEED_PASSWORD` (default `ChangeMe123`).

| Role | Email |
| --- | --- |
| Admin | `admin@zgym.example` |
| Receptionist | `reception@zgym.example` |
| Trainer | `trainer1@zgym.example` |
| Member | `member1@zgym.example` |
