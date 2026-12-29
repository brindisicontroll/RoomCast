'use client';
import { useEffect, useState } from 'react';

/** Il pulsante principale segue il dispositivo di chi guarda. */
export default function DownloadButton({ lang }) {
  const [os, setOs] = useState('windows');
  useEffect(() => {
    const ua = navigator.userAgent;
    // l'ordine conta: Android si dichiara anche Linux, l'iPad recente si dichiara Mac
    if (/Android/i.test(ua)) setOs('android');
    else if (/iPhone|iPad|iPod|Macintosh/i.test(ua)) setOs('apple');
    else if (/Linux/i.test(ua)) setOs('linux');
  }, []);
  const label = {
    it: { windows: 'Scarica per Windows', android: 'Scarica per Android', linux: 'Aggiungi una stanza Linux', apple: 'Da Apple basta AirPlay' },
    en: { windows: 'Download for Windows', android: 'Download for Android', linux: 'Add a Linux room', apple: 'On Apple, just use AirPlay' },
  }[lang][os];
  const href = { linux: '#download', apple: '#how' }[os] ?? `/download/${os}`;
  return <a className="btn p" href={href}>{label}</a>;
}
