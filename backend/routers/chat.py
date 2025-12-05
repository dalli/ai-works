from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from database import get_session
from models import ChatSession, ChatMessage, LLMService, ChatSessionReadWithMessages
from services.llm_provider import LLMFactory
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

router = APIRouter(prefix="/chat", tags=["chat"])

class ChatRequest(BaseModel):
    service_id: int
    message: str

class ChatMessageResponse(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime
    service_id: Optional[int]
    input_tokens: int
    output_tokens: int
    session_title: Optional[str] = None  # Include updated session title

@router.post("/sessions", response_model=ChatSession)
def create_session(title: str, session: Session = Depends(get_session)):
    chat_session = ChatSession(title=title)
    session.add(chat_session)
    session.commit()
    session.refresh(chat_session)
    return chat_session

@router.get("/sessions", response_model=list[ChatSession])
def read_sessions(session: Session = Depends(get_session)):
    return session.exec(select(ChatSession).order_by(ChatSession.created_at.desc())).all()

@router.get("/sessions/{session_id}", response_model=ChatSessionReadWithMessages)
def read_session(session_id: int, session: Session = Depends(get_session)):
    chat_session = session.get(ChatSession, session_id)
    if not chat_session:
        raise HTTPException(status_code=404, detail="Session not found")
    return chat_session

class SessionSettingsUpdate(BaseModel):
    system_instruction: Optional[str] = None
    temperature: Optional[float] = None
    max_tokens: Optional[int] = None

@router.patch("/sessions/{session_id}/settings", response_model=ChatSession)
def update_session_settings(
    session_id: int, 
    settings: SessionSettingsUpdate,
    db_session: Session = Depends(get_session)
):
    chat_session = db_session.get(ChatSession, session_id)
    if not chat_session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    if settings.system_instruction is not None:
        chat_session.system_instruction = settings.system_instruction
    if settings.temperature is not None:
        if not 0.0 <= settings.temperature <= 2.0:
            raise HTTPException(status_code=400, detail="Temperature must be between 0.0 and 2.0")
        chat_session.temperature = settings.temperature
    if settings.max_tokens is not None:
        if not 100 <= settings.max_tokens <= 32768:
            raise HTTPException(status_code=400, detail="Max tokens must be between 100 and 32768")
        chat_session.max_tokens = settings.max_tokens
    
    db_session.add(chat_session)
    db_session.commit()
    db_session.refresh(chat_session)
    return chat_session

@router.post("/sessions/{session_id}/messages", response_model=ChatMessageResponse)
async def send_message(session_id: int, request: ChatRequest, session: Session = Depends(get_session)):
    chat_session = session.get(ChatSession, session_id)
    if not chat_session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    # Check if this is the first user message and generate title if needed
    existing_messages = session.exec(
        select(ChatMessage).where(ChatMessage.session_id == session_id)
    ).all()
    
    updated_title = None
    if len(existing_messages) == 0:
        # Get the LLM service to generate a concise title
        llm_service = session.get(LLMService, request.service_id)
        if llm_service:
            try:
                provider = LLMFactory.get_provider(llm_service.provider)
                title_prompt = [
                    {"role": "user", "content": f"다음 질문을 10단어 이내의 간결한 제목으로 요약하세요. 제목만 출력하고 다른 설명은 하지 마세요:\n\n{request.message}"}
                ]
                title_text, _ = await provider.generate_response(llm_service.api_key, llm_service.base_url, llm_service.model_name, title_prompt)
                # Clean up the title (remove quotes, extra whitespace)
                title = title_text.strip().strip('"').strip("'")[:50]
                chat_session.title = title
                updated_title = title
                session.add(chat_session)
            except Exception as e:
                print(f"Title generation error: {str(e)}")
                import traceback
                traceback.print_exc()
                # Fallback to using first message if title generation fails
                title = request.message[:50]
                if len(request.message) > 50:
                    title += "..."
                chat_session.title = title
                updated_title = title
                session.add(chat_session)
    
    # Save user message
    user_msg = ChatMessage(role="user", content=request.message, session_id=session_id)
    session.add(user_msg)
    session.commit()
    session.refresh(user_msg)

    # Get history for context
    history_msgs = session.exec(select(ChatMessage).where(ChatMessage.session_id == session_id).order_by(ChatMessage.created_at)).all()
    messages_payload = [{"role": m.role, "content": m.content} for m in history_msgs]

    # Call LLM
    try:
        llm_service = session.get(LLMService, request.service_id)
        if not llm_service:
            raise HTTPException(status_code=404, detail="LLM Service not found")
        
        provider = LLMFactory.get_provider(llm_service.provider)
        response_text, usage = await provider.generate_response(
            llm_service.api_key, 
            llm_service.base_url, 
            llm_service.model_name, 
            messages_payload,
            temperature=chat_session.temperature,
            max_tokens=chat_session.max_tokens or 1024,
            system_instruction=chat_session.system_instruction
        )
    except HTTPException:
        raise
    except Exception as e:
        print(f"LLM call error: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

    # Save assistant message
    assistant_msg = ChatMessage(
        role="assistant", 
        content=response_text, 
        session_id=session_id,
        service_id=request.service_id,
        input_tokens=usage.get("prompt_tokens", 0),
        output_tokens=usage.get("completion_tokens", 0)
    )
    session.add(assistant_msg)
    
    # Update session totals
    chat_session.total_input_tokens += usage.get("prompt_tokens", 0)
    chat_session.total_output_tokens += usage.get("completion_tokens", 0)
    session.add(chat_session)
    
    session.commit()
    session.refresh(assistant_msg)

    # Return response with updated title
    return ChatMessageResponse(
        id=assistant_msg.id,
        role=assistant_msg.role,
        content=assistant_msg.content,
        created_at=assistant_msg.created_at,
        service_id=assistant_msg.service_id,
        input_tokens=assistant_msg.input_tokens,
        output_tokens=assistant_msg.output_tokens,
        session_title=updated_title
    )
