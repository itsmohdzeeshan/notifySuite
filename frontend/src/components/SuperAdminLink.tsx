import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Cog6ToothIcon } from '@heroicons/react/24/outline';

const SuperAdminLink: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  // Only show for super admins
  if (!currentUser || currentUser.role !== 'super_admin') {
    return null;
  }

  const handleClick = () => {
    navigate('/super-admin');
  };

  return (
    <button
      onClick={handleClick}
      className="group flex items-center w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
      title="Super Admin Dashboard"
    >
      <Cog6ToothIcon className="mr-3 h-4 w-4 text-gray-400 group-hover:text-gray-500" />
      Super Admin
    </button>
  );
};

export default SuperAdminLink;
