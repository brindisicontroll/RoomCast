'use client';
import { useEffect } from 'react';

export default function ViewBeacon() {
  useEffect(() => { fetch('/api/view', { method: 'POST', keepalive: true }).catch(() => {}); }, []);
  return null;
}
