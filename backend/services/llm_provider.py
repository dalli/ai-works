import httpx
from typing import List, Optional
from abc import ABC, abstractmethod

class LLMProvider(ABC):
    @abstractmethod
    async def generate_response(
        self, 
        api_key: str, 
        base_url: Optional[str], 
        model: str, 
        messages: list[dict],
        temperature: Optional[float] = None,
        max_tokens: int = 1024,
        system_instruction: Optional[str] = None
    ) -> tuple[str, dict]:
        raise NotImplementedError
    
    async def list_models(self, api_key: str, base_url: Optional[str]) -> List[str]:
        raise NotImplementedError

class OpenAIProvider(LLMProvider):
    async def generate_response(
        self, 
        api_key: str, 
        base_url: Optional[str], 
        model: str, 
        messages: list[dict],
        temperature: Optional[float] = None,
        max_tokens: int = 1024,
        system_instruction: Optional[str] = None
    ) -> tuple[str, dict]:
        url = (base_url or "https://api.openai.com/v1").rstrip('/') + "/chat/completions"
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        }
        
        # Add system instruction if provided
        final_messages = messages.copy()
        if system_instruction:
            final_messages = [{"role": "system", "content": system_instruction}] + final_messages
        
        data = {
            "model": model,
            "messages": final_messages,
            "max_tokens": max_tokens
        }
        if temperature is not None:
            data["temperature"] = temperature
            
        async with httpx.AsyncClient() as client:
            response = await client.post(url, headers=headers, json=data, timeout=60.0)
            response.raise_for_status()
            json_response = response.json()
            content = json_response["choices"][0]["message"]["content"]
            usage = json_response.get("usage", {})
            return content, usage

    async def list_models(self, api_key: str, base_url: Optional[str]) -> List[str]:
        url = (base_url or "https://api.openai.com/v1").rstrip('/') + "/models"
        headers = {
            "Authorization": f"Bearer {api_key}"
        }
        async with httpx.AsyncClient() as client:
            response = await client.get(url, headers=headers, timeout=10.0)
            response.raise_for_status()
            data = response.json()
            return [m["id"] for m in data["data"]]

class AnthropicProvider(LLMProvider):
    async def generate_response(
        self, 
        api_key: str, 
        base_url: Optional[str], 
        model: str, 
        messages: list[dict],
        temperature: Optional[float] = None,
        max_tokens: int = 1024,
        system_instruction: Optional[str] = None
    ) -> tuple[str, dict]:
        url = (base_url or "https://api.anthropic.com/v1").rstrip('/') + "/messages"
        headers = {
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json"
        }
        
        # Anthropic API doesn't support system role in messages array
        # Filter out any system messages and only send user/assistant
        filtered_messages = [
            msg for msg in messages 
            if msg.get("role") in ["user", "assistant"]
        ]
        
        data = {
            "model": model,
            "messages": filtered_messages,
            "max_tokens": max_tokens
        }
        if temperature is not None:
            data["temperature"] = temperature
        if system_instruction:
            data["system"] = system_instruction
            
        async with httpx.AsyncClient() as client:
            response = await client.post(url, headers=headers, json=data, timeout=60.0)
            if response.status_code != 200:
                print(f"Anthropic API Error Response: {response.text}")
            response.raise_for_status()
            json_response = response.json()
            content = json_response["content"][0]["text"]
            usage = {
                "prompt_tokens": json_response.get("usage", {}).get("input_tokens", 0),
                "completion_tokens": json_response.get("usage", {}).get("output_tokens", 0)
            }
            return content, usage

    async def list_models(self, api_key: str, base_url: Optional[str]) -> List[str]:
        # Anthropic doesn't have a public list models endpoint that is standard yet, 
        # but we can return a static list of known models for now.
        return ["claude-3-5-sonnet-20241022", "claude-3-5-haiku-20241022", "claude-3-opus-20240229", "claude-3-sonnet-20240229", "claude-3-haiku-20240307"]

