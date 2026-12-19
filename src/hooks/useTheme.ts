import { useCallback, useEffect, useState } from 'react';

function getInitialTheme(): 'dark' | 'light' {
  try {
    const saved = window.localStorage.getItem('schemal-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch (err) {
    console.warn('No se pudo leer la preferencia de tema en localStorage.', err);
  }
  return 'dark';
}

export function useTheme() {
  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme);

  // Theme sync with <html> + localStorage persistence
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('schemal-theme', theme);
    } catch (err) {
      console.warn('No se pudo guardar la preferencia de tema en localStorage.', err);
    }
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), []);

  return { theme, toggleTheme };
}
