from fastapi import FastAPI
from app.routers import events


app = FastAPI()
app.include_router(events.router)
from app.routers import event_tasks
app.include_router(event_tasks.router) 