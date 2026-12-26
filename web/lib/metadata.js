import content from './content.json';

export const meta = lang => ({
  metadataBase: new URL('https://roomcast.brindisicontroll.eu'),
  title: content[lang].title,
  description: content[lang].desc,
  icons: { icon: '/logo.svg' },
  openGraph: { title: content[lang].title, description: content[lang].desc, images: [`/shots/banner-${lang}.png`] },
});
