import { createContext, useContext, useState, ReactNode, useEffect } from 'react';

export type Environment = 'sandbox' | 'production';

interface ProjectContextType {
  environment: Environment;
  setEnvironment: (env: Environment) => void;
  projectId: string | undefined;
  theme: {
    headerBg: string;
    textColor: string;
    borderColor: string;
  };
}

const getStoredEnvironment = (projectId: string | undefined): Environment => {
  if (!projectId) return 'sandbox';
  const stored = localStorage.getItem(`project_${projectId}_environment`);
  return (stored === 'production' ? 'production' : 'sandbox') as Environment;
};

const getThemeByEnvironment = (env: Environment) => {
  return env === 'production'
    ? {
        headerBg: 'bg-red-50',
        textColor: 'text-red-900',
        borderColor: 'border-red-200'
      }
    : {
        headerBg: 'bg-green-50',
        textColor: 'text-green-900',
        borderColor: 'border-green-200'
      };
};

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export function ProjectProvider({ children, projectId }: { children: ReactNode; projectId: string | undefined }) {
  const [environment, setEnvironmentState] = useState<Environment>(() => 
    getStoredEnvironment(projectId)
  );

  const setEnvironment = (env: Environment) => {
    setEnvironmentState(env);
    if (projectId) {
      localStorage.setItem(`project_${projectId}_environment`, env);
    }
  };

  const theme = getThemeByEnvironment(environment);

  useEffect(() => {
    if (projectId) {
      const storedEnv = getStoredEnvironment(projectId);
      setEnvironmentState(storedEnv);
    }
  }, [projectId]);

  return (
    <ProjectContext.Provider value={{ environment, setEnvironment, projectId, theme }}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const context = useContext(ProjectContext);
  if (context === undefined) {
    throw new Error('useProject must be used within a ProjectProvider');
  }
  return context;
} 