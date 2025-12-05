from fastapi import APIRouter, Depends
from sqlmodel import Session, select, func
from database import get_session
from models import ChatMessage, LLMService
from datetime import datetime
from typing import List
from pydantic import BaseModel

router = APIRouter(prefix="/stats", tags=["stats"])

class ModelStats(BaseModel):
    service_id: int
    service_name: str
    model_name: str
    total_input_tokens: int
    total_output_tokens: int
    total_tokens: int

class DateStats(BaseModel):
    date: str
    service_name: str
    model_name: str
    input_tokens: int
    output_tokens: int
    total_tokens: int

@router.get("/by-model", response_model=List[ModelStats])
def get_stats_by_model(session: Session = Depends(get_session)):
    # Get all services
    services = session.exec(select(LLMService)).all()
    
    stats = []
    for service in services:
        # Aggregate tokens for this service
        messages = session.exec(
            select(ChatMessage).where(ChatMessage.service_id == service.id)
        ).all()
        
        total_input = sum(msg.input_tokens for msg in messages)
        total_output = sum(msg.output_tokens for msg in messages)
        
        stats.append(ModelStats(
            service_id=service.id,
            service_name=service.name,
            model_name=service.model_name,
            total_input_tokens=total_input,
            total_output_tokens=total_output,
            total_tokens=total_input + total_output
        ))
    
    return stats

@router.get("/by-date", response_model=List[DateStats])
def get_stats_by_date(session: Session = Depends(get_session)):
    # Get all messages with service info
    messages = session.exec(
        select(ChatMessage).where(ChatMessage.service_id.isnot(None))
    ).all()
    
    # Group by date and service
    date_service_map = {}
    for msg in messages:
        date_key = msg.created_at.strftime("%Y-%m-%d")
        service = session.get(LLMService, msg.service_id)
        
        if not service:
            continue
            
        key = (date_key, service.id, service.name, service.model_name)
        
        if key not in date_service_map:
            date_service_map[key] = {
                "input": 0,
                "output": 0
            }
        
        date_service_map[key]["input"] += msg.input_tokens
        date_service_map[key]["output"] += msg.output_tokens
    
    # Convert to list
    stats = []
    for (date, service_id, service_name, model_name), tokens in date_service_map.items():
        stats.append(DateStats(
            date=date,
            service_name=service_name,
            model_name=model_name,
            input_tokens=tokens["input"],
            output_tokens=tokens["output"],
            total_tokens=tokens["input"] + tokens["output"]
        ))
    
    # Sort by date descending
    stats.sort(key=lambda x: x.date, reverse=True)
    
    return stats
