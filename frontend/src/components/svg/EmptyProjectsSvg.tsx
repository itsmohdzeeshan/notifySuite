import React from 'react';

interface EmptyProjectsSvgProps {
  className?: string;
  width?: number;
  height?: number;
}

const EmptyProjectsSvg: React.FC<EmptyProjectsSvgProps> = ({ 
  className = "", 
  width = 200, 
  height = 200 
}) => {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Background circle */}
      <circle cx="100" cy="100" r="90" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="2"/>
      
      {/* Main folder */}
      <path
        d="M50 80 L70 80 L75 70 L150 70 L150 140 L50 140 Z"
        fill="#e2e8f0"
        stroke="#cbd5e1"
        strokeWidth="2"
      />
      
      {/* Folder tab */}
      <path
        d="M70 80 L75 70 L85 70 L80 80 Z"
        fill="#cbd5e1"
      />
      
      {/* Plus icon */}
      <circle cx="125" cy="95" r="15" fill="#3b82f6" opacity="0.1"/>
      <path
        d="M125 87 L125 103 M117 95 L133 95"
        stroke="#3b82f6"
        strokeWidth="2"
        strokeLinecap="round"
      />
      
      {/* Floating document icons */}
      <g opacity="0.3">
        <rect x="110" y="115" width="20" height="25" rx="2" fill="#64748b"/>
        <rect x="115" y="120" width="10" height="2" fill="white"/>
        <rect x="115" y="125" width="8" height="2" fill="white"/>
        <rect x="115" y="130" width="6" height="2" fill="white"/>
      </g>
      
      <g opacity="0.2">
        <rect x="70" y="120" width="18" height="23" rx="2" fill="#64748b"/>
        <rect x="74" y="125" width="9" height="1.5" fill="white"/>
        <rect x="74" y="129" width="7" height="1.5" fill="white"/>
        <rect x="74" y="133" width="5" height="1.5" fill="white"/>
      </g>
      
      {/* Decorative dots */}
      <circle cx="60" cy="60" r="2" fill="#cbd5e1"/>
      <circle cx="140" cy="160" r="2" fill="#cbd5e1"/>
      <circle cx="160" cy="50" r="2" fill="#cbd5e1"/>
    </svg>
  );
};

export default EmptyProjectsSvg;
