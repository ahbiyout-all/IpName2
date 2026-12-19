import React, { useState } from 'react';
import {
  Settings,
  AlertCircle,
  User,
  Building,
  Globe,
  ShieldCheck,
  ExternalLink as ExternalLinkIcon,
  FileText,
  Github,
  Scale,
  ChevronDown,
  ChevronUp,
  Check,
  Info,
  AlertTriangle,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { Modal } from './Modal';
import { CURRENT_VERSION } from '../hooks/useGitHubUpdate';
import { ExternalLink } from './ExternalLink';

interface FooterProps {
  onCheckUpdate?: () => void;
  uiZoom?: number;
  onChangeZoom?: (nextZoom: number) => void;
}

const MIT_LICENSE_FULL_TEXT = `MIT License

Copyright (c) 2026 AhBiYout

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

export const Footer: React.FC<FooterProps> = ({ onCheckUpdate, uiZoom = 100, onChangeZoom }) => {
  const { language, setLanguage, t } = useLanguage();
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [showFullMit, setShowFullMit] = useState(false);

  const openSourceLicenses = [
    {
      name: 'IpNameCore Native DLL',
      version: `v${CURRENT_VERSION} (ipname_core.dll)`,
      license: 'MIT',
      scope: 'native' as const,
      desc: t('libDescIpNameCore'),
      copyright: t('ipNameCoreCopyright'),
      url: 'https://github.com/ahbiyout-all/IpName2'
    },
    {
      name: 'Tauri Framework & Plugins',
      version: 'v2.11.1 (core / shell / process / log)',
      license: 'MIT / Apache-2.0',
      scope: 'runtime' as const,
      desc: t('libDescTauri'),
      copyright: 'Copyright (c) 2017-present, The Tauri Programme Contributors.',
      url: 'https://tauri.app'
    },
    {
      name: 'React & React DOM',
      version: 'v19.0.0',
      license: 'MIT',
      scope: 'runtime' as const,
      desc: t('libDescReact'),
      copyright: 'Copyright (c) Meta Platforms, Inc. and affiliates.',
      url: 'https://react.dev'
    },
    {
      name: 'Tailwind CSS',
      version: 'v4.1.14',
      license: 'MIT',
      scope: 'runtime' as const,
      desc: t('libDescTailwind'),
      copyright: 'Copyright (c) Tailwind Labs, Inc.',
      url: 'https://tailwindcss.com'
    },
    {
      name: 'Lucide React',
      version: 'v0.546.0',
      license: 'ISC',
      scope: 'runtime' as const,
      desc: t('libDescLucide'),
      copyright: 'Copyright (c) 2022 Lucide Contributors (portions © Cole Bemis).',
      url: 'https://lucide.dev'
    },
    {
      name: 'Motion',
      version: 'v12.23.24',
      license: 'MIT',
      scope: 'runtime' as const,
      desc: t('libDescMotion'),
      copyright: 'Copyright (c) 2018 Framer B.V.',
      url: 'https://motion.dev'
    },
    {
      name: 'Serde & Serde JSON (Rust)',
      version: 'v1.0',
      license: 'MIT / Apache-2.0',
      scope: 'runtime' as const,
      desc: t('libDescSerde'),
      copyright: 'Copyright (c) 2014-2017 Erick Tryzelaar and David Tolnay.',
      url: 'https://serde.rs'
    },
    {
      name: 'windows-sys (Rust)',
      version: 'v0.52',
      license: 'MIT / Apache-2.0',
      scope: 'runtime' as const,
      desc: t('libDescWindowsSys'),
      copyright: 'Copyright (c) Microsoft Corporation.',
      url: 'https://github.com/microsoft/windows-rs'
    },
    {
      name: 'base64 & log (Rust)',
      version: 'v0.22 / v0.4',
      license: 'MIT / Apache-2.0',
      scope: 'runtime' as const,
      desc: t('libDescBase64Log'),
      copyright: 'Copyright (c) Marshall Pierce / Alice Ryhl & The Rust Project Developers.',
      url: 'https://github.com/marshallpierce/rust-base64'
    },
    {
      name: 'Vite & @vitejs/plugin-react',
      version: 'v6.2.0 / v5.0.4',
      license: 'MIT',
      scope: 'build' as const,
      desc: t('libDescVite'),
      copyright: 'Copyright (c) 2019-present, Yuxi (Evan) You and Vite contributors.',
      url: 'https://vite.dev'
    },
    {
      name: 'TypeScript',
      version: '~5.8.2',
      license: 'Apache-2.0',
      scope: 'build' as const,
      desc: t('libDescTypeScript'),
      copyright: 'Copyright (c) Microsoft Corporation.',
      url: 'https://www.typescriptlang.org'
    },
    {
      name: 'Jimp',
      version: 'v0.22.10',
      license: 'MIT',
      scope: 'build' as const,
      desc: t('libDescJimp'),
      copyright: 'Copyright (c) 2018 Oliver Moran.',
      url: 'https://github.com/jimp-dev/jimp'
    }
  ];

  const getScopeBadgeLabel = (scope: 'native' | 'runtime' | 'build') => {
    if (scope === 'native') return t('nativeDependencyBadge');
    if (scope === 'build') return t('buildToolBadge');
    return t('runtimeDependencyBadge');
  };

  const getScopeBadgeStyle = (scope: 'native' | 'runtime' | 'build') => {
    if (scope === 'native') {
      return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
    }
    if (scope === 'build') {
      return 'bg-secondary/60 text-muted-foreground border-border';
    }
    return 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20';
  };

  return (
    <>
      <footer className="mt-1 pt-1.5 border-t border-border flex flex-wrap justify-between items-center gap-x-2 gap-y-0.5 text-muted-foreground text-[10px] tracking-wide font-medium shrink-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {onChangeZoom && (
            <div
              className="flex items-center gap-1 bg-secondary/50 px-1.5 py-0.5 rounded border border-border/50"
              title={t('zoomSliderTooltip')}
            >
              <button
                type="button"
                onClick={() => onChangeZoom(uiZoom - 5)}
                disabled={uiZoom <= 75}
                className="p-0.5 rounded text-muted-foreground hover:text-primary disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                title={t('zoomOutTooltip')}
                aria-label={t('zoomOutTooltip')}
              >
                <ZoomOut size={10} />
              </button>
              <input
                type="range"
                min={75}
                max={125}
                step={5}
                value={uiZoom}
                onChange={(e) => onChangeZoom(Number(e.target.value))}
                onDoubleClick={() => onChangeZoom(100)}
                className="zoom-slider w-14 sm:w-16"
                aria-label={t('uiZoomLabel')}
                aria-valuetext={`${uiZoom}%`}
              />
              <button
                type="button"
                onClick={() => onChangeZoom(uiZoom + 5)}
                disabled={uiZoom >= 125}
                className="p-0.5 rounded text-muted-foreground hover:text-primary disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                title={t('zoomInTooltip')}
                aria-label={t('zoomInTooltip')}
              >
                <ZoomIn size={10} />
              </button>
              <button
                type="button"
                onClick={() => onChangeZoom(100)}
                className={`text-[9px] font-mono font-bold tabular-nums min-w-[28px] text-center rounded px-0.5 transition-colors cursor-pointer ${
                  uiZoom !== 100 ? 'text-primary hover:bg-primary/10' : 'text-muted-foreground hover:text-foreground'
                }`}
                title={t('zoomResetTooltip')}
                aria-label={t('zoomResetTooltip')}
              >
                {uiZoom}%
              </button>
            </div>
          )}
          <button 
            type="button"
            onClick={() => setIsAboutOpen(true)}
            className="flex items-center gap-1.5 cursor-pointer hover:text-primary transition-colors focus:outline-none font-bold"
            title={t('aboutTitle')}
          >
            <Settings size={11} className="animate-pulse text-primary" />
            <span>v{CURRENT_VERSION}</span>
          </button>
          <div className="flex items-center gap-1 text-foreground/80" title={`${t('author')}: AhBiYout`}>
            <User size={11} className="text-primary/70" />
            <span className="font-semibold">AhBiYout</span>
          </div>
          <div className="flex items-center gap-1" title="GitHub: https://github.com/ahbiyout-all/IpName2">
            <Github size={11} className="text-primary/70" />
            <ExternalLink 
              href="https://github.com/ahbiyout-all/IpName2" 
              title="GitHub: https://github.com/ahbiyout-all/IpName2"
              className="hover:text-primary transition-colors font-medium text-foreground/70"
            >
              GitHub
            </ExternalLink>
          </div>
          <div className="flex items-center gap-1" title={`${t('blog')}: https://ahbiyoutvibe.blogspot.com/`}>
            <Globe size={11} className="text-primary/70" />
            <ExternalLink 
              href="https://ahbiyoutvibe.blogspot.com/" 
              title={`${t('blog')}: https://ahbiyoutvibe.blogspot.com/`}
              className="hover:text-primary transition-colors font-medium text-foreground/70"
            >
              ahbiyoutvibe.blogspot.com
            </ExternalLink>
          </div>
          <div className="flex items-center gap-1" title={`${t('affiliation')}: (주)청운정보시스템 ( https://www.cisnet.co.kr )`}>
            <Building size={11} className="text-primary/70 shrink-0" />
            <ExternalLink 
              href="https://www.cisnet.co.kr" 
              title={`${t('affiliation')}: (주)청운정보시스템 ( https://www.cisnet.co.kr )`}
              className="hover:text-primary transition-colors font-medium text-foreground/70 whitespace-nowrap"
            >
              (주)청운정보시스템 ( cisnet.co.kr )
            </ExternalLink>
          </div>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <div className="flex items-center gap-0.5 bg-secondary/50 px-1 py-0.5 rounded border border-border/50 text-[9px]">
            {(['ko', 'en', 'ja', 'zh'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`px-1 py-0.5 rounded font-bold uppercase transition-colors cursor-pointer ${
                  language === lang ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
                title={`Language: ${lang.toUpperCase()}`}
              >
                {lang === 'ko' ? 'KR' : lang === 'en' ? 'EN' : lang === 'ja' ? 'JP' : 'CN'}
              </button>
            ))}
          </div>
          {onCheckUpdate && (
            <button
              type="button"
              onClick={onCheckUpdate}
              className="text-[9px] font-bold text-muted-foreground hover:text-primary transition-colors cursor-pointer"
            >
              {t('checkForUpdates')}
            </button>
          )}
          <div className="flex items-center gap-1.5 text-amber-600 font-bold text-[9px] uppercase tracking-wider">
            <AlertCircle size={11} />
            <span>{t('rebootRequiredBadge')}</span>
          </div>
        </div>
      </footer>

      <Modal
        isOpen={isAboutOpen}
        onClose={() => {
          setIsAboutOpen(false);
          setShowFullMit(false);
        }}
        title={t('aboutTitle')}
        footer={
          <button
            type="button"
            onClick={() => {
              setIsAboutOpen(false);
              setShowFullMit(false);
            }}
            className="px-4 py-1.5 bg-primary hover:bg-primary-hover text-primary-foreground font-bold rounded-lg text-xs transition-colors shadow-sm focus:outline-none cursor-pointer"
          >
            {t('close')}
          </button>
        }
      >
        <div className="flex flex-col gap-3.5 max-h-[70vh] overflow-y-auto pr-1 custom-scrollbar">
          {/* Main App Info Section */}
          <div className="flex items-start gap-3 p-3 bg-secondary/30 rounded-xl border border-border/50">
            <div className="p-2.5 bg-primary/10 rounded-xl border border-primary/20 text-primary self-start shrink-0">
              <Settings size={24} className="animate-spin-slow" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="font-bold text-base text-foreground leading-tight">IpName2 v{CURRENT_VERSION}</h4>
                <span className="px-1.5 py-0.5 rounded bg-primary/10 border border-primary/25 text-primary text-[9px] font-bold tracking-wide">
                  SPDX: MIT
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-normal">{t('appDesc')}</p>
              
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-3 pt-2.5 border-t border-border/40 text-[11px]">
                <div className="flex items-center gap-1.5 text-muted-foreground min-w-0">
                  <Settings size={12} className="text-primary/70 shrink-0" />
                  <span className="truncate">{t('version')}: <strong className="text-foreground font-medium">v{CURRENT_VERSION} ({t('editionStableLabel')})</strong></span>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground min-w-0">
                  <User size={12} className="text-primary/70 shrink-0" />
                  <span className="truncate">{t('author')}: <strong className="text-foreground font-medium">AhBiYout</strong></span>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground col-span-2">
                  <ShieldCheck size={12} className="text-primary/70 shrink-0" />
                  <span>{t('copyright')}: <strong className="text-foreground font-medium">© 2026 AhBiYout</strong></span>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground col-span-2 min-w-0">
                  <Github size={12} className="text-primary/70 shrink-0" />
                  <span className="shrink-0">GitHub: </span>
                  <ExternalLink
                    href="https://github.com/ahbiyout-all/IpName2"
                    className="text-primary hover:underline font-medium flex items-center gap-0.5 truncate"
                  >
                    github.com/ahbiyout-all/IpName2
                    <ExternalLinkIcon size={9} className="shrink-0" />
                  </ExternalLink>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground col-span-2 min-w-0">
                  <Globe size={12} className="text-primary/70 shrink-0" />
                  <span className="shrink-0">{t('blog')}: </span>
                  <ExternalLink
                    href="https://ahbiyoutvibe.blogspot.com/"
                    className="text-primary hover:underline font-medium flex items-center gap-0.5 truncate"
                  >
                    ahbiyoutvibe.blogspot.com
                    <ExternalLinkIcon size={9} className="shrink-0" />
                  </ExternalLink>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground col-span-2 min-w-0">
                  <Building size={12} className="text-primary/70 shrink-0" />
                  <span className="shrink-0">{t('affiliation')}: </span>
                  <ExternalLink
                    href="https://www.cisnet.co.kr"
                    className="text-primary hover:underline font-medium flex items-center gap-0.5 truncate"
                  >
                    (주)청운정보시스템 ( cisnet.co.kr )
                    <ExternalLinkIcon size={9} className="shrink-0" />
                  </ExternalLink>
                </div>
              </div>
            </div>
          </div>

          {/* Project MIT License Summary & Expandable Canonical Text */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h5 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Scale size={14} className="text-primary" />
                {t('projectLicenseLabel')}
              </h5>
              <button
                type="button"
                onClick={() => setShowFullMit((prev) => !prev)}
                className="text-[10px] font-bold text-primary hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                <span>{showFullMit ? t('hideMitFullText') : t('viewMitFullText')}</span>
                {showFullMit ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            </div>
            <div className="bg-secondary/25 rounded-xl p-3 border border-border/60 flex flex-col gap-2 text-[11px]">
              <p className="text-foreground/90 font-medium leading-relaxed">{t('mitLicenseSummary')}</p>
              <div className="grid grid-cols-1 gap-1.5 pt-1.5 border-t border-border/40 text-[10.5px]">
                <div className="flex items-start gap-1.5">
                  <Check size={12} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span className="text-muted-foreground">
                    <strong className="text-foreground">{t('licensePermissionsLabel')}:</strong> {t('licensePermissionsValue')}
                  </span>
                </div>
                <div className="flex items-start gap-1.5">
                  <Info size={12} className="text-sky-500 shrink-0 mt-0.5" />
                  <span className="text-muted-foreground">
                    <strong className="text-foreground">{t('licenseConditionsLabel')}:</strong> {t('licenseConditionsValue')}
                  </span>
                </div>
                <div className="flex items-start gap-1.5">
                  <AlertTriangle size={12} className="text-amber-500 shrink-0 mt-0.5" />
                  <span className="text-muted-foreground">
                    <strong className="text-foreground">{t('licenseLimitationsLabel')}:</strong> {t('licenseLimitationsValue')}
                  </span>
                </div>
              </div>
              {showFullMit && (
                <pre className="mt-1 p-2.5 rounded-lg bg-card border border-border text-[9.5px] leading-relaxed text-muted-foreground font-mono whitespace-pre-wrap break-words select-text">
                  {MIT_LICENSE_FULL_TEXT}
                </pre>
              )}
            </div>
          </div>

          {/* Terms & License Notice Section */}
          <div className="flex flex-col gap-2">
            <h5 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <FileText size={14} className="text-primary" />
              {t('licenseNoticeTitle')}
            </h5>
            <div className="bg-secondary/20 rounded-xl p-3 border border-border/60 flex flex-col gap-2 text-[11px] text-muted-foreground leading-relaxed">
              <p>{t('termsPoint1')}</p>
              <p>{t('termsPoint2')}</p>
              <p>{t('termsPoint3')}</p>
            </div>
          </div>

          {/* Audited Open Source & Native Component Inventory */}
          <div className="flex flex-col gap-2">
            <h5 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-500" />
              {t('openSourceLicenses')} ({openSourceLicenses.length})
            </h5>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {t('licenseDesc')}
            </p>

            {/* Scrollable list of dependencies */}
            <div className="flex flex-col gap-2 max-h-[240px] overflow-y-auto pr-1 border border-border rounded-xl p-2 bg-card-hover/20">
              {openSourceLicenses.map((lib, idx) => (
                <div 
                  key={idx} 
                  className="p-2 rounded-lg bg-card border border-border hover:border-primary/30 hover:bg-secondary/10 transition-all text-xs flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2 font-bold text-[11.5px]">
                    <span className="text-foreground min-w-0 truncate">
                      {lib.name}{' '}
                      <span className="text-[10px] text-muted-foreground font-medium">{lib.version}</span>
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className={`px-1.5 py-0.5 border text-[8.5px] rounded font-semibold ${getScopeBadgeStyle(lib.scope)}`}>
                        {getScopeBadgeLabel(lib.scope)}
                      </span>
                      <span className="px-1.5 py-0.5 bg-primary/10 text-primary text-[9px] rounded font-bold uppercase tracking-wide">
                        {lib.license}
                      </span>
                    </div>
                  </div>
                  <div className="text-[10px] text-foreground/80 leading-snug">
                    {lib.desc}
                  </div>
                  <div className="text-[9.5px] text-muted-foreground leading-tight">
                    {lib.copyright}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1">
                    <Globe size={10} className="text-muted-foreground/70 shrink-0" />
                    <ExternalLink 
                      href={lib.url} 
                      className="text-[10px] text-primary/80 hover:text-primary hover:underline flex items-center gap-0.5 transition-colors truncate"
                    >
                      {lib.url.replace(/^https?:\/\//, '')}
                      <ExternalLinkIcon size={8} className="shrink-0" />
                    </ExternalLink>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
};
