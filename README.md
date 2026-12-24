# Multi-Docker Fibonacci Calculator

[![complex-fibonacci-ci](https://github.com/rgjr/multi-docker/actions/workflows/complex-fibonacci-ci.yml/badge.svg)](https://github.com/rgjr/multi-docker/actions/workflows/complex-fibonacci-ci.yml)

A Fibonacci calculator built from several small services, each running in its own Docker container. Enter an index, and a background worker calculates the value at that position in the sequence.

It's more complex than a Fibonacci calculator needs to be. The point is to show a multi-container app with routing, a message queue, persistent storage and automated image builds.

## Architecture

```mermaid
flowchart LR
    Browser --> nginx
    nginx -->|/| client[React client]
    nginx -->|/api| api[Express API]
    api -->|submitted indexes| postgres[(Postgres)]
    api <-->|calculated values| redis[(Redis)]
    redis -->|insert event| worker[Worker]
    worker -->|result| redis
```

| Service | Folder | Role |
|---|---|---|
| `nginx` | `nginx/` | Routes `/` to the client and `/api` to the API |
| `client` | `client/` | React front end |
| `api` | `server/` | Express API that validates and stores submitted indexes |
| `worker` | `worker/` | Listens for new indexes and calculates their values |
| `postgres` | n/a | Stores every index that has been submitted |
| `redis` | n/a | Stores calculated values and passes new indexes to the worker |

### How a request works

1. The client sends an index to `POST /api/values`.
2. The API saves the index in Postgres, adds a placeholder to Redis and publishes an `insert` event.
3. The worker receives the event, calculates the value and saves it in Redis.
4. The client loads the submitted indexes and calculated values from the API.

## Getting started

You need [Docker](https://docs.docker.com/get-docker/) with Docker Compose.

```bash
git clone https://github.com/rgjr/multi-docker.git
cd multi-docker
docker compose up --build
```

Open http://localhost:3050, enter an index from 0 to 40 and submit it. Refresh the page to see the result.

Source folders are mounted into the containers, so code changes are picked up without a rebuild. After changing a `package.json`, rebuild and replace the old `node_modules` volumes:

```bash
docker compose up --build -V
```

To stop the app:

```bash
docker compose down
```

## API

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/values/all` | Every submitted index |
| `GET` | `/api/values/current` | Calculated values, keyed by index |
| `POST` | `/api/values` | Submits an index, for example `{ "index": 7 }` |

Indexes above 40 are rejected with a `422` response, because the worker uses a deliberately slow recursive calculation. The sequence starts at index 0 with `1, 1, 2, 3, 5`.

## Configuration

The services are configured with environment variables. `docker-compose.yml` sets them for local development.

| Variable | Used by | Local value |
|---|---|---|
| `REDIS_HOST` | API, worker | `redis` |
| `REDIS_PORT` | API, worker | `6379` |
| `PGHOST` | API | `postgres` |
| `PGPORT` | API | `5432` |
| `PGUSER` | API | `postgres` |
| `PGDATABASE` | API | `postgres` |
| `PGPASSWORD` | API | `postgres_password` |

The password above is for local development only. When `NODE_ENV=production`, the API connects to Postgres over SSL.

## Tests

The client tests run in a container, the same way they do in CI:

```bash
docker build -t react-test -f client/Dockerfile.dev ./client
docker run --rm -e CI=true react-test npm test -- --coverage
```

## CI and Docker images

[GitHub Actions](.github/workflows/complex-fibonacci-ci.yml) runs on every push and pull request to `master`:

1. **`test`** builds the client's development image and runs its tests.
2. **`build`** runs if the tests pass and builds the production images. On a push, it also publishes them to Docker Hub.

Each service has a `Dockerfile` for production and a `Dockerfile.dev` for local development. The published images are:

- [`multi-client`](https://hub.docker.com/r/hellscaper/multi-client)
- [`multi-nginx`](https://hub.docker.com/r/hellscaper/multi-nginx)
- [`multi-server`](https://hub.docker.com/r/hellscaper/multi-server)
- [`multi-worker`](https://hub.docker.com/r/hellscaper/multi-worker)

They are built for `linux/amd64`. On an ARM machine, such as an Apple Silicon Mac, add `--platform linux/amd64` when pulling them.

Publishing requires two repository secrets: `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`.
