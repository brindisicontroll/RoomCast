import '../globals.css';
import './admin.css';

export const metadata = { title: 'RoomCast · Pannello', robots: { index: false, follow: false }, icons: { icon: '/logo.svg' } };

export default function Layout({ children }) {
  return <html lang="it"><body className="adm">{children}</body></html>;
}
