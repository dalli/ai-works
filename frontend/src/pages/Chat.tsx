import React, { useState, useEffect, useRef } from 'react';
import { Send, Bot, User, AlertCircle, Settings2 } from 'lucide-react';
import { api, type ChatMessage, type ChatSession, type LLMService } from '../api/client';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/github-dark.css';
import { SessionSettingsSidebar } from '../components/SessionSettingsSidebar';

interface ChatProps {
    sessionId: number | null;
    services: LLMService[];
}

export const Chat: React.FC<ChatProps> = ({ sessionId, services }) => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [session, setSession] = useState<ChatSession | null>(null);
    const [input, setInput] = useState('');
    const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [settingsSidebarOpen, setSettingsSidebarOpen] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (services.length > 0 && !selectedServiceId) {
            setSelectedServiceId(services[0].id);
        }
    }, [services, selectedServiceId]); // Updated dependency array

    useEffect(() => {
        if (sessionId) {
            loadMessages();
        } else {
            setMessages([]);
            setSession(null); // Added setSession(null)
        }
    }, [sessionId]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    const loadMessages = async () => {
        if (!sessionId) return;
        try {
            const sessionData = await api.getSession(sessionId);
            setMessages(sessionData.messages || []);
            setSession(sessionData);
        } catch (error) {
            console.error("Failed to load messages", error);
        }
    };

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || !sessionId || !selectedServiceId) return;

        setLoading(true);
        setError(null);
        try {
            const response = await api.sendMessage(sessionId, selectedServiceId, input);
            setInput('');

            // Update session title if returned
            if (response.session_title && session) {
                setSession({ ...session, title: response.session_title });
            }

            await loadMessages();
        } catch (err) {
            setError("Failed to send message");
        } finally {
            setLoading(false);
        }
    };

    const handleSaveSettings = async (settings: {
        system_instruction: string;
        temperature: number;
        max_tokens: number;
    }) => {
        if (!sessionId) return;
        try {
            const updatedSession = await api.updateSessionSettings(sessionId, settings);
            setSession(updatedSession);
        } catch (error) {
            console.error("Failed to save settings", error);
        }
    };

    if (!sessionId) {
        return (
            <div className="flex-1 flex items-center justify-center bg-gray-50 text-gray-500">
                <div className="text-center">
                    <Bot size={64} className="mx-auto mb-4 text-gray-300" />
                    <p className="text-xl">Select a chat or start a new one</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col h-full bg-white">
            {/* Header */}
            <div className="p-4 border-b bg-white shadow-sm z-10 flex justify-between items-center">
                <h2 className="font-semibold text-gray-700">{session?.title || 'New Chat'}</h2>
                {sessionId && (
                    <button
                        onClick={() => setSettingsSidebarOpen(true)}
                        className="p-2 rounded-lg hover:bg-gray-100 text-gray-600 transition-colors"
                        title="Session Settings"
                    >
                        <Settings2 size={20} />
                    </button>
                )}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {messages.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`flex gap-3 max-w-[80%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${msg.role === 'user' ? 'bg-blue-600' : 'bg-green-600'
                                }`}>
                                {msg.role === 'user' ? <User size={16} className="text-white" /> : <Bot size={16} className="text-white" />}
                            </div>
                            <div className={`p-3 rounded-lg shadow-sm ${msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-800'
                                }`}>
                                {msg.role === 'assistant' ? (
                                    <div className="prose prose-sm max-w-none">
                                        <ReactMarkdown
                                            remarkPlugins={[remarkGfm]}
                                            rehypePlugins={[rehypeHighlight]}
                                        >
                                            {msg.content}
                                        </ReactMarkdown>
                                    </div>
                                ) : (
                                    <p className="whitespace-pre-wrap">{msg.content}</p>
                                )}
                                {msg.role === 'assistant' && (msg.input_tokens !== undefined || msg.output_tokens !== undefined) && (
                                    <div className="mt-2 text-xs text-gray-500 border-t border-gray-200 pt-1 flex gap-2">
                                        <span>In: {msg.input_tokens || 0}</span>
                                        <span>Out: {msg.output_tokens || 0}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
                {loading && (
                    <div className="flex justify-start">
                        <div className="flex gap-3 max-w-[80%]">
                            <div className="w-8 h-8 rounded-full bg-green-600 flex items-center justify-center flex-shrink-0">
                                <Bot size={16} className="text-white" />
                            </div>
                            <div className="p-3 rounded-lg bg-gray-100 text-gray-500 italic">
                                Thinking...
                            </div>
                        </div>
                    </div>
                )}
                {error && (
                    <div className="flex justify-center my-4">
                        <div className="flex items-center gap-2 text-red-500 bg-red-50 px-4 py-2 rounded-full text-sm">
                            <AlertCircle size={16} />
                            {error}
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 border-t bg-white">
                <form onSubmit={handleSend} className="flex gap-2">
                    <input
                        type="text"
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        placeholder="Type your message..."
                        className="flex-1 p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        disabled={loading}
                    />
                    <button
                        type="submit"
                        disabled={loading || !input.trim() || !selectedServiceId}
                        className="bg-blue-600 text-white p-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        <Send size={20} />
                    </button>
                </form>
                <div className="mt-2 flex items-center gap-2">
                    <span className="text-xs text-gray-500">Model:</span>
                    <select
                        value={selectedServiceId || ''}
                        onChange={e => setSelectedServiceId(Number(e.target.value))}
                        className="border rounded px-2 py-1 text-xs bg-white text-gray-700"
                    >
                        {services.map(s => (
                            <option key={s.id} value={s.id}>{s.name} ({s.model_name})</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Session Settings Sidebar */}
            {session && (
                <SessionSettingsSidebar
                    isOpen={settingsSidebarOpen}
                    onClose={() => setSettingsSidebarOpen(false)}
                    settings={{
                        system_instruction: session.system_instruction || '',
                        temperature: session.temperature || 0.7,
                        max_tokens: session.max_tokens || 8192
                    }}
                    onSave={handleSaveSettings}
                />
            )}
        </div>
    );
};
