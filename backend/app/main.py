import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import event_lifecycle, event_tasks, events, finance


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
app.include_router(events.router)
app.include_router(event_lifecycle.router)
app.include_router(event_tasks.router)
app.include_router(finance.router)