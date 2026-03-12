import React from 'react';

interface EmptyTagsSvgProps {
  className?: string;
  width?: number;
  height?: number;
}

const EmptyTagsSvg: React.FC<EmptyTagsSvgProps> = ({ 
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
      
      {/* Main tag shape */}
      <path
        d="M60 100 L90 70 L140 70 L140 130 L90 130 Z"
        fill="#e2e8f0"
        stroke="#cbd5e1"
        strokeWidth="2"
      />
      
      {/* Tag hole */}
      <circle cx="110" cy="85" r="4" fill="white" stroke="#cbd5e1" strokeWidth="1"/>
      
      {/* Plus icon */}
      <circle cx="100" cy="100" r="12" fill="#10b981" opacity="0.1"/>
      <path
        d="M100 94 L100 106 M94 100 L106 100"
        stroke="#10b981"
        strokeWidth="2"
        strokeLinecap="round"
      />
      
      {/* Floating mini tags */}
      <g opacity="0.3">
        <path
          d="M130 50 L145 35 L165 35 L165 55 L145 55 Z"
          fill="#64748b"
        />
        <circle cx="155" cy="42" r="2" fill="white"/>
      </g>
      
      <g opacity="0.2">
        <path
          d="M40 140 L55 125 L75 125 L75 145 L55 145 Z"
          fill="#64748b"
        />
        <circle cx="65" cy="132" r="2" fill="white"/>
      </g>
      
      <g opacity="0.25">
        <path
          d="M150 140 L165 125 L180 125 L180 145 L165 145 Z"
          fill="#64748b"
        />
        <circle cx="172" cy="132" r="2" fill="white"/>
      </g>
      
      {/* Decorative elements */}
      <circle cx="50" cy="50" r="1.5" fill="#cbd5e1"/>
      <circle cx="150" cy="160" r="1.5" fill="#cbd5e1"/>
      <circle cx="160" cy="40" r="1.5" fill="#cbd5e1"/>
      <circle cx="40" cy="160" r="1.5" fill="#cbd5e1"/>
    </svg>
  );
};

export default EmptyTagsSvg;
