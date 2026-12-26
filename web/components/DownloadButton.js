'use client';
import { useEffect, useState } from 'react';

/** Il pulsante principale segue il dispositivo di chi guarda. */
export default function DownloadButton({ lang }) {
  const [os, setOs] = useState('windows');
  useEffect(() => {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) setOs('android');
  }, []);
  const label = {
    it: { windows: 'Scarica per Windows', android: 'Scarica per Android' },
    en: { windows: 'Download for Windows', android: 'Download for Android' },
  }[lang][os];
  return <a className="btn p" href={`/download/${os}`}>{label}</a>;
}