class GeminiProvider(LLMProvider):
    async def generate_response(
        self, 
        api_key: str, 
        base_url: Optional[str], 
        model: str, 
        messages: list[dict],
        temperature: Optional[float] = None,
        max_tokens: int = 1024,
        system_instruction: Optional[str] = None
    ) -> tuple[str, dict]:
        # Gemini uses Google Generative AI API
        # Simple mapping: user/assistant -> user/model
        contents = []
        for m in messages:
            role = "user" if m["role"] == "user" else "model"
            contents.append({"role": role, "parts": [{"text": m["content"]}]})
            
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        
        # Gemini models support higher token limits (8192 for most models)
        effective_max_tokens = max_tokens if max_tokens and max_tokens > 1024 else 8192
        
        data = {
            "contents": contents,
            "generationConfig": {}
        }
        if temperature is not None:
            data["generationConfig"]["temperature"] = temperature
        if effective_max_tokens:
            data["generationConfig"]["maxOutputTokens"] = effective_max_tokens
        if system_instruction:
            data["systemInstruction"] = {"parts": [{"text": system_instruction}]}
        async with httpx.AsyncClient() as client:
            response = await client.post(url, json=data, timeout=60.0)
            if response.status_code != 200:
                print(f"Gemini API Error Response: {response.text}")
            response.raise_for_status()
            json_response = response.json()
            
            # Handle potential error responses
            if "error" in json_response:
                print(f"Gemini API Error: {json_response}")
                raise Exception(f"Gemini API Error: {json_response.get('error', {}).get('message', 'Unknown error')}")
            
            try:
                candidate = json_response["candidates"][0]
                # Check finish reason
                finish_reason = candidate.get("finishReason", "")
                if finish_reason in ["MAX_TOKENS", "RECITATION", "SAFETY"]:
                    raise Exception(f"Gemini stopped generation: {finish_reason}")
                
                # Get content parts
                parts = candidate.get("content", {}).get("parts", [])
                if not parts:
                    raise Exception("No content parts in Gemini response")
                
                content = parts[0].get("text", "")
                if not content:
                    raise Exception("Empty text in Gemini response")
                    
            except (KeyError, IndexError) as e:
                print(f"Gemini response structure error. Full response: {json_response}")
                raise Exception(f"Unexpected Gemini response structure: {str(e)}")
                
            # Gemini usage metadata
            usage_metadata = json_response.get("usageMetadata", {})
            usage = {
                "prompt_tokens": usage_metadata.get("promptTokenCount", 0),
                "completion_tokens": usage_metadata.get("candidatesTokenCount", 0)
            }
            return content, usage

    async def list_models(self, api_key: str, base_url: Optional[str]) -> List[str]:
        url = f"https://generativelanguage.googleapis.com/v1beta/models?key={api_key}"
        async with httpx.AsyncClient() as client:
            response = await client.get(url, timeout=10.0)
            response.raise_for_status()
            data = response.json()
            # Filter for generateContent supported models
            return [m["name"].replace("models/", "") for m in data.get("models", []) if "generateContent" in m.get("supportedGenerationMethods", [])]

class OllamaProvider(LLMProvider):
    async def generate_response(
        self, 
        api_key: str, 
        base_url: Optional[str], 
        model: str, 
        messages: list[dict],
        temperature: Optional[float] = None,
        max_tokens: int = 1024,
        system_instruction: Optional[str] = None
    ) -> tuple[str, dict]:
        url = (base_url or "http://localhost:11434").rstrip('/') + "/api/chat"
        # Add system instruction if provided
        final_messages = messages.copy()
        if system_instruction:
            final_messages = [{"role": "system", "content": system_instruction}] + final_messages
        
        data = {
            "model": model,
            "messages": final_messages,
            "stream": False,
            "options": {}
        }
        if temperature is not None:
            data["options"]["temperature"] = temperature
        if max_tokens:
            data["options"]["num_predict"] = max_tokens
        async with httpx.AsyncClient() as client:
            response = await client.post(url, json=data, timeout=180.0)
            response.raise_for_status()
            json_response = response.json()
            content = json_response["message"]["content"]
            usage = {
                "prompt_tokens": json_response.get("prompt_eval_count", 0),
                "completion_tokens": json_response.get("eval_count", 0)
            }
            return content, usage

    async def list_models(self, api_key: str, base_url: Optional[str]) -> List[str]:
        url = (base_url or "http://localhost:11434").rstrip('/') + "/api/tags"
        async with httpx.AsyncClient() as client:
            response = await client.get(url, timeout=10.0)
            response.raise_for_status()
            data = response.json()
            return [m["name"] for m in data["models"]]

class MockProvider(LLMProvider):
    async def generate_response(self, api_key: str, base_url: Optional[str], model: str, messages: list[dict]) -> tuple[str, dict]:
        last_message = messages[-1]["content"]
        content = f"Mock response ({model}) to: {last_message}"
        usage = {"prompt_tokens": 10, "completion_tokens": 20}
        return content, usage

    async def list_models(self, api_key: str, base_url: Optional[str]) -> List[str]:
        return ["mock-gpt-4", "mock-claude-3", "mock-llama-3"]

class LLMFactory:
    @staticmethod
    def get_provider(provider_name: str) -> LLMProvider:
        name = provider_name.lower()
        if name == "openai":
            return OpenAIProvider()
        elif name == "anthropic":
            return AnthropicProvider()
        elif name == "gemini":
            return GeminiProvider()
        elif name == "ollama":
            return OllamaProvider()
        elif name == "mock":
            return MockProvider()
        else:
            raise ValueError(f"Unknown provider: {provider_name}")
