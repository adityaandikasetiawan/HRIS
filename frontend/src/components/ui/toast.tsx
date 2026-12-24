import * as React from 'react';
import { createContext, useCallback, useContext } from 'react';
import Swal from 'sweetalert2';

interface ToastContextValue {
  notifySuccess: (title: string, description?: string) => void;
  notifyError: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

function fireSwal(variant: 'success' | 'error', title: string, description?: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('hris:swal-open'));
  }
  void Swal.fire({
    icon: variant,
    title,
    text: description,
    confirmButtonText: 'OK',
    confirmButtonColor: variant === 'error' ? '#e11d48' : '#4f46e5',
    customClass: {
      popup: '!rounded-3xl !p-6',
      confirmButton: '!rounded-xl !px-5',
    },
    timer: variant === 'success' ? 2500 : undefined,
    timerProgressBar: variant === 'success',
  });
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const notifySuccess = useCallback((title: string, description?: string) => {
    fireSwal('success', title, description);
  }, []);

  const notifyError = useCallback((title: string, description?: string) => {
    fireSwal('error', title, description);
  }, []);

  return (
    <ToastContext.Provider value={{ notifySuccess, notifyError }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      notifySuccess: (title: string, description?: string) => fireSwal('success', title, description),
      notifyError: (title: string, description?: string) => fireSwal('error', title, description),
    };
  }
  return ctx;
}
