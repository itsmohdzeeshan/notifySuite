import React, { useEffect, useState } from 'react';
import { Project, projectService } from '../../services/project.service';
import ProjectsList from '../../components/projects/ProjectsList';
import NewProjectModal from '../../components/modals/NewProjectModal';

const Projects: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      setIsLoading(true);
      const data = await projectService.getProjects();
      // Ensure data is an array
      setProjects(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      setError('Failed to load projects. Please try again later.');
      console.error('Error loading projects:', err);
      setProjects([]); // Reset to empty array on error
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateProject = async (data: any) => {
    try {
      const newProject = await projectService.createProject(data);
      setProjects(prev => [...prev, newProject]);
      setIsNewProjectModalOpen(false);
    } catch (err) {
      console.error('Error creating project:', err);
      throw err;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-red-600">{error}</div>
      </div>
    );
  }

  return (
    <>
      <ProjectsList
        projects={projects}
        view="management"
        onNewProject={() => setIsNewProjectModalOpen(true)}
      />
      
      <NewProjectModal
        isOpen={isNewProjectModalOpen}
        onClose={() => setIsNewProjectModalOpen(false)}
        onSubmit={handleCreateProject}
      />
    </>
  );
};

export default Projects; 