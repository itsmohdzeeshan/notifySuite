import React from 'react';
import '../styles/Input.css';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  containerClassName?: string;
}

const Input: React.FC<InputProps> = ({
  label,
  error,
  containerClassName = '',
  className = '',
  ...props
}) => {
  return (
    <div className={`input-container ${containerClassName}`}>
      {label && (
        <label htmlFor={props.id} className="input-label">
          {label}
        </label>
      )}
      <input
        className={`input-base ${className} ${
          props.disabled ? 'input-disabled' : ''
        } ${props.readOnly ? 'input-readonly' : ''}`}
        {...props}
      />
      {error && <p className="input-error">{error}</p>}
    </div>
  );
};

export default Input; 