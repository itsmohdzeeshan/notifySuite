import React, { useEffect, useRef, useState } from 'react';
import { XMarkIcon, ChevronLeftIcon, ChevronRightIcon, CheckIcon } from '@heroicons/react/24/outline';
import { useTour } from '../../contexts/TourContext';

interface TourOverlayProps {
  step: any;
  isLastStep: boolean;
  isFirstStep: boolean;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
  onClose: () => void;
}

export default function TourOverlay({
  step,
  isLastStep,
  isFirstStep,
  onNext,
  onPrev,
  onSkip,
  onClose,
}: TourOverlayProps) {
  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = document.querySelector(step.target) as HTMLElement;
    if (element) {
      setTargetElement(element);
      const rect = element.getBoundingClientRect();
      setPosition({
        top: rect.top + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
        height: rect.height,
      });
    }
  }, [step.target]);

  if (!targetElement) return null;

  const getTooltipPosition = () => {
    const rect = targetElement.getBoundingClientRect();
    const tooltipWidth = 320;
    const tooltipHeight = 200;
    const spacing = 16;

    let top = rect.top + window.scrollY;
    let left = rect.left + window.scrollX;

    // Position tooltip based on placement
    switch (step.placement || 'bottom') {
      case 'top':
        top = rect.top + window.scrollY - tooltipHeight - spacing;
        left = rect.left + window.scrollX + (rect.width - tooltipWidth) / 2;
        break;
      case 'bottom':
        top = rect.bottom + window.scrollY + spacing;
        left = rect.left + window.scrollX + (rect.width - tooltipWidth) / 2;
        break;
      case 'left':
        top = rect.top + window.scrollY + (rect.height - tooltipHeight) / 2;
        left = rect.left + window.scrollX - tooltipWidth - spacing;
        break;
      case 'right':
        top = rect.top + window.scrollY + (rect.height - tooltipHeight) / 2;
        left = rect.right + window.scrollX + spacing;
        break;
      case 'center':
        top = window.innerHeight / 2 - tooltipHeight / 2;
        left = window.innerWidth / 2 - tooltipWidth / 2;
        break;
    }

    // Ensure tooltip stays within viewport
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    if (left < 16) left = 16;
    if (left + tooltipWidth > viewportWidth - 16) {
      left = viewportWidth - tooltipWidth - 16;
    }
    if (top < 16) top = 16;
    if (top + tooltipHeight > viewportHeight - 16) {
      top = viewportHeight - tooltipHeight - 16;
    }

    return { top, left };
  };

  const tooltipPosition = getTooltipPosition();

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-40"
        onClick={onClose}
      />
      
      {/* Spotlight */}
      <div
        className="fixed z-50 pointer-events-none"
        style={{
          top: position.top - 8,
          left: position.left - 8,
          width: position.width + 16,
          height: position.height + 16,
          borderRadius: '8px',
          boxShadow: '0 0 0 4px rgba(59, 130, 246, 0.5), 0 0 0 8px rgba(59, 130, 246, 0.2)',
          backgroundColor: 'transparent',
        }}
      />
      
      {/* Tooltip */}
      <div
        ref={overlayRef}
        className="fixed z-50 bg-white rounded-xl shadow-2xl border border-gray-200 max-w-sm"
        style={{
          top: tooltipPosition.top,
          left: tooltipPosition.left,
          width: '320px',
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-6 pb-4">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {step.title}
            </h3>
            <div className="text-sm text-gray-600 leading-relaxed">
              {typeof step.content === 'string' ? step.content : step.content}
            </div>
          </div>
          <button
            onClick={onClose}
            className="ml-4 p-1 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 bg-gray-50 rounded-b-xl">
          <div className="flex items-center space-x-2">
            <button
              onClick={onSkip}
              className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
            >
              Skip tour
            </button>
          </div>
          
          <div className="flex items-center space-x-3">
            {/* Step indicator */}
            <div className="flex items-center space-x-1">
              <div className="w-2 h-2 bg-blue-500 rounded-full" />
              <span className="text-xs text-gray-500">
                {step.stepIndex + 1} of {step.totalSteps}
              </span>
            </div>
            
            {/* Navigation buttons */}
            <div className="flex items-center space-x-2">
              {!isFirstStep && (
                <button
                  onClick={onPrev}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <ChevronLeftIcon className="w-4 h-4" />
                </button>
              )}
              
              <button
                onClick={isLastStep ? onClose : onNext}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                {isLastStep ? (
                  <>
                    <CheckIcon className="w-4 h-4" />
                    <span>Complete</span>
                  </>
                ) : (
                  <>
                    <span>Next</span>
                    <ChevronRightIcon className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

