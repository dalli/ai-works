from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from database import get_session
from models import LLMService
from services.llm_provider import LLMFactory
from pydantic import BaseModel
from typing import Optional, List

router = APIRouter(prefix="/services", tags=["services"])

class ValidateRequest(BaseModel):
    provider: str
    api_key: str
    base_url: Optional[str] = None

@router.post("/", response_model=LLMService)
def create_service(service: LLMService, session: Session = Depends(get_session)):
    session.add(service)
    session.commit()
    session.refresh(service)
    return service

@router.get("/", response_model=list[LLMService])
def read_services(session: Session = Depends(get_session)):
    services = session.exec(select(LLMService)).all()
    return services

@router.delete("/{service_id}")
def delete_service(service_id: int, session: Session = Depends(get_session)):
    service = session.get(LLMService, service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
    session.delete(service)
    session.commit()
    return {"ok": True}

@router.post("/fetch-models", response_model=List[str])
async def fetch_models(request: ValidateRequest):
    try:
        provider = LLMFactory.get_provider(request.provider)
        models = await provider.list_models(request.api_key, request.base_url)
        return models
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
