import { useProject } from '../contexts/ProjectContext';

export default function EnvironmentBanner() {
  let projectContext;
  try {
    projectContext = useProject();
  } catch (error) {
    return null;
  }

  const { environment, theme } = projectContext;

  return (
    <div className={`${theme.headerBg} ${theme.textColor} px-4 py-2 flex items-center justify-start`}>
      <div className="flex items-center space-x-2">
        <div className={`h-2 w-2 rounded-full ${environment === 'production' ? 'bg-red-500' : 'bg-green-500'}`} />
        <span className="text-sm font-medium">
          {environment === 'production' ? 'Production' : 'Sandbox'} Environment Active
        </span>
      </div>
    </div>
  );
} 