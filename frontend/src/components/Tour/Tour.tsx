import React, { useEffect, useState } from 'react';
import { useTour } from '../../contexts/TourContext';
import TourOverlay from './TourOverlay';

export default function Tour() {
  const { tourState, nextStep, prevStep, stopTour, completeTour } = useTour();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (tourState.isRunning && tourState.steps.length > 0) {
      setIsVisible(true);
    } else {
      setIsVisible(false);
    }
  }, [tourState.isRunning, tourState.steps.length]);

  if (!isVisible || !tourState.isRunning || tourState.steps.length === 0) {
    return null;
  }

  const currentStep = tourState.steps[tourState.stepIndex];
  const isLastStep = tourState.stepIndex === tourState.steps.length - 1;
  const isFirstStep = tourState.stepIndex === 0;

  const handleNext = () => {
    if (isLastStep) {
      completeTour();
    } else {
      nextStep();
    }
  };

  const handlePrev = () => {
    prevStep();
  };

  const handleSkip = () => {
    stopTour();
  };

  const handleClose = () => {
    if (isLastStep) {
      completeTour();
    } else {
      stopTour();
    }
  };

  return (
    <TourOverlay
      step={{
        ...currentStep,
        stepIndex: tourState.stepIndex,
        totalSteps: tourState.steps.length,
      }}
      isLastStep={isLastStep}
      isFirstStep={isFirstStep}
      onNext={handleNext}
      onPrev={handlePrev}
      onSkip={handleSkip}
      onClose={handleClose}
    />
  );
}

