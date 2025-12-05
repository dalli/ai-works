import { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { Chat } from './pages/Chat';
import { Statistics } from './pages/Statistics';
import { SettingsModal } from './components/SettingsModal';
import { api, type ChatSession, type LLMService } from './api/client';

function App() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [services, setServices] = useState<LLMService[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);
  const [currentView, setCurrentView] = useState<'chat' | 'statistics'>('chat');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    loadSessions();
    loadServices();
  }, []);

  const loadSessions = async () => {
    try {
      const data = await api.getSessions();
      setSessions(data);
    } catch (error) {
      console.error("Failed to load sessions", error);
    }
  };

  const loadServices = async () => {
    try {
      const data = await api.getServices();
      setServices(data);
    } catch (error) {
      console.error("Failed to load services", error);
    }
  };

  const handleNewChat = async () => {
    try {
      const newSession = await api.createSession(`New Chat ${new Date().toLocaleString()}`);
      setSessions([newSession, ...sessions]);
      setCurrentSessionId(newSession.id);
      setCurrentView('chat');
    } catch (error) {
      console.error("Failed to create new chat", error);
    }
  };

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        currentView={currentView}
        onSelectSession={setCurrentSessionId}
        onSelectView={setCurrentView}
        onNewChat={handleNewChat}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <main className="flex-1 h-full overflow-hidden">
        {currentView === 'chat' ? (
          <Chat
            sessionId={currentSessionId}
            services={services}
          />
        ) : (
          <Statistics />
        )}
      </main>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        services={services}
        onServicesChange={loadServices}
      />
    </div>
  );
}

export default App;
