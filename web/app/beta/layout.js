import '../globals.css';
import '../admin/admin.css';
import './beta.css';

export const metadata = { title: 'RoomCast · Beta', robots: { index: false, follow: false }, icons: { icon: '/logo.svg' } };

export default function Layout({ children }) {
  return <html lang="it"><body className="adm">{children}</body></html>;
}
