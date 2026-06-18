<p align="center">
  <img src="public/favicon.svg" alt="InterviewIQ AI" width="80" height="80" />
</p>

<h1 align="center">InterviewIQ AI</h1>

<p align="center">
  <strong>AI-Powered Technical Interview Intelligence Platform</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#docker-deployment">Docker Deployment</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#api-reference">API</a> •
  <a href="#contributing">Contributing</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/FastAPI-0.110-009688?logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Gemini_AI-2.5-4285F4?logo=google&logoColor=white" alt="Gemini AI" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/License-MIT-green" alt="License" />
</p>

---

## Overview

InterviewIQ AI is a production-grade adaptive technical interview simulation and analytics platform. It utilizes a modular, six-stage AI reasoning pipeline powered by Google's Gemini generative model to deliver personalized, context-aware interview sessions with real-time feedback, multi-dimensional evaluation, and persistent progress analytics.

---

## Features

| Stage | Module | Description |
|:-----:|--------|-------------|
| 1 | **Resume Parser** | Extracts text from PDF/DOCX resumes via PyPDF2 and maps skills to career profiles |
| 2 | **Candidate Profiler** | Builds an adaptive interview strategy tailored to career focus and experience tier |
| 3 | **Question Generator** | Generates tailored technical questions based on candidate background and live performance |
| 4 | **Context Memory** | Sliding-window memory architecture retains conversation flow for natural follow-ups |
| 5 | **Evaluation Engine** | Scores answers across 4 dimensions: Technical Accuracy, Clarity, Depth, Confidence |
| 6 | **Analytics Dashboard** | Progress trends, skill radar charts, weakness heatmaps, AI coaching recommendations |

**Additional capabilities:**
- 🔄 **Automatic Ollama fallback** — seamlessly switches to a local LLM when Gemini is unavailable
- 📡 **Server-Sent Events (SSE)** — real-time agent reasoning stream to the frontend
- 🎙️ **Session History** — persistent session tracking with replay and analytics
- 🧠 **Agentic Architecture** — event-driven inter-agent communication bus

---

## Tech Stack

### Frontend
| Technology | Purpose |
|-----------|---------|
| React 19 + Vite 8 | UI framework and build tooling |
| Tailwind CSS 4 | Utility-first styling with premium dark theme |
| Zustand | Lightweight global state management |
| Framer Motion | Smooth page transitions and micro-animations |
| Recharts | Radar, line, bar, and heatmap data visualizations |
| Lucide React | Consistent icon system |

### Backend
| Technology | Purpose |
|-----------|---------|
| FastAPI | Async Python web framework with auto-generated OpenAPI docs |
| SQLAlchemy + SQLite | ORM with thread-safe transaction layers (PostgreSQL ready) |
| Google Generative AI | Primary LLM (Gemini 2.5-flash / 2.5-pro) |
| Ollama (OpenAI-compat) | Local LLM fallback for offline/quota scenarios |
| PyPDF2 + python-docx | Resume parsing for PDF and DOCX formats |

---

## Quick Start

### Prerequisites

