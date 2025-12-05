from typing import Optional, List
from datetime import datetime
from sqlmodel import Field, SQLModel, Relationship

class LLMServiceBase(SQLModel):
    name: str = Field(index=True)
    provider: str  # openai, anthropic, gemini, ollama
    model_name: str
    api_key: str
    base_url: Optional[str] = None

class LLMService(LLMServiceBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)

class ChatSessionBase(SQLModel):
    title: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    total_input_tokens: int = Field(default=0)
    total_output_tokens: int = Field(default=0)
    # LLM settings per session
    system_instruction: Optional[str] = None
    temperature: Optional[float] = Field(default=0.7, ge=0.0, le=2.0)
    max_tokens: Optional[int] = Field(default=8192, ge=100, le=32768)

class ChatSession(ChatSessionBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    messages: List["ChatMessage"] = Relationship(back_populates="session")

class ChatMessageBase(SQLModel):
    role: str # user, assistant
    content: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    session_id: Optional[int] = Field(default=None, foreign_key="chatsession.id")
    service_id: Optional[int] = Field(default=None, foreign_key="llmservice.id")
    input_tokens: int = Field(default=0)
    output_tokens: int = Field(default=0)

class ChatMessage(ChatMessageBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    session: Optional[ChatSession] = Relationship(back_populates="messages")

class ChatSessionReadWithMessages(ChatSessionBase):
    id: int
    messages: List[ChatMessage] = []
