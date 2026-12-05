from fastapi import FastAPI
from app.routers import events

from app.routers import event_tasks
app.include_router(event_tasks.router) 
app = FastAPI()
app.include_router(events.router)