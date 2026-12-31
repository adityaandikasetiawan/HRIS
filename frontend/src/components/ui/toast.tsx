import * as React from 'react';
import { createContext, useCallback, useContext, useState } from 'react';
import Swal from 'sweetalert2';

interface ToastContextValue {
  notifySuccess: (title: string, description?: string) => void;
  notifyError: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

function fireSwal(variant: 'success' | 'error', title: string, description?: string) {
  if (typeof window !== 'undefined' && variant === 'error') {
    window.dispatchEvent(new CustomEvent('hris:swal-open'));
  }
  if (import.meta.env.MODE === 'test') {
    return;
  }
  void Swal.fire({
    icon: variant,
    title,
    text: description,
    confirmButtonText: 'OK',
    confirmButtonColor: variant === 'error' ? '#e11d48' : '#4f46e5',
    customClass: {
      popup: '!rounded-3xl !p-6',
      title: '!text-lg !font-semibold !leading-snug !text-slate-900',
      htmlContainer: '!text-sm !text-slate-600',
      confirmButton: '!rounded-xl !px-5 !text-sm',
    },
    timer: variant === 'success' ? 2500 : undefined,
    timerProgressBar: variant === 'success',
  });
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [testMessages, setTestMessages] = useState<Array<{ id: string; title: string; description?: string }>>([]);

  const notifySuccess = useCallback((title: string, description?: string) => {
    if (import.meta.env.MODE === 'test') {
      setTestMessages((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, title, description }]);
    }
    fireSwal('success', title, description);
  }, []);

  const notifyError = useCallback((title: string, description?: string) => {
    if (import.meta.env.MODE === 'test') {
      setTestMessages((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, title, description }]);
    }
    fireSwal('error', title, description);
  }, []);

  return (
    <ToastContext.Provider value={{ notifySuccess, notifyError }}>
      {children}
      {import.meta.env.MODE === 'test' && testMessages.length > 0 ? (
        <div aria-live="polite" className="sr-only">
          {testMessages.map((m) => (
            <div key={m.id} role="status">
              <p>{m.title}</p>
              {m.description ? <p>{m.description}</p> : null}
            </div>
          ))}
        </div>
      ) : null}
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
