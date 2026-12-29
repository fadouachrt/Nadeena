import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Make sure .env file exists, it loads variables here
load_dotenv(Path(__file__).resolve().parents[1] / ".env")

from app.routers import (  # noqa: E402 - load_dotenv above must run first
    auth,
    departments,
    event_lifecycle,
    event_tasks,
    events,
    finance,
    members,
)

app = FastAPI()
cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)
app.include_router(departments.router)
app.include_router(events.router)
app.include_router(event_lifecycle.router)
app.include_router(event_tasks.router)
app.include_router(finance.router)
app.include_router(members.router)
