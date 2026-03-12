import { useEffect } from 'react';
import { useToast } from '../contexts/ToastContext';

// Simple toast utility for services and components

type ToastType = 'success' | 'error' | 'info' | 'warning';

// Global toast event emitter
class ToastEventEmitter {
  private listeners: Array<(message: string, type: ToastType) => void> = [];

  subscribe(listener: (message: string, type: ToastType) => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  emit(message: string, type: ToastType) {
    this.listeners.forEach(listener => listener(message, type));
  }
}

export const toastEmitter = new ToastEventEmitter();

// Utility functions for services
export const toast = {
  success: (message: string) => toastEmitter.emit(message, 'success'),
  error: (message: string) => toastEmitter.emit(message, 'error'),
  info: (message: string) => toastEmitter.emit(message, 'info'),
  warning: (message: string) => toastEmitter.emit(message, 'warning'),
};

// Hook for components to listen to toast events
export function useToastListener() {
  const { showToast } = useToast();
  
  useEffect(() => {
    const unsubscribe = toastEmitter.subscribe((message, type) => {
      showToast(message, type);
    });
    
    return unsubscribe;
  }, [showToast]);
} 