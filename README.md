<div align="center">

# Kapsul

**An adaptive AI learning platform for higher education.**

Students upload their course material. Kapsul turns it into a knowledge map, tutors them
concept by concept, adapts to how much they can take in, and gives professors a live view of
where the class is stuck.

[![Live site](https://img.shields.io/badge/Live_site-kapsul--one.vercel.app-2563EB?style=for-the-badge&logo=vercel)](https://kapsul-one.vercel.app)

![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
![Mistral AI](https://img.shields.io/badge/Mistral_AI-FA520F?style=flat-square)
![i18n FR/EN](https://img.shields.io/badge/i18n-FR_%7C_EN-555?style=flat-square)

<img src="docs/screenshot.jpg" alt="Kapsul landing page" width="900">

</div>

## What it does

**For students**
- **Knowledge maps.** Uploaded course files become an interactive concept graph, so students see what depends on what
- **AI tutor with modes.** Explanation, guided help, Socratic questioning, practice and revision, chosen from what the student asks
- **Mastery tracking.** Each concept tracks how well it's understood, and spaced reviews are scheduled automatically
- **Morning briefing and dashboard.** What to study today and what's slipping
- **Study sheets, diagrams and math.** Generated study sheets (*fiches*), Mermaid diagrams and LaTeX rendering

**For professors and admins**
- Class analytics on concept mastery and weak spots
- Course library management and an admin analytics console

## The learning engine

`cognitive_engine.py` applies learning science to every session:

| Idea | What Kapsul does with it |
|---|---|
| **Cognitive Load Theory** (Sweller) | Estimates load in real time from response time, errors, retries and session length, and slows down when a student is overloaded |
| **Zone of Proximal Development** (Vygotsky) | Keeps tasks just above the student's current level, adjusting as mastery changes |
| **Engagement detection** | Notices boredom or drop-off and changes approach |

## Architecture

```
React + Vite (Vercel)  ──/api/*──▶  FastAPI (Render)  ──▶  Mistral (small / large / embed)
                                          │
                                          └──▶  Supabase (Postgres + auth)
```

- **Frontend** (`src/`): React, React Router, i18next (French and English), d3-force for the knowledge map, KaTeX, Mermaid, Markdown
- **Backend** (`server.py`, `teacher_api.py`, `analytics_admin_api.py`): about 180 FastAPI endpoints covering library and chat, knowledge graph, ZPD, revision, practice, professor analytics and auth
- **Tests**: Python tests in `tests/` and frontend tests with Vitest
- **Docs**: `docs/` holds dated audit write-ups from building it (UX, i18n, performance, rendering)

## Run it locally

```bash
npm install
cp .env.example .env
npm run dev:api      # FastAPI backend (Python venv)
npm run dev          # Vite frontend
npm run test:all     # Python + JS tests
```

The backend needs `MISTRAL_API_KEY`, `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`.
See [DEPLOY.md](DEPLOY.md) for the Vercel and Render setup.

## Team

Co-founded by **Victor Haquin** and **Suvijay Mahendru** (co-founder and CTO).

<div align="center">

[Live site](https://kapsul-one.vercel.app) · [More projects](https://github.com/Suvijay14)

</div>
