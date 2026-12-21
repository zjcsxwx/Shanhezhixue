import React, { createContext, useContext, useState } from 'react';

interface SessionContextType {
  currentPage: string;
  navigate: (page: string) => void;
  topic: string;
  setTopic: (topic: string) => void;
  sessionData: any;
  setSessionData: (data: any) => void;
  watchSessionId: string | null;
  setWatchSessionId: (id: string | null) => void;
  language: 'zh' | 'en';
  setLanguage: (lang: 'zh' | 'en') => void;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [currentPage, setCurrentPage] = useState(() => {
    const page = new URLSearchParams(window.location.search).get('page');
    return page || 'home';
  });
  const [topic, setTopic] = useState('');
  const [sessionData, setSessionData] = useState<any>(null);
  const [watchSessionId, setWatchSessionId] = useState<string | null>(null);
  const [language, setLanguage] = useState<'zh' | 'en'>('zh');

  const navigate = (page: string) => setCurrentPage(page);

  return (
    <SessionContext.Provider value={{ 
      currentPage, navigate, 
      topic, setTopic, 
      sessionData, setSessionData, 
      watchSessionId, setWatchSessionId,
      language, setLanguage 
    }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used within SessionProvider');
  return context;
}
