import React from 'react';

export default function TableSkeleton({ rows = 5, cols = 6 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i} className="animate-pulse">
          {Array.from({ length: cols }).map((_, j) => (
            <td key={j} className="px-3 py-4">
              <div className="h-4 bg-gray-200 rounded w-3/4 mx-auto" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
} 