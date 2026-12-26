import Docs from '@/components/Docs';
import { page, slugs } from '@/lib/docs';

export const dynamicParams = false;
export const generateStaticParams = () => slugs('it').map(s => ({ slug: s ? [s] : [] }));
const name = async params => (await params).slug?.[0] ?? '';

export async function generateMetadata({ params }) {
  return { title: page('it', await name(params)).title + ' — RoomCast Docs' };
}

export default async function Page({ params }) {
  return <Docs lang="it" slug={await name(params)} />;
}
