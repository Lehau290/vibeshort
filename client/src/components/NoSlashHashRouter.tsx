import React, { useEffect, useMemo, useState } from 'react';
import { Router, createPath, parsePath, type Navigator, type To } from 'react-router-dom';

function readLocationFromHash() {
  const rawHash = window.location.hash.replace(/^#/, '');
  // Normalize "#trang-chu" or "#/trang-chu" -> "/trang-chu"
  const normalized = rawHash.replace(/^\/+/, '');
  const fullPath = normalized ? `/${normalized}` : '/trang-chu';
  const parsed = parsePath(fullPath);

  return {
    pathname: parsed.pathname || '/trang-chu',
    search: parsed.search || '',
    hash: '',
    state: window.history.state?.usr ?? null,
    key: window.history.state?.key || 'default',
  };
}

function toNoSlashHash(to: To): string {
  const pathStr = typeof to === 'string' ? to : createPath(to);
  const clean = pathStr.replace(/^#?\/+/, '');
  return `#${clean || 'trang-chu'}`;
}

export function NoSlashHashRouter({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useState(readLocationFromHash);

  useEffect(() => {
    // Ensure initial root URL immediately displays #trang-chu
    if (!window.location.hash || window.location.hash === '#' || window.location.hash === '#/') {
      window.history.replaceState(window.history.state, '', '#trang-chu');
    }

    const handleChange = () => {
      setLocation(readLocationFromHash());
    };

    window.addEventListener('hashchange', handleChange);
    window.addEventListener('popstate', handleChange);
    return () => {
      window.removeEventListener('hashchange', handleChange);
      window.removeEventListener('popstate', handleChange);
    };
  }, []);

  const navigator = useMemo<Navigator>(
    () => ({
      createHref(to) {
        return toNoSlashHash(to);
      },
      push(to, state) {
        const nextHash = toNoSlashHash(to);
        const key = Math.random().toString(36).slice(2, 10);
        window.history.pushState({ usr: state ?? null, key }, '', nextHash);
        setLocation(readLocationFromHash());
      },
      replace(to, state) {
        const nextHash = toNoSlashHash(to);
        const key = Math.random().toString(36).slice(2, 10);
        window.history.replaceState({ usr: state ?? null, key }, '', nextHash);
        setLocation(readLocationFromHash());
      },
      go(delta) {
        window.history.go(delta);
      },
    }),
    []
  );

  return (
    <Router location={location} navigator={navigator}>
      {children}
    </Router>
  );
}
