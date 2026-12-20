# Apples Web Application — Containerized IaC Architecture

A containerized "Hello World" web application displaying the number of apples stored in MongoDB, fully provisioned from scratch as Infrastructure as Code (IaC) using Docker, Docker Compose, Nginx, Node.js, and GitHub Actions.

## Quick Start (Provision & Test from Scratch)

### Prerequisites
- Linux host (tested on Ubuntu 22.04 LTS)
- Docker Engine & Docker Compose v2+
- `curl`

### One-Command Provisioning
```bash
./scripts/provision.sh
```

### Run Automated Verification Tests
```bash
./scripts/test.sh
```

Open in your browser or test via `curl`:
```bash
curl http://localhost:8080/
```

To tear down the environment completely (including database volumes):
```bash
docker compose down -v --remove-orphans
```

---

## Architecture & Network Topology

```mermaid
flowchart LR
    Client["Client / Browser<br/>HTTP :8080"]

    subgraph Host["Linux Docker Host"]
        subgraph FrontendNet["frontend-net (Bridge Network)"]
            Nginx["apples-nginx-lb<br/>nginx:1.27-alpine<br/>Port 80 (Round-Robin LB)"]
            App1["apples-app-1<br/>node:20-alpine<br/>Express API :3000"]
            App2["apples-app-2<br/>node:20-alpine<br/>Express API :3000"]
        end

        subgraph BackendNet["backend-net (Internal Bridge Network)"]
            Mongo["apples-mongo<br/>mongo:7<br/>Port 27017 (No host port)"]
            Vol[("mongo_data<br/>Docker Volume")]
            Seed["init-mongo.js<br/>Auto Seed on First Boot"]
        end
    end

    Client -->|"HTTP :8080 to :80"| Nginx
    Nginx -->|"HTTP :3000"| App1
    Nginx -->|"HTTP :3000"| App2
    App1 -->|"Mongo Wire Protocol :27017"| Mongo
    App2 -->|"Mongo Wire Protocol :27017"| Mongo
    Seed -.->|"docker-entrypoint-initdb.d"| Mongo
    Mongo --- Vol
```

---

## Components & Design Decisions

| Component | Image / Tech | Role & Key Design Decisions |
| :--- | :--- | :--- |
| **Load Balancer** | `nginx:1.27-alpine` | Single public entry point (`:8080 -> :80`). Distributes requests via Round-Robin across `app-1` and `app-2` with automatic failover (`proxy_next_upstream`). |
| **Web App (x2)** | `node:20-alpine` (Express) | Two stateless replicas (`app-1`, `app-2`) running as non-root (`USER node`). Includes DB connection retry logic, `/health` DB ping endpoint, and graceful `SIGTERM` shutdown. |
| **Database** | `mongo:7` | Stores the `fruits_db.fruits` collection. Automatically seeded on first startup via `mongo/init-mongo.js` mounted to `/docker-entrypoint-initdb.d/` (read-only). |
| **Network Isolation** | `frontend-net` & `backend-net` | `backend-net` is configured with `internal: true`. MongoDB has no published host port and is unreachable from Nginx. |
| **Orchestration** | `docker-compose.yml` | Healthcheck-driven startup order (`mongo` -> `app-1/2` -> `nginx`) ensures zero race conditions during provisioning. |
| **CI Pipeline** | GitHub Actions | `.github/workflows/ci.yml` provisions the full stack from scratch and runs `./scripts/test.sh` on every push and Pull Request to `main`. |

---

## API Endpoints

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/` | `GET` | Returns the HTML "Hello World" page with the live count of apples from MongoDB (`5`) and the serving container hostname. |
| `/api/apples` | `GET` | Returns the apples document as JSON along with `servedBy` for load-balancing verification. |
| `/health` | `GET` | Verifies live MongoDB connectivity via `ping` (used by Docker Healthcheck). |
| `/nginx-health` | `GET` | Nginx self-health endpoint returning `200 healthy`. |

---

## Project Structure

```text
.
├── .github/workflows/ci.yml   # Automated CI pipeline
├── app/
│   ├── Dockerfile             # Non-root, layer-cached Node.js Alpine image
│   ├── package.json           # Express & MongoDB driver dependencies
│   └── server.js              # Application logic, retry & graceful shutdown
├── mongo/
│   └── init-mongo.js          # Automatic database seed script
├── nginx/
│   └── nginx.conf             # Round-Robin load balancer configuration
├── scripts/
│   ├── provision.sh           # Clean from-scratch provisioning script
│   └── test.sh                # Automated end-to-end verification suite
├── .env.example               # Configurable environment variables
├── docker-compose.yml         # Full multi-container & network definition
└── README.md                  # Documentation & architecture diagram
```

---

## AI Usage Disclosure

In accordance with the exercise guidelines: AI assistance (Gemini) was used during development to help draft boilerplate configuration files, refine shell test scripts, and structure documentation. The architecture design, container networking, component integration, and end-to-end validation on Ubuntu were reviewed, executed, and verified hands-on.
