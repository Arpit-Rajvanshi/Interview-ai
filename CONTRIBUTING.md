# Contributing to InterviewIQ AI

Thank you for your interest in contributing to InterviewIQ AI! This document provides guidelines and instructions for contributing.

## Getting Started

1. **Fork** the repository on GitHub.
2. **Clone** your fork locally:
   ```bash
   git clone https://github.com/<your-username>/InterviewIQ.git
   cd InterviewIQ
   ```
3. **Create a branch** for your feature or fix:
   ```bash
   git checkout -b feature/your-feature-name
   ```

## Development Setup

### Prerequisites
- **Node.js** v18+ and **npm**
- **Python** 3.10+
- **Gemini API Key** from [Google AI Studio](https://aistudio.google.com/app/apikey)
- *(Optional)* **Ollama** for local model fallback

### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: .\venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env      # Add your GEMINI_API_KEY
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

### Frontend
```bash
npm install
npm run dev
```

## Commit Guidelines

- Use clear, descriptive commit messages.
- Follow the format: `type(scope): description`
  - **Types**: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`
  - **Example**: `feat(evaluation): add confidence scoring dimension`

## Pull Request Process

1. Ensure your code builds and runs without errors.
2. Update documentation if adding new features.
3. Submit a PR targeting the `main` branch.
4. Reference any related issues in the PR description.

## Code Style

- **Python**: Follow PEP 8. Use type hints where practical.
- **JavaScript/JSX**: Follow the existing ESLint configuration.
- **CSS**: Use Tailwind utility classes or extend the existing custom CSS variables.

## Reporting Issues

- Use the GitHub Issues tab.
- Include steps to reproduce, expected behavior, and actual behavior.
- Add screenshots for UI-related issues.

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](./LICENSE).