- **Node.js** v18+
- **Python** 3.10+
- **Gemini API Key** — [Get one free](https://aistudio.google.com/app/apikey)
- *(Optional)* [Ollama](https://ollama.com/download) for local LLM fallback

### 1. Clone the repository

```bash
git clone https://github.com/Arpit-Rajvanshi/InterviewIQ.git
cd InterviewIQ
```

### 2. Backend setup

```bash
cd backend
python -m venv venv

# Activate virtual environment
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS / Linux:
source venv/bin/activate

pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env → add your GEMINI_API_KEY

# Start the API server
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Frontend setup

```bash
# From project root (open a new terminal)
npm install
npm run dev
```

### 4. Open the app

Navigate to **http://localhost:5173** in your browser.

---

## Docker Deployment

Deploy the full stack with a single command using Docker Compose.

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and [Docker Compose](https://docs.docker.com/compose/install/)

### 1. Configure environment

```bash
# Backend secrets
cp backend/.env.example backend/.env
# Edit backend/.env → add your GEMINI_API_KEY

# (Optional) Root-level config for port overrides
cp .env.example .env
```

### 2. Build and run

```bash
# Build and start all services
docker compose up --build

# Or run in background
docker compose up --build -d

# View logs
docker compose logs -f

# Stop all services
docker compose down
```

### 3. Access the application

| Service | URL |
|---------|-----|
| **Frontend** | http://localhost (port 80) |
| **Backend API** | http://localhost/api/v1 |
| **API Docs** | http://localhost/api/docs |

### Production environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `GEMINI_API_KEY` | — | Google Gemini API key (**required**) |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model to use |
| `DATABASE_URL` | `sqlite:///./interviewiq.db` | Database connection string |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Comma-separated allowed origins |
| `FRONTEND_PORT` | `80` | Host port for the frontend |
| `BACKEND_PORT` | `8000` | Host port for the backend |

---

## Architecture

```mermaid
graph TD
    subgraph Client
        A[React 19 + Vite SPA]
    end

    subgraph "Nginx Reverse Proxy"
        B[Static Files + /api Proxy]
    end

    subgraph "FastAPI Backend"
        C[API Router /api/v1]
        D[Resume Parser Agent]
        E[Profiling Agent]
        F[Question Gen Agent]
        G[Memory Agent]
        H[Evaluation Agent]
        I[Analytics Agent]
        J[Agent Event Bus]
    end

    subgraph "Data Layer"
        K[(SQLite / PostgreSQL)]
    end

    subgraph "AI Models"
        L[Google Gemini API]
        M[Ollama Local LLM]
    end

    A -->|HTTP / SSE| B
    B -->|Proxy /api/*| C
    C --> D --> E --> F --> G --> H --> I
    D & E & F & G & H & I --> J
    J -->|SSE Stream| C
    C --> K
    D & E & F & H --> L
    D & E & F & H -.->|Fallback| M
```

### Pipeline Flow

```
📄 PDF Upload → 🔍 Resume Parsing → 👤 Candidate Profiling → ❓ Question Generation
                                                                        ↓
📊 Analytics Dashboard ← 📝 Multi-Dim Evaluation ← 💬 Context Memory ← 💡 User Answer
```

---

## Repository Structure

```
InterviewIQ/
├── backend/
│   ├── api/                  # FastAPI router endpoints
│   ├── database/             # SQLAlchemy connection & session config
│   ├── models/               # ORM models (User, Session, Evaluation)
│   ├── schemas/              # Pydantic request/response schemas
│   ├── services/
│   │   ├── agents/           # Agentic AI base + event bus
│   │   ├── resume_parser/    # Stage 1: PDF/DOCX text extraction
│   │   ├── profiling/        # Stage 2: Career profile builder
│   │   ├── questioning/      # Stage 3: Adaptive question generator
│   │   ├── memory/           # Stage 4: Sliding-window context engine
│   │   ├── evaluation/       # Stage 5: Multi-dimensional scorer
│   │   └── analytics/        # Stage 6: Progress analytics engine
│   ├── utils/                # Shared utilities
│   ├── main.py               # FastAPI application entry point
│   ├── requirements.txt      # Python dependencies
│   ├── Dockerfile            # Backend container definition
│   └── .env.example          # Environment variable template
├── src/
│   ├── api/client.js         # Axios API client with interceptors
│   ├── components/           # Reusable UI components (Layout)
│   ├── pages/                # Page views
│   │   ├── LandingPage.jsx
│   │   ├── ResumeUploadPage.jsx
│   │   ├── InterviewSessionPage.jsx
│   │   ├── AnalyticsDashboard.jsx
│   │   └── SessionHistoryPage.jsx
│   ├── store/                # Zustand state stores
│   ├── index.css             # Global styles + Tailwind config
│   └── App.jsx               # React Router setup
├── public/                   # Static assets (favicon, icons)
├── docker-compose.yml        # Multi-service orchestration
├── Dockerfile                # Frontend multi-stage build (Vite → Nginx)
├── nginx.conf                # Production reverse proxy config
├── package.json              # Node.js dependencies
├── .env.example              # Root environment template
├── .gitignore                # Git exclusion rules
├── CONTRIBUTING.md           # Contribution guidelines
├── LICENSE                   # MIT License
└── README.md                 # This file
```

---

## API Reference

The backend auto-generates interactive API documentation.

- **Swagger UI**: `http://localhost:8000/api/docs`
- **ReDoc**: `http://localhost:8000/api/redoc`

### Key Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/upload-resume` | Upload PDF/DOCX resume for parsing |
| `POST` | `/api/v1/generate-question` | Generate next interview question |
| `POST` | `/api/v1/submit-answer` | Submit answer for evaluation |
| `GET` | `/api/v1/session-feedback/{id}` | Get session evaluation results |
| `GET` | `/api/v1/dashboard-analytics` | Aggregate analytics data |
| `GET` | `/api/v1/sessions` | List all interview sessions |
| `GET` | `/api/v1/session/{id}/stream` | SSE stream for real-time agent events |

---

## Contributing

Contributions are welcome! Please read the [Contributing Guide](./CONTRIBUTING.md) before submitting a PR.

---

## License

This project is licensed under the [MIT License](./LICENSE).

---

<p align="center">
  Built with ❤️ by <a href="https://github.com/Arpit-Rajvanshi">Arpit Rajvanshi</a>
</p>
