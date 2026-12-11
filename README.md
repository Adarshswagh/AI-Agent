# WebPilot AI

WebPilot AI is an enterprise-grade Autonomous Web AI Agent SaaS platform designed to navigate, scan, extract, analyze, and orchestrate automated web workflows with precision and intelligence.

---

## Architecture Overview

The system follows a clean, decoupled microservice and modular monolithic architecture:

- **Frontend**: High-performance Single Page Application (SPA) built with React 18, Vite, TypeScript, Tailwind CSS, Zustand, and Framer Motion.
- **Backend API & Queue Workers**: Robust Node.js + Express + TypeScript service handling business operations, relational persistence (PostgreSQL via Prisma ORM), and distributed background queues (BullMQ + Redis).
- **AI Services**: Asynchronous Python microservice built with FastAPI, Uvicorn, and Pydantic for LLM orchestration, agentic pipelines, and deep content understanding.
- **Infrastructure**: Local development container orchestration using Docker Compose for PostgreSQL 16 and Redis 7 with health checks and persistent volume storage.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS v4, React Router DOM, Axios, Zustand, Framer Motion, Lucide React, Recharts |
| **Backend API** | Node.js, Express.js, TypeScript, PostgreSQL, Prisma ORM, Redis (ioredis), BullMQ, Zod, Helmet, Morgan, Pino |
| **AI Services** | Python 3.10+, FastAPI, Uvicorn, Pydantic v2, Python-dotenv, HTTPX |
| **Infrastructure** | Docker, Docker Compose, PostgreSQL 16 Alpine, Redis 7 Alpine |

---

## System Development Ports

