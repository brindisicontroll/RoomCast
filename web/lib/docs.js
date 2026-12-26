// Le guide di docs/{it,en} diventano le pagine /docs del sito. Sono testi nostri, della repository.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Marked } from 'marked';

// slug -> [file italiano, file inglese]; l'indirizzo usa il nome del file nella sua lingua
export const PAGES = [
  ['', ''], ['server', 'server'], ['stanze', 'rooms'], ['app', 'app'], ['uso', 'usage'], ['problemi', 'troubleshooting'],
  ['faq', 'faq'], ['api', 'api'], ['sicurezza', 'security'], ['sviluppo', 'development'],
];
export const SECTIONS = {
  it: [['Per iniziare', ['', 'server', 'stanze', 'app']], ['Usare RoomCast', ['uso', 'problemi', 'faq']], ['Per chi sviluppa', ['api', 'sicurezza', 'sviluppo']]],
  en: [['Getting started', ['', 'server', 'rooms', 'app']], ['Using RoomCast', ['usage', 'troubleshooting', 'faq']], ['For developers', ['api', 'security', 'development']]],
};

const GITHUB = 'https://github.com/brindisicontroll/RoomCast/blob/main';
export const base = lang => (lang === 'it' ? '/docs' : '/en/docs');
export const slugs = lang => PAGES.map(p => p[lang === 'it' ? 0 : 1]);

const read = (lang, slug) => readFileSync(path.join(process.cwd(), '..', 'docs', lang, `${slug || 'README'}.md`), 'utf8');
const plain = s => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*_#>|]/g, '').trim();
const anchor = s => plain(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sezione';

function link(lang, href) {
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  const [file, hash = ''] = href.split('#');
  const target = path.posix.normalize(path.posix.join('docs', lang, file));
  const m = target.match(/^docs\/(it|en)\/([A-Za-z-]+)\.md$/);
  const to = m ? `${base(m[1])}${m[2] === 'README' ? '' : '/' + m[2]}` : `${GITHUB}/${target}`;
  return to + (hash ? '#' + hash : '');
}

export function page(lang, slug) {
  const toc = [], used = {};
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth, text }) {
        let id = anchor(text);
        if (used[id]) id += '-' + used[id]++; else used[id] = 1;
        if (depth > 1) toc.push({ id, depth, text: plain(text) });
        return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      link({ href, tokens }) {
        const to = link(lang, href);
        const out = to.startsWith('http') ? ' rel="noopener noreferrer"' : '';
        return `<a href="${to.replace(/"/g, '%22')}"${out}>${this.parser.parseInline(tokens)}</a>`;
      },
    },
  });
  const md = read(lang, slug);
  const html = marked.parse(md).replace(/<table>/g, '<div class="scroll"><table>').replace(/<\/table>/g, '</table></div>');
  return { html, toc, title: plain(md.match(/^#\s+(.+)$/m)?.[1] || 'Docs') };
}

/** Titoli e testo di ogni pagina, per la ricerca. */
export function index(lang) {
  return slugs(lang).map(slug => {
    const md = read(lang, slug);
    return { slug, title: slug ? plain(md.match(/^#\s+(.+)$/m)?.[1] || slug) : lang === 'it' ? 'Introduzione' : 'Introduction', text: plain(md).replace(/\s+/g, ' ') };
  });
}
