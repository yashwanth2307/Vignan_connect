# V-Connect 2.0 — RAG, LangChain, Docker, AWS, Prometheus, Grafana & Kubernetes Guide

This guide explains **what** each technology does inside V-Connect 2.0, **how** it is wired into your codebase, and **exact commands** to run and deploy everything step by step.

---

## 1. Architecture Overview

```text
Next.js 14 (web)  --->  NestJS API (backend)  --->  PostgreSQL (Neon / pgvector) + Redis
                             |
                             +---> LangChain + Gemini RAG (/api/rag/*)
                             +---> AWS S3 File Storage (with local disk fallback)
                             +---> Prometheus Metrics (/api/metrics) ---> Grafana Dashboards
```

---

## 2. RAG + LangChain (`backend/src/rag/`)

### What It Does
Standard AI chat only reads SQL rows. **RAG (Retrieval-Augmented Generation)** lets V-Connect read **uploaded PDFs, syllabi, circulars, and college handbooks**, split them into chunks, convert them into embeddings, and answer questions with citations.

### Files Implemented
- `backend/src/rag/rag.service.ts` — Uses `@langchain/textsplitters` (`RecursiveCharacterTextSplitter`, 800 chars, 120 overlap) + `@langchain/google-genai` (`text-embedding-004` + `gemini-2.5-flash`) with an automatic lexical fallback if `GEMINI_API_KEY` is not set.
- `backend/src/rag/rag.controller.ts` — Endpoints:
  - `POST /api/rag/index-text` (Admin/Principal/HOD/Faculty): index circulars, rules, or syllabus text.
  - `POST /api/rag/index-material/:materialId` (Faculty/HOD/Admin): extract & index an uploaded LMS PDF.
  - `POST /api/rag/query` (All authenticated users): answers questions with **strict `sectionId` isolation** for students.
  - `GET /api/rag/stats`: returns total indexed documents & vector chunks.
- `rag_document_chunks` table — automatically created on backend startup in `backend/src/prisma/prisma.service.ts`.

### How to Test RAG
1. Set `GEMINI_API_KEY` in `backend/.env` (or Render Environment).
2. Index a policy or syllabus:
   `POST /api/rag/index-text` with `{ "sourceTitle": "R23 Attendance Rules", "text": "Students must maintain 75% attendance..." }`
3. Ask a question:
   `POST /api/rag/query` with `{ "question": "What is the minimum attendance required in R23?" }`

---

## 3. AWS S3 Permanent File Storage (`backend/src/storage/`)

### Why We Need It
Free/ephemeral containers (like Render) wipe local `./uploads/` folders on restart. **AWS S3** keeps uploaded LMS PDFs, group assignments, exam answer scripts, and photos permanently.

### How It Works
- `backend/src/storage/storage.service.ts` checks for `AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY`.
- If set, `uploadBuffer()` uploads to S3 and generates time-limited **presigned download URLs** (`getPresignedDownloadUrl()`).
- If not set, it falls back seamlessly to `./uploads/` so local development continues to work with zero AWS setup.

### AWS S3 Setup Steps
1. In AWS Console -> **S3** -> **Create bucket** (e.g. `vignan-connect-uploads`, region `ap-south-1`, keep **Block all public access** ON).
2. In AWS Console -> **IAM** -> **Users** -> create user `vconnect-s3-app` with `AmazonS3FullAccess` (or scoped `PutObject`/`GetObject` on your bucket) -> create Access Key.
3. Add to `.env` or Kubernetes Secret:
   ```env
   AWS_REGION=ap-south-1
   AWS_S3_BUCKET=vignan-connect-uploads
   AWS_ACCESS_KEY_ID=your-key
   AWS_SECRET_ACCESS_KEY=your-secret
   ```

---

## 4. Docker & Docker Compose (`backend/Dockerfile`, `web/Dockerfile`, `docker-compose.yml`)

### What It Does
Packages `backend`, `web`, `postgres` (`pgvector/pgvector:pg16`), `redis`, `prometheus`, and `grafana` into reproducible containers so it runs identically on your laptop, EC2, or Kubernetes.

### Run Everything Locally with Docker
From `D:\vignan_connect`:
```bash
docker compose up --build -d
```
Services started:
- Frontend (`web`): `http://localhost:3000`
- Backend API (`backend`): `http://localhost:4000/api`
- Prometheus: `http://localhost:9090`
- Grafana: `http://localhost:3002` (login: `admin` / `admin123`)

Stop everything cleanly:
```bash
docker compose down
```

---

## 5. Prometheus + Grafana (`backend/src/metrics/` & `monitoring/`)

### How Metrics Flow
1. `MetricsInterceptor` (`backend/src/metrics/metrics.interceptor.ts`) measures every HTTP request's duration and status code.
2. `GET /api/metrics` (`backend/src/metrics/metrics.controller.ts`) exports:
   - `vconnect_http_requests_total`
   - `vconnect_http_request_duration_seconds`
   - Node.js CPU, resident memory, and event-loop lag.
3. `monitoring/prometheus.yml` scrapes `backend:4000/api/metrics` every 15 seconds.
4. `monitoring/grafana/dashboards/vconnect-overview.json` automatically loads a dashboard showing **Requests/sec**, **5xx Error %**, **Memory (MB)**, and **P95 Latency**.

---

## 6. Kubernetes (`k8s/`) & AWS EKS Deployment

### Files Created
- `k8s/namespace.yaml` — isolates everything under namespace `vconnect`.
- `k8s/configmap-and-secrets.yaml` — non-secret config + secret template (`DATABASE_URL`, JWT secrets, `GEMINI_API_KEY`, AWS keys).
- `k8s/redis.yaml` — Redis deployment + service.
- `k8s/backend.yaml` — 2 backend replicas + readiness/liveness probes + **HorizontalPodAutoscaler** (auto-scales 2 -> 8 pods at 70% CPU).
- `k8s/web.yaml` — 2 Next.js replicas + AWS ALB **Ingress** routing `/api` to backend and `/` to web.
- `k8s/monitoring.yaml` — Prometheus + Grafana inside the cluster.

### Step-by-Step: Run on Local Kubernetes (Docker Desktop / Minikube)
```bash
docker build -t vconnect-backend:latest ./backend
docker build -t vconnect-web:latest ./web
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap-and-secrets.yaml
kubectl apply -f k8s/redis.yaml
kubectl apply -f k8s/backend.yaml
kubectl apply -f k8s/web.yaml
kubectl apply -f k8s/monitoring.yaml
kubectl get pods -n vconnect
```

### Step-by-Step: Deploy to AWS (ECR + EKS)
1. **Create ECR repos & push images**:
   ```bash
   aws ecr create-repository --repository-name vconnect-backend --region ap-south-1
   aws ecr create-repository --repository-name vconnect-web --region ap-south-1
   aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com
   docker tag vconnect-backend:latest <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/vconnect-backend:latest
   docker tag vconnect-web:latest <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/vconnect-web:latest
   docker push <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/vconnect-backend:latest
   docker push <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/vconnect-web:latest
   ```
2. **Create an EKS cluster** (`eksctl create cluster --name vconnect-prod --region ap-south-1 --nodes 2 --node-type t3.medium`).
3. Update `image:` in `k8s/backend.yaml` & `k8s/web.yaml` with your ECR URIs and real secrets in `k8s/configmap-and-secrets.yaml`.
4. Apply the manifests with `kubectl apply -f k8s/`.
