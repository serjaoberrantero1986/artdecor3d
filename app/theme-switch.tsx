'use client';

export default function ThemeSwitch(){
  function toggle(){
    const root=document.documentElement;
    const theme=root.dataset.theme==='light'?'dark':'light';
    root.dataset.theme=theme;
    try{localStorage.setItem('artdecor-theme',theme);}catch{/* Tema disponível nesta página. */}
  }
  return <button className="theme-switch" type="button" onClick={toggle}>
    <span className="sun">Ativar tema claro</span>
    <span className="moon">Ativar tema escuro</span>
    <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" aria-hidden="true">
      <g className="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></g>
      <path className="moon" strokeLinejoin="round" d="M20.7 14.1A9 9 0 0 1 9.9 3.3a9 9 0 1 0 10.8 10.8Z"/>
    </svg>
  </button>;
}
