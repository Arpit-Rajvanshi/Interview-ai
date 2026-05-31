# InterviewIQ AI — Technical Interview Intelligence SaaS Platform

InterviewIQ AI is a production-grade adaptive technical interview simulation and analytics platform. The application utilizes a modular, six-stage AI reasoning pipeline powered by the Gemini Generative AI model to provide personalized, context-aware interview sessions, real-time feedback, and persistent progress analytics.

---

## Key Features

* **Semantic Resume Parsing (Stage 1)**: Extracts text from uploaded PDF/DOCX resumes using PyPDF2 and maps skills to career profiles.
* **Candidate Profiling Engine (Stage 2)**: Builds an adaptive interview strategy tailored to the candidate's career focus (e.g., Machine Learning Engineer, Backend Engineer, Frontend Engineer) and experience tier.
* **Adaptive Question Generation (Stage 3)**: Generates highly tailored technical questions based on the candidate's background and detected performance.
* **Context Memory Engine (Stage 4)**: Uses a sliding-window database context architecture to retain conversation flow, enabling natural follow-up questioning.
* **Multi-Dimensional Answer Evaluation (Stage 5)**: Scores answers instantly across four dimensions: Technical Accuracy, Clarity, Depth, and Confidence.
* **Analytics Dashboard (Stage 6)**: Aggregates evaluation records into progress trends, skill radar charts, weakness heatmaps, and personalized AI coaching recommendations.

---

## Tech Stack

### Frontend
- **Framework**: React 19 (built with Vite)
- **Styling**: Tailwind CSS 4 and Vanilla CSS (Curated premium dark mode theme)
- **State Management**: Zustand
- **Animations**: Framer Motion
- **Visualizations**: Recharts (Radar, Line, Bar, and Heatmap components)

### Backend
- **Framework**: FastAPI (Python 3.10+)
- **Database / ORM**: SQLite + SQLAlchemy ORM (thread-safe transaction layers)
- **PDF Extraction**: PyPDF2
- **AI Models**: Google Generative AI (Gemini 2.5-flash / Gemini 3.5-flash)

---

## System Architecture

```mermaid
graph TD
    A[User PDF Upload] -->|PyPDF2 Text Extraction| B(Stage 1: Resume Parser)
    B -->|Gemini Core Analysis| C(Stage 2: Profiling Engine)
    C -->|Custom Strategy JSON| D(Stage 3: Question Gen)
    D -->|Context Window Memory| E(Stage 4: Context Memory Engine)
    E -->|User Response Input| F(Stage 5: Evaluation Engine)
    F -->|Multi-Dim Scores & Weakness Maps| G(Stage 6: Recharts Analytics)
    G -->|SQLite DB Persistence| H[(SQLAlchemy Database)]
```

---

## Repository Structure

```
InterviewIQ/
├── backend/
│   ├── api/             # API Router endpoints
│   ├── database/        # SQLite connection and session configs
│   ├── models/          # SQLAlchemy Database Models (User, Session, Eval)
│   ├── schemas/         # Pydantic Schemas for request/response validation
│   ├── services/        # 6-Stage modular reasoning pipelines
│   │   ├── parsing/
│   │   ├── profiling/
│   │   ├── question_gen/
│   │   ├── memory/
│   │   └── evaluation/
│   ├── main.py          # FastAPI application entry point
│   ├── requirements.txt # Python package dependencies
│   └── .env.example     # Environment configuration template
├── src/
│   ├── api/             # Frontend API client methods
│   ├── components/      # UI components (Layout, ScoreRing)
│   ├── pages/           # Pages (Landing, Upload, Session, Analytics)
│   ├── store/           # Zustand global state stores
│   ├── index.css        # Core custom styles and Tailwind configuration
│   └── App.jsx          # React Router mappings
├── package.json         # Node package dependencies
└── README.md            # Project documentation
```

---

## Local Setup and Installation

### 1. Prerequisites
- **Node.js** (v18+)
- **Python** (v3.10+)
- **Gemini API Key** (Accessible via Google AI Studio)

---

### 2. Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   * **Windows (PowerShell)**:
     ```powershell
     python -m venv venv
     .\venv\Scripts\Activate.ps1
     ```
   * **macOS/Linux**:
     ```bash
     python -m venv venv
     source venv/bin/activate
     ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure environment variables:
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Edit `.env` and add your `GEMINI_API_KEY`.
5. Start the FastAPI server:
   ```bash
   python -m uvicorn main:app --host 127.0.0.1 --port 8000
   ```

---

### 3. Frontend Setup
1. Open a new terminal in the project root:
   ```bash
   npm install
   ```
2. Start the Vite React development server:
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser to run the application.

---

## Security Note
* Sensitive credentials (such as `GEMINI_API_KEY`) and local databases (`interviewiq.db`) are excluded from Git tracking via `.gitignore`. Always configure variables locally using the provided `.env.example` file templates.
