# FastAPI Postgres Template

A starter template for FastAPI projects with authentication already set up: **fastapi-users** (JWT), async SQLAlchemy on **PostgreSQL**, Docker Compose, and **pytest** tests for register and login. Create a new repo from it and start building your own endpoints and models.

## What's included

- User registration, login, password reset, email verification and user management (fastapi-users, JWT Bearer)
- Async SQLAlchemy with PostgreSQL (`asyncpg`)
- `Dockerfile` and `compose.yaml` (Postgres 17 + app)
- Config through `.env`
- Pytest suite on a separate SQLite test database (no Postgres needed to run tests)
- Dependencies managed with [uv](https://docs.astral.sh/uv/)

## Quick start

### Option A: app locally, Postgres in Docker

```bash
uv sync
cp .env.example .env     # then set your own SECRET
docker compose up -d db
uv run main.py
```

Docs: http://localhost:8000/docs

Postgres is exposed on host port `5433`, so it does not clash with a local Postgres on `5432`.

### Option B: everything in Docker

Create `.env.docker` (it is gitignored):

```env
SECRET='change-me'
DATABASE_URL=postgresql+asyncpg://postgres:postgres@db:5432/app
```

Then:

```bash
docker compose up --build
```

Docs: http://localhost:8000/docs

Tables are created on startup (`create_db_and_tables` in the app lifespan). Data lives in the `pgdata` volume; `docker compose down -v` wipes it.

## Using this template

1. Click **Use this template** → **Create a new repository** on GitHub
2. Clone your new repo and follow the quick start above

Or from the CLI:

```bash
gh repo create NEW_PROJECT --template YOUR_USERNAME/fastapi-postgre-template --private --clone
```

### After creating a project

- [ ] Rename the project in `pyproject.toml` and this README
- [ ] Set your own `SECRET` in `.env` and `.env.docker` (never commit them)
- [ ] Change the Postgres password in `compose.yaml` and `DATABASE_URL`
- [ ] Run `uv run pytest` to check that everything works
- [ ] Delete the example parts you don't need (e.g. `/authenticated-route`)

## Project structure

```
.
├── app/
│   ├── app.py        # FastAPI app, routers included here
│   ├── db.py         # engine, sessions, create_db_and_tables
│   ├── models.py     # Base and database models (User, ...)
│   ├── routes.py     # your own endpoints (APIRouter)
│   ├── schemas.py    # Pydantic schemas
│   └── users.py      # fastapi-users setup, JWT backend
├── test/
│   ├── conftest.py   # test client and test database
│   └── test_app.py   # register and login tests
├── main.py           # entry point (uvicorn)
├── Dockerfile
├── compose.yaml
├── .env.example
├── pyproject.toml
└── uv.lock
```

## Extending the template

**Add endpoints:** put them on the router in `app/routes.py`. It is already included in `app/app.py`.

```python
from fastapi import Depends
from app.users import current_active_user

@router.get("/me/hello")
async def hello(user = Depends(current_active_user)):
    return {"message": f"Hello {user.email}!"}
```

**Add a model:** define it in `app/models.py` under `Base`. Tables are created automatically on startup:

```python
from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

class Post(Base):
    __tablename__ = "posts"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
```

If you put models in separate files, import them in `db.py` so they register in `Base.metadata`.

> `create_all` only creates missing tables. After changing columns of an existing model, drop the table (or `docker compose down -v`), or set up Alembic migrations.

## Endpoints

| Method | Path                            | Description                                                         |
|--------|---------------------------------|---------------------------------------------------------------------|
| POST   | `/auth/register`                | Register (JSON: `email`, `password`)                                |
| POST   | `/auth/jwt/login`               | Log in (form data: `username` = email, `password`), returns `access_token` |
| POST   | `/auth/jwt/logout`              | Log out                                                             |
| POST   | `/auth/forgot-password`         | Request a reset token (printed to the console)                      |
| POST   | `/auth/reset-password`          | Reset password with the token                                       |
| POST   | `/auth/request-verify-token`    | Request a verification token (printed to the console)               |
| POST   | `/auth/verify`                  | Verify email with the token                                         |
| GET/PATCH | `/users/me`                  | Current user                                                        |
| GET/PATCH/DELETE | `/users/{id}`         | User by id (superuser only)                                         |
| GET    | `/authenticated-route`          | Example protected route                                             |

Protected routes need the header `Authorization: Bearer <access_token>`. Tokens expire after 1 hour.

Reset and verification tokens are only printed (see `UserManager` in `app/users.py`). Hook up an email sender there before production.

## Tests

```bash
uv run pytest
```

Tests use a separate SQLite database (`test.db`), created and dropped for each test, so Postgres does not need to run and dev data stays untouched. `DATABASE_URL` must still be set (e.g. via `.env`), because `app/db.py` reads it on import.

- register: success (`201`), duplicate email (`400`)
- login: success (`200`), token returned, wrong password (`400`), unknown email (`400`)

Add new tests to `test/test_app.py` using the `client` fixture from `conftest.py`.

## Environment variables

| Variable       | Description                          | Example                                                      |
|----------------|--------------------------------------|--------------------------------------------------------------|
| `SECRET`       | Secret for signing JWT and tokens    | `change-me`                                                  |
| `DATABASE_URL` | Database connection string (required) | `postgresql+asyncpg://postgres:postgres@localhost:5433/app` |

Generate a secret:

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```