| Service | Port | Endpoint / URL |
| :--- | :--- | :--- |
| **Frontend** | `5173` | [http://localhost:5173](http://localhost:5173) |
| **Backend API** | `5000` | [http://localhost:5000](http://localhost:5000) (Health: `/health`) |
| **AI Services** | `8000` | [http://localhost:8000](http://localhost:8000) (Docs: `/docs`, Health: `/health`) |
| **PostgreSQL** | `5432` | `localhost:5432` |
| **Redis** | `6379` | `localhost:6379` |

---

## Project Folder Structure

```text
WebPilot-AI/
│
├── frontend/                     # React + Vite + TypeScript frontend application
│   ├── public/                   # Static assets
│   ├── src/
│   │   ├── assets/               # Media, SVG, image assets
│   │   ├── components/           # Modular component hierarchy
│   │   │   ├── common/           # Shared global components
│   │   │   ├── layout/           # App shell, navigation, sidebars
│   │   │   └── ui/               # Reusable primitives (buttons, inputs, cards)
│   │   ├── pages/                # Page-level route views
│   │   ├── modules/              # Feature modules (scans, reports, agents)
│   │   ├── routes/               # React Router DOM configuration
│   │   ├── services/             # Axios API client and backend service calls
│   │   ├── hooks/                # Custom React hooks
│   │   ├── store/                # Zustand global state stores
│   │   ├── types/                # TypeScript interfaces and type definitions
│   │   ├── utils/                # Utility functions and classname mergers
│   │   ├── App.tsx               # Root entry view component
│   │   └── main.tsx              # Application mount point
│   ├── .env.example              # Frontend environment variables template
│   ├── index.html                # Vite HTML template
│   ├── package.json              # Frontend dependencies and scripts
│   ├── tsconfig.json             # TypeScript configuration
│   └── vite.config.ts            # Vite & Tailwind CSS configuration
│
├── backend/                      # Node.js + Express + TypeScript API server
│   ├── prisma/
│   │   └── schema.prisma         # Prisma schema and PostgreSQL datasource
│   ├── src/
│   │   ├── config/               # Zod env schema, Prisma client, Redis client
│   │   ├── middleware/           # Error handling, request logging, security
│   │   ├── modules/              # Domain-driven feature modules
│   │   ├── queues/               # BullMQ queues, workers, and processors
│   │   ├── routes/               # Express route definitions & health checks
│   │   ├── services/             # Core business logic services
│   │   ├── types/                # Backend TypeScript types and schemas
│   │   ├── utils/                # Pino logger and common utilities
│   │   ├── app.ts                # Express application factory
│   │   └── server.ts             # HTTP server entry point with graceful shutdown
│   ├── .env.example              # Backend environment variables template
│   ├── package.json              # Backend dependencies and scripts
│   └── tsconfig.json             # TypeScript compiler configuration
│
├── ai-services/                  # Python + FastAPI microservice
│   ├── app/
│   │   ├── agents/               # Autonomous AI agent implementations
│   │   ├── api/                  # API routes and health endpoints
│   │   ├── core/                 # Pydantic configuration and settings
│   │   ├── models/               # Pydantic schemas and data models
│   │   ├── services/             # AI service integrations
│   │   ├── utils/                # Helper functions and loggers
│   │   └── main.py               # FastAPI application entry point
│   ├── requirements.txt          # Python dependencies
│   ├── .env.example              # AI service environment template
│   └── README.md                 # AI services documentation
│
├── infrastructure/               # Infrastructure, Kubernetes, & deployment assets
│   └── README.md
│
├── docs/                         # Architecture guides, API specifications, RFCs
│   └── README.md
│
├── .env.example                  # Root environment template
├── .gitignore                    # Master git ignore file
├── docker-compose.yml            # Local PostgreSQL and Redis orchestration
└── README.md                     # Root project documentation
```

---

## Prerequisites

Before starting, ensure the following tools are installed on your machine:

- **Node.js**: `v20.x` or higher (Recommended: `v24.x`)
- **npm**: `v10.x` or higher
- **Python**: `3.10` or higher (Recommended: `3.11+` / `3.14`)
- **Docker Desktop**: For running PostgreSQL and Redis containers locally

---

## Getting Started & Installation

### 1. Environment Configuration

Copy the example environment files for each service:

```bash
# Root
cp .env.example .env

# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env

# AI Services
cp ai-services/.env.example ai-services/.env
```

### 2. Start PostgreSQL & Redis Infrastructure

Start the local database and Redis broker containers:

```bash
docker compose up -d
```

Verify running containers:

```bash
docker compose ps
```

Health check verification:
- PostgreSQL will be healthy and listening on `localhost:5432`.
- Redis will be healthy and listening on `localhost:6379`.

To stop the containers:

```bash
docker compose down
```

---

## Starting the Application Services

### 3. Backend (Node.js + Express)

Install dependencies and generate Prisma client:

```bash
cd backend
npm install
npx prisma generate
```

Start the backend in development mode (with hot reload):

```bash
npm run dev
```

Build and run production bundle:

```bash
npm run build
npm start
```

Health check:
```bash
curl http://localhost:5000/health
```

---

### 4. Frontend (React + Vite)

Install dependencies:

```bash
cd frontend
npm install
```

Start the Vite development server:

```bash
npm run dev
```

The frontend will be accessible at [http://localhost:5173](http://localhost:5173).

Build for production:

```bash
npm run build
npm run preview
```

---

### 5. AI Services (FastAPI + Python)

Navigate to `ai-services` and initialize the virtual environment:

```bash
cd ai-services

# Create virtual environment
python -m venv .venv

# Activate virtual environment
# Windows (PowerShell):
.venv\Scripts\Activate.ps1
# Windows (Command Prompt):
.venv\Scripts\activate.bat
# macOS / Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

Start the FastAPI development server:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Endpoints:
- API Documentation: [http://localhost:8000/docs](http://localhost:8000/docs)
- Health check: [http://localhost:8000/health](http://localhost:8000/health)

---

## Development Principles & Architecture Guidelines

- **Clean Architecture**: Boundaries are strictly enforced between API transport, business domain logic, and data storage.
- **Strict Typing**: All Node.js services utilize TypeScript in strict mode. Python services use Pydantic models with type hints.
- **Fail-Safe Startup**: Services check connections gracefully; if database or Redis instances are temporarily unreachable, descriptive warnings are issued rather than unhandled crashes.
- **Graceful Shutdown**: Node.js and FastAPI services register process listeners (`SIGINT`, `SIGTERM`) to cleanly disconnect active database pools and Redis sockets.



code live :
    # 1. Project folder madhe ja ani latest code pull kara
git pull origin main

# 2. Tracking SDK (optional - already built backend/public/sdk.js push kela aahe, pan verify sathi):
cd tracking-sdk
npm install
npm run build
cp dist/webpilot.iife.js ../backend/public/sdk.js
cp dist/webpilot.iife.js.map ../backend/public/webpilot.iife.js.map

# 3. Backend: dependencies, Prisma schema sync, Prisma client & TypeScript build
cd ../backend
npm install
npx prisma generate
npx prisma db push
npm run build

# 4. Frontend: dependencies & production build
cd ../frontend
npm install
npm run build

# 5. AI Services (Python FastAPI): dependencies check (navin package add kele nahiye, pan safe check)
cd ../ai-services
source .venv/bin/activate
pip install -r requirements.txt
deactivate