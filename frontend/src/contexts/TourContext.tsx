import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

export interface TourStep {
  id: string;
  target: string;
  title: string;
  content: string | React.ReactNode;
  placement?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  offset?: number;
  disableBeacon?: boolean;
  hideCloseButton?: boolean;
  hideFooter?: boolean;
  spotlightClicks?: boolean;
  spotlightPadding?: number;
  styles?: {
    options?: {
      primaryColor?: string;
      textColor?: string;
      backgroundColor?: string;
      overlayColor?: string;
      spotlightShadow?: string;
      beaconSize?: number;
      zIndex?: number;
    };
  };
  actions?: {
    before?: () => void;
    after?: () => void;
  };
}

export interface TourState {
  isRunning: boolean;
  stepIndex: number;
  steps: TourStep[];
  isFirstRun: boolean;
  hasSeenTour: boolean;
}

interface TourContextType {
  // State
  tourState: TourState;
  
  // Actions
  startTour: (steps: TourStep[], tourId?: string) => void;
  stopTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (stepIndex: number) => void;
  skipTour: () => void;
  completeTour: () => void;
  
  // Tour management
  hasSeenTour: (tourId: string) => boolean;
  markTourAsSeen: (tourId: string) => void;
  resetTour: (tourId: string) => void;
  
  // Step management
  addStep: (step: TourStep) => void;
  removeStep: (stepId: string) => void;
  updateStep: (stepId: string, updates: Partial<TourStep>) => void;
}

const TourContext = createContext<TourContextType | undefined>(undefined);

export function useTour() {
  const context = useContext(TourContext);
  if (context === undefined) {
    throw new Error('useTour must be used within a TourProvider');
  }
  return context;
}

interface TourProviderProps {
  children: ReactNode;
}

export function TourProvider({ children }: TourProviderProps) {
  const [tourState, setTourState] = useState<TourState>({
    isRunning: false,
    stepIndex: 0,
    steps: [],
    isFirstRun: false,
    hasSeenTour: false,
  });

  const startTour = useCallback((steps: TourStep[], tourId?: string) => {
    const hasSeen = tourId ? hasSeenTour(tourId) : false;
    
    setTourState({
      isRunning: true,
      stepIndex: 0,
      steps,
      isFirstRun: !hasSeen,
      hasSeenTour: hasSeen,
    });
  }, []);

  const stopTour = useCallback(() => {
    setTourState(prev => ({
      ...prev,
      isRunning: false,
      stepIndex: 0,
    }));
  }, []);

  const nextStep = useCallback(() => {
    setTourState(prev => ({
      ...prev,
      stepIndex: Math.min(prev.stepIndex + 1, prev.steps.length - 1),
    }));
  }, []);

  const prevStep = useCallback(() => {
    setTourState(prev => ({
      ...prev,
      stepIndex: Math.max(prev.stepIndex - 1, 0),
    }));
  }, []);

  const goToStep = useCallback((stepIndex: number) => {
    setTourState(prev => ({
      ...prev,
      stepIndex: Math.max(0, Math.min(stepIndex, prev.steps.length - 1)),
    }));
  }, []);

  const skipTour = useCallback(() => {
    setTourState(prev => ({
      ...prev,
      isRunning: false,
      stepIndex: 0,
    }));
  }, []);

  const completeTour = useCallback(() => {
    setTourState(prev => ({
      ...prev,
      isRunning: false,
      stepIndex: 0,
      hasSeenTour: true,
    }));
  }, []);

  const hasSeenTour = useCallback((tourId: string): boolean => {
    const seenTours = JSON.parse(localStorage.getItem('seenTours') || '[]');
    return seenTours.includes(tourId);
  }, []);

  const markTourAsSeen = useCallback((tourId: string) => {
    const seenTours = JSON.parse(localStorage.getItem('seenTours') || '[]');
    if (!seenTours.includes(tourId)) {
      seenTours.push(tourId);
      localStorage.setItem('seenTours', JSON.stringify(seenTours));
    }
  }, []);

  const resetTour = useCallback((tourId: string) => {
    const seenTours = JSON.parse(localStorage.getItem('seenTours') || '[]');
    const updatedTours = seenTours.filter((id: string) => id !== tourId);
    localStorage.setItem('seenTours', JSON.stringify(updatedTours));
  }, []);

  const addStep = useCallback((step: TourStep) => {
    setTourState(prev => ({
      ...prev,
      steps: [...prev.steps, step],
    }));
  }, []);

  const removeStep = useCallback((stepId: string) => {
    setTourState(prev => ({
      ...prev,
      steps: prev.steps.filter(step => step.id !== stepId),
    }));
  }, []);

  const updateStep = useCallback((stepId: string, updates: Partial<TourStep>) => {
    setTourState(prev => ({
      ...prev,
      steps: prev.steps.map(step => 
        step.id === stepId ? { ...step, ...updates } : step
      ),
    }));
  }, []);

  const value: TourContextType = {
    tourState,
    startTour,
    stopTour,
    nextStep,
    prevStep,
    goToStep,
    skipTour,
    completeTour,
    hasSeenTour,
    markTourAsSeen,
    resetTour,
    addStep,
    removeStep,
    updateStep,
  };

  return (
    <TourContext.Provider value={value}>
      {children}
    </TourContext.Provider>
  );
}

