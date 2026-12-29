'use client';
import { useEffect, useState } from 'react';

export default function Version({ lang }) {
  const [version, setVersion] = useState('');
  useEffect(() => { fetch('/api/stats').then(r => r.json()).then(d => setVersion(d.repo?.releases?.[0]?.version || '')).catch(() => {}); }, []);
  return version ? <p>{lang === 'it' ? 'Ultima versione' : 'Latest version'} {version}</p> : null;
}
