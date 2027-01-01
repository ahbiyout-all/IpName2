import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  preventClose?: boolean;
  maxWidthClass?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  footer,
  preventClose = false,
  maxWidthClass = 'max-w-md'
}) => {
  const { t } = useLanguage();
  useEffect(() => {
    if (!isOpen || preventClose) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, preventClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (!preventClose && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className={`bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-2xl w-full ${maxWidthClass} mx-3 overflow-hidden animate-in fade-in zoom-in-95 duration-200`}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)] bg-[var(--card-hover)]">
          <h3 className="font-bold text-sm">{title}</h3>
          {!preventClose && (
            <button 
              type="button"
              onClick={onClose}
              aria-label={t('close')}
              className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <div className="p-4 text-sm">
          {children}
        </div>
        {footer && (
          <div className="px-4 py-3 border-t border-[var(--border)] bg-[var(--card-hover)] flex justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
