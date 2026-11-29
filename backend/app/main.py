from __future__ import annotations

from contextlib import asynccontextmanager
import json
import logging
import os

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from .models import ScamCheck
from .risk_engine import analyze_message
from .schemas import CheckCreate, CheckList, CheckResponse

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("ruko")


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="RUKO API",
    description="Local-first scam-awareness checks for the RUKO prototype.",
    version="0.1.0",
    lifespan=lifespan,
)
origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(SQLAlchemyError)
async def database_error_handler(request: Request, exc: SQLAlchemyError):
    logger.exception("Database operation failed on %s", request.url.path, exc_info=exc)
    return JSONResponse(status_code=503, content={"detail": "RUKO storage is temporarily unavailable. Please try again."})


@app.get("/api/health", tags=["health"])
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        logger.exception("Health check database query failed", exc_info=exc)
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
    return {"status": "ok", "service": "ruko-api", "database": "ok"}


@app.get("/api/v1/health", tags=["health"])
def versioned_health(db: Session = Depends(get_db)):
    return health(db)


@app.post("/api/v1/checks", response_model=CheckResponse, status_code=201, tags=["checks"])
def create_check(payload: CheckCreate, db: Session = Depends(get_db)):
    result = analyze_message(payload.message)
    record = ScamCheck(
        message=payload.message,
        risk_level=result["risk_level"],
        score=result["score"],
        indicators_json=json.dumps(result["indicators"], ensure_ascii=False),
        advice_json=json.dumps(result["advice"], ensure_ascii=False),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return CheckResponse.from_record(record)


@app.get("/api/v1/checks", response_model=CheckList, tags=["checks"])
def list_checks(limit: int = Query(default=5, ge=1, le=50), db: Session = Depends(get_db)):
    records = db.query(ScamCheck).order_by(ScamCheck.created_at.desc(), ScamCheck.id.desc()).limit(limit).all()
    return CheckList(items=[CheckResponse.from_record(record) for record in records])
