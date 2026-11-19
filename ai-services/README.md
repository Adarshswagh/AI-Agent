# WebPilot AI - AI Services

Independent Python microservice powered by FastAPI for AI agent execution, LLM workflows, website scanning analysis, and intelligent orchestration.

## Tech Stack
- Python 3.10+
- FastAPI
- Uvicorn
- Pydantic v2
- HTTPX
- Python-dotenv

## Directory Structure
```text
ai-services/
├── app/
│   ├── api/          # Route handlers (REST endpoints)
│   ├── core/         # Core settings and configuration
│   ├── services/     # Business and AI service integration layer
│   ├── agents/       # Autonomous agents and orchestration
│   ├── models/       # Pydantic schemas and data models
│   ├── utils/        # Shared helper functions
│   └── main.py       # Application factory and entry point
├── requirements.txt  # Python package requirements
├── .env.example      # Environment variable template
└── README.md         # Documentation
```

## Getting Started

### 1. Setup Virtual Environment
```bash
# Windows
python -m venv .venv
.venv\Scripts\activate

# Linux / macOS
python3 -m venv .venv
source .venv/bin/activate
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Configure Environment Variables
```bash
cp .env.example .env
```

### 4. Run Development Server
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Interactive API documentation will be available at:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- Health check: `http://localhost:8000/health`

