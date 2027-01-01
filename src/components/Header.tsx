import React, { useEffect, useState } from 'react';
import { Shield, Globe, Power, Sparkles } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { safeStorage } from '../lib/storage';

import type { Language } from '../i18n/translations';

interface HeaderProps {
  isAdmin: boolean;
  onReboot: () => void;
  onCheckUpdate?: () => void;
  updateAvailable?: boolean;
}

const LANGUAGE_CYCLE: readonly Language[] = ['ko', 'en', 'ja', 'zh'];

const THEMES = [
  { id: 'default', color: '#0067c0', labelKey: 'themeDefault' as const },
  { id: 'dark', color: '#0f172a', labelKey: 'themeDark' as const },
  { id: 'emerald', color: '#10b981', labelKey: 'themeEmerald' as const },
  { id: 'sunset', color: '#f97316', labelKey: 'themeSunset' as const }
];

export const Header: React.FC<HeaderProps> = ({ isAdmin, onReboot, onCheckUpdate, updateAvailable }) => {
  const [currentTheme, setCurrentTheme] = useState(() => safeStorage.getItem('app-theme') || 'dark');
  const { language, setLanguage, t } = useLanguage();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', currentTheme);
  }, [currentTheme]);

  const handleThemeChange = (themeId: string) => {
    setCurrentTheme(themeId);
    safeStorage.setItem('app-theme', themeId);
    document.documentElement.setAttribute('data-theme', themeId);
  };

  const toggleLanguage = () => {
    const idx = LANGUAGE_CYCLE.indexOf(language);
    const nextLang = LANGUAGE_CYCLE[(idx + 1) % LANGUAGE_CYCLE.length];
    setLanguage(nextLang);
  };

  return (
    <header className="mb-1.5 flex flex-wrap justify-between items-center shrink-0 gap-x-2 gap-y-1">
      <div className="min-w-0 pr-1">
        <div className={`flex items-center gap-1.5 font-bold text-[9px] uppercase tracking-wider mb-0.5 whitespace-nowrap ${isAdmin ? 'text-primary' : 'text-text-muted'}`}>
          <Shield size={12} className="shrink-0" />
          <span>{isAdmin ? t('adminMode') : t('standardMode')}</span>
        </div>
        <h1 className="text-lg font-bold tracking-tight leading-none whitespace-nowrap">{t('appTitle')}</h1>
        <p className="text-[10px] text-text-muted mt-0.5 truncate leading-tight">{t('appDesc')}</p>
      </div>
      
      <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 ml-auto">
        {onCheckUpdate && (
          <button
            type="button"
            onClick={onCheckUpdate}
            className={`flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              updateAvailable
                ? 'bg-primary text-white border border-primary animate-pulse'
                : 'bg-card border border-border text-text-muted hover:text-primary hover:border-primary/40'
            }`}
            title={t('checkForUpdates')}
          >
            <Sparkles size={11} className={updateAvailable ? 'text-white shrink-0' : 'text-primary shrink-0'} />
            <span>{updateAvailable ? t('updateAvailableBadge') : t('checkForUpdates')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onReboot}
          className="flex items-center gap-1 bg-red-500/10 border border-red-500/20 px-2 py-1 rounded-full shadow-sm text-[10px] font-bold text-red-600 dark:text-red-400 hover:bg-red-500 hover:text-white transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          title={t('rebootSystem')}
        >
          <Power size={12} className="shrink-0" />
          <span>{t('rebootSystem')}</span>
        </button>

        <button
          type="button"
          onClick={toggleLanguage}
          className="flex items-center gap-1 bg-card border border-border px-2 py-1 rounded-full shadow-sm text-[10px] font-bold text-text-muted hover:text-primary transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          title={t('toggleLanguage')}
        >
          <Globe size={12} className="shrink-0" />
          <span>{language.toUpperCase()}</span>
        </button>

        <div className="flex items-center gap-1.5 bg-card border border-border p-1 rounded-full shadow-sm">
          {THEMES.map(theme => (
            <button
              type="button"
              key={theme.id}
              onClick={() => handleThemeChange(theme.id)}
              className={`w-4 h-4 rounded-full transition-transform cursor-pointer ${currentTheme === theme.id ? 'scale-110 ring-2 ring-primary ring-offset-2 ring-offset-bg' : 'hover:scale-110 opacity-70 hover:opacity-100'}`}
              style={{ backgroundColor: theme.color }}
              title={t(theme.labelKey)}
            />
          ))}
        </div>
      </div>
    </header>
  );
};
