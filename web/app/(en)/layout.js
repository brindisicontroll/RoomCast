import '../globals.css';
import Shell from '@/components/Shell';
import { meta } from '@/lib/metadata';

export const metadata = meta('en');

export default function Layout({ children }) {
  return <Shell lang="en">{children}</Shell>;
}
