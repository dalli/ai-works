import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000';

export interface LLMService {
    id: number;
    name: string;
    provider: string;
    model_name: string;
    api_key: string;
    base_url?: string;
}

export interface ChatSession {
    id: number;
    title: string;
    created_at: string;
    system_instruction?: string;
    temperature?: number;
    max_tokens?: number;
}

export interface ChatMessage {
    id: number;
    role: 'user' | 'assistant';
    content: string;
    created_at: string;
    input_tokens?: number;
    output_tokens?: number;
    session_title?: string;
}

export const api = {
    getServices: async () => {
        const response = await axios.get<LLMService[]>(`${API_BASE_URL}/services/`);
        return response.data;
    },
    createService: async (service: Omit<LLMService, 'id'>) => {
        const response = await axios.post<LLMService>(`${API_BASE_URL}/services/`, service);
        return response.data;
    },
    deleteService: async (id: number) => {
        await axios.delete(`${API_BASE_URL}/services/${id}`);
    },
    fetchModels: async (provider: string, apiKey: string, baseUrl?: string) => {
        const response = await axios.post<string[]>(`${API_BASE_URL}/services/fetch-models`, {
            provider,
            api_key: apiKey,
            base_url: baseUrl
        });
        return response.data;
    },

    // Stats
    getStatsByModel: async () => {
        const response = await axios.get(`${API_BASE_URL}/stats/by-model`);
        return response.data;
    },

    getStatsByDate: async (): Promise<any[]> => {
        const response = await fetch(`${API_BASE_URL}/stats/by-date`);
        if (!response.ok) throw new Error('Failed to fetch stats by date');
        return response.json();
    },

    updateSessionSettings: async (
        sessionId: number,
        settings: {
            system_instruction?: string;
            temperature?: number;
            max_tokens?: number;
        }
    ): Promise<ChatSession> => {
        const response = await fetch(`${API_BASE_URL}/chat/sessions/${sessionId}/settings`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settings)
        });
        if (!response.ok) throw new Error('Failed to update session settings');
        return response.json();
    },

    getSessions: async () => {
        const response = await axios.get<ChatSession[]>(`${API_BASE_URL}/chat/sessions`);
        return response.data;
    },
    createSession: async (title: string) => {
        const response = await axios.post<ChatSession>(`${API_BASE_URL}/chat/sessions`, null, { params: { title } });
        return response.data;
    },
    getSession: async (id: number) => {
        const response = await axios.get<ChatSession & { messages: ChatMessage[] }>(`${API_BASE_URL}/chat/sessions/${id}`);
        return response.data;
    },
    sendMessage: async (sessionId: number, serviceId: number, message: string) => {
        const response = await axios.post<ChatMessage>(`${API_BASE_URL}/chat/sessions/${sessionId}/messages`, {
            service_id: serviceId,
            message
        });
        return response.data;
    }
};
