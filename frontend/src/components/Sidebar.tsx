import React from 'react';
import { MessageSquare, Plus, Settings, BarChart3 } from 'lucide-react';
import type { ChatSession } from '../api/client';

interface SidebarProps {
    sessions: ChatSession[];
    currentSessionId: number | null;
    currentView: 'chat' | 'statistics';
    onSelectSession: (id: number) => void;
    onSelectView: (view: 'chat' | 'statistics') => void;
    onNewChat: () => void;
    onOpenSettings: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ sessions, currentSessionId, currentView, onSelectSession, onSelectView, onNewChat, onOpenSettings }) => {
    return (
        <div className="w-64 bg-gray-900 text-white flex flex-col h-full">
            <div className="p-4">
                <button
                    onClick={onNewChat}
                    className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-lg transition-colors"
                >
                    <Plus size={20} />
                    New Chat
                </button>
            </div>

            <div className="flex-1 overflow-y-auto px-2">
                {sessions.map(session => (
                    <button
                        key={session.id}
                        onClick={() => {
                            onSelectSession(session.id);
                            onSelectView('chat');
                        }}
                        className={`w-full flex items-center gap-3 p-3 rounded-lg mb-1 transition-colors ${currentSessionId === session.id && currentView === 'chat' ? 'bg-gray-800' : 'hover:bg-gray-800'
                            }`}
                    >
                        <MessageSquare size={20} className="text-gray-400" />
                        <span className="truncate text-sm text-gray-200">{session.title}</span>
                    </button>
                ))}
            </div>

            <div className="p-4 border-t border-gray-800 space-y-1">
                <button
                    onClick={() => onSelectView('statistics')}
                    className={`w-full flex items-center gap-3 p-2 rounded-lg transition-colors ${currentView === 'statistics' ? 'bg-gray-800 text-white' : 'text-gray-300 hover:bg-gray-800'}`}
                >
                    <BarChart3 size={20} />
                    <span>Statistics</span>
                </button>
                <button
                    onClick={onOpenSettings}
                    className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-gray-800 text-gray-300 transition-colors"
                >
                    <Settings size={20} />
                    <span>Settings</span>
                </button>
            </div>
        </div>
    );
};
