
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import text

from backend.app.core.database import engine, Base, get_db

# Import all models so SQLAlchemy registers their database tables
from backend.app.models import (
    Laboratory,
    Equipment,
    AIUsage,
    User,
    TokenSession
)

# Import API routers
from backend.app.api.laboratories import router as laboratory_router
from backend.app.api.equipment import router as equipment_router
from backend.app.api.chemicals import router as chemical_router
from backend.app.api.inspections import router as inspection_router
from backend.app.api.auth import router as auth_router


app = FastAPI(
    title="LabGuard AI",
    description="AI-Powered Laboratory Safety, Equipment Monitoring and Compliance Management System",
    version="1.0.0"
)


# Register API routers
app.include_router(auth_router)
app.include_router(laboratory_router)
app.include_router(equipment_router)
app.include_router(chemical_router)
app.include_router(inspection_router)


# Frontend connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)


@app.get("/")
def home():
    return {
        "message": "Welcome to LabGuard AI Backend",
        "status": "running",
        "project": "LabGuard AI"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "LabGuard AI API"
    }


@app.get("/db-check")
def database_check(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {
        "status": "connected",
        "database": "SQLite",
        "message": "LabGuard AI database connection successful"
    }
