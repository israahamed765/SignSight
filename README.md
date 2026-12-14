# SignSight

**Real-Time Arabic Sign Language Translation + Digital Learning Platform (LMS)**  
نظام ترجمة لغة الإشارة العربية المباشرة + منصة تعليم رقمي متكاملة

[![Next.js](https://img.shields.io/badge/Frontend-Next.js_16-black)](#tech-stack)
[![Strapi](https://img.shields.io/badge/CMS-Strapi_5-4945ff)](#tech-stack)
[![FastAPI](https://img.shields.io/badge/AI-FastAPI-009688)](#tech-stack)
[![MediaPipe](https://img.shields.io/badge/Vision-MediaPipe-4285F4)](#tech-stack)
[![License](https://img.shields.io/badge/Type-Graduation_Project-orange)](#)

> Full-stack monorepo that combines **live webcam sign recognition**, **custom gesture training**, and a **teacher/student LMS** — designed as a real product architecture, not a single demo script.

**Portfolio case study (AR + EN summary):** [`PORTFOLIO_CASE_STUDY.md`](./PORTFOLIO_CASE_STUDY.md)

**Live demo:** _Add your public URL here_ (local run + Cloudflare tunnel supported — see [`deploy/`](./deploy/))

---

## Why this project matters

Arabic sign communication and learning often depend on human interpreters or generic recognition tools that:

- are hard to retrain for **local vocabulary**
- ignore **hand location relative to the face/mouth** (critical for many Arabic signs)
- separate recognition from a real **teaching workflow**

**SignSight** addresses these gaps in one system: live translation, trainable dictionary, and LMS portals for students and teachers.

---

## Features

### Live translation
- Webcam-based recognition in the browser
- MediaPipe Hands + Face Mesh feature extraction on the client
- FastAPI match engine with **DTW** (Dynamic Time Warping) + finger/zone rules
- Low-latency **WebSocket** channel (`/ws/translate`)

### Custom AI training
- Upload training videos via Strapi
- Extract normalized hand sequences (keypoints)
- Persist vocabulary in Strapi (`extracted_keypoints`) and sync into the AI gesture DB

### LMS (Student / Teacher)
- Auth: register, login, password reset, optional OAuth
- Student dashboard: dictionary, lessons, practice, quizzes, saved sessions
- Teacher portal: lessons, sessions, students, training, live translate
- Live class rooms via **Jitsi Meet** embed
- Teacher registration gated by **invite codes**

### Marketing site
- Home, About, Features, Contact pages

---

## Architecture

```
┌─────────────────────────┐
│  Next.js (port 3000)    │  UI + MediaPipe in browser
│  SignSightfront-main    │
└───────────┬─────────────┘
            │ REST (JWT) + WebSocket
┌───────────▼─────────────┐     ┌──────────────────────────┐
│  Strapi 5 (port 1337)   │◄───►│  FastAPI AI (port 8000)  │
│  Users, LMS, media,     │     │  DTW match + video train │
│  keypoints storage      │     │  ai/sign_engine.py       │
└───────────┬─────────────┘     └──────────────────────────┘
            │
     SQLite (local) / PostgreSQL (cloud-ready)
```

**Separation of concerns:** the frontend owns UX + landmark extraction; Strapi owns content and users; FastAPI owns matching and video feature processing.

---

## Tech stack

| Layer | Technologies |
|-------|----------------|
| Frontend | Next.js 16, React 19, Tailwind CSS 4, Axios, React Query, Zod |
| Computer vision (client) | MediaPipe Hands / Face Mesh / Pose, TensorFlow.js |
| Backend / CMS | Strapi 5, Users & Permissions, Nodemailer |
| AI engine | FastAPI, Uvicorn WebSockets, NumPy, OpenCV, MediaPipe |
| Matching | Custom DTW + explainable rules |
| Live sessions | Jitsi Meet |
| Database | SQLite (default) · PostgreSQL (`pg`) for cloud |
| Ops | Dockerfiles, Vercel config, GCP Cloud Run scripts, Cloudflare tunnel |

---

## Repository structure

```
SignSight/
├── SignSightfront-main/   # Next.js app
├── SignSightbackend/      # Strapi + FastAPI entry (main.py)
├── ai/                    # Hand/face detectors, sign_engine, gesture_db
├── deploy/                # Demo tunnel, GCP, OAuth, free-deploy guides
├── docs/                  # Graduation presentation (AR/EN)
├── scripts/               # Helper scripts
├── start.ps1              # One-command local startup (Windows)
├── PORTFOLIO_CASE_STUDY.md
└── README.md
```

---

## Quick start (local)

**Requirements:** Node.js 20+, Python 3.11+, npm

```powershell
# From repo root
npm install
npm install --prefix SignSightbackend
npm install --prefix SignSightfront-main
npm run setup:ai

# Copy env examples and fill secrets
copy SignSightbackend\.env.example SignSightbackend\.env
copy SignSightfront-main\.env.example SignSightfront-main\.env.local

# Run all three services
.\start.ps1
# or: npm run dev
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Strapi Admin | http://localhost:1337/admin |
| FastAPI | http://localhost:8000 |

### Public demo link (committee / interview)

```powershell
.\start.ps1
.\deploy\demo-tunnel.ps1
```

Creates a temporary `https://*.trycloudflare.com` URL while your machine is running.

---

## Security highlights

- Secrets excluded via `.gitignore` (`.env`, invite codes, uploads, binary docs)
- Route protection middleware for `/dashboard`, `/teacher`, `/student`
- JWT session for API calls; teacher invite codes for teacher signup
- Server-to-server `AI_API_KEY` / `STRAPI_INTERNAL_TOKEN`
- CORS + WebSocket origin checks (including tunnel host patterns for demos)
- Video URL validation (Strapi host only) and word-label sanitization
- Security headers in Next.js (`X-Frame-Options`, `nosniff`, Referrer-Policy, Permissions-Policy)

Details: [`PORTFOLIO_CASE_STUDY.md`](./PORTFOLIO_CASE_STUDY.md) §03

---

## Deployment notes

| Target | What works |
|--------|------------|
| **Local + Cloudflare tunnel** | Full stack (recommended for demos) |
| **Vercel** | Frontend only — set Root Directory to `SignSightfront-main` |
| **Railway / GCP / Docker** | Scripts and Dockerfiles for Strapi + FastAPI + Postgres |

Vercel alone cannot host Strapi + FastAPI + DB. See:

- [`deploy/FREE-DEPLOY-AR.md`](./deploy/FREE-DEPLOY-AR.md)
- [`deploy/GCP-DEPLOY-AR.md`](./deploy/GCP-DEPLOY-AR.md)

---

## Documentation

| Doc | Description |
|-----|-------------|
| [`PORTFOLIO_CASE_STUDY.md`](./PORTFOLIO_CASE_STUDY.md) | Hiring / portfolio case study (Arabic + English summary) |
| [`docs/SignSight-Graduation-Presentation-AR-EN.md`](./docs/SignSight-Graduation-Presentation-AR-EN.md) | Defense slides content (AR/EN) |
| [`SignSightfront-main/FRONTEND_CODEMAP.md`](./SignSightfront-main/FRONTEND_CODEMAP.md) | URL → file map |
| [`deploy/KEYPOINTS-PIPELINE-AR.md`](./deploy/KEYPOINTS-PIPELINE-AR.md) | Hand keypoints pipeline |
| [`deploy/OAUTH-SETUP-AR.md`](./deploy/OAUTH-SETUP-AR.md) | Google / Facebook OAuth setup |

---

## Engineering ownership

Designed and developed as a **three-service product**: UI, CMS/API, and AI engine — including auth/roles, live class integration, gesture training sync, security baseline, and runnable demo/deploy paths.

Generative AI may assist with drafting; **final architecture decisions, live testing, and GitHub delivery remain the developer’s responsibility.**

---

## Author

**GitHub:** [israahamed765](https://github.com/israahamed765)  
**Repository:** [SignSight](https://github.com/israahamed765/SignSight)

---

## License

Graduation / academic project. Ask the author before commercial reuse.
)
