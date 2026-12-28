#!/usr/bin/env node
/**
 * Writes the Russian and English landing pages (landing/public/ru, /en) and the
 * sitemap from the Uzbek page and the strings in main.js. The landing page has
 * no build step on deploy, so the output is committed: after changing
 * index.html or a string, run `node scripts/build-landing.mjs` and commit.
 * With --check it only reports whether the committed pages are current.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'landing', 'public');
const SITE = 'https://shelfiee.uz';
const LOCALES = { uz: { path: '/', og: 'uz_UZ' }, ru: { path: '/ru/', og: 'ru_RU' }, en: { path: '/en/', og: 'en_US' } };

const script = readFileSync(join(root, 'assets/main.js'), 'utf8');
const start = script.indexOf('var STRINGS = ') + 'var STRINGS = '.length;
const STRINGS = new Function(`return (${script.slice(start, script.indexOf('\n};', start) + 2)})`)();

// Assets are cached for an hour and their names never change, so a new page could
// run an old script. The content's hash in the address makes a change load at once.
const stamp = (html, name) => {
  const hash = createHash('sha256').update(readFileSync(join(root, 'assets', name))).digest('hex').slice(0, 8);
  return html.replace(new RegExp(`/assets/${name.replace('.', '\\.')}(\\?v=\\w+)?"`, 'g'), `/assets/${name}?v=${hash}"`);
};
const template = stamp(stamp(readFileSync(join(root, 'index.html'), 'utf8'), 'main.js'), 'styles.css');
const escapeText = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttr = (value) => escapeText(value).replace(/"/g, '&quot;');

function page(lang) {
  const strings = STRINGS[lang];
  const { path, og } = LOCALES[lang];
  let out = template.replace('<html lang="uz">', `<html lang="${lang}">`);

  // Text between tags.
  out = out.replace(/(<[a-z0-9]+\b[^>]*\bdata-i18n="([^"]+)"[^>]*>)[^<]*(<\/[a-z0-9]+>)/g, (whole, open, key, close) =>
    strings[key] == null ? whole : `${open}${escapeText(strings[key])}${close}`
  );
  // Attributes named by data-i18n-attr="content:meta.title".
  out = out.replace(/<[a-z]+\b[^>]*\bdata-i18n-attr="([^"]+)"[^>]*>/g, (tag, pairs) =>
    pairs.split(',').reduce((current, pair) => {
      const [attribute, key] = pair.split(':').map((part) => part.trim());
      if (strings[key] == null) return current;
      return current.replace(new RegExp(`(\\s${attribute}=")[^"]*(")`), (_, a, b) => `${a}${escapeAttr(strings[key])}${b}`);
    }, tag)
  );

  return out
    .replace('<span class="lang-current">UZ</span>', `<span class="lang-current">${lang.toUpperCase()}</span>`)
    .replace(`<link rel="canonical" href="${SITE}/">`, `<link rel="canonical" href="${SITE}${path}">`)
    .replace(`<meta property="og:url" content="${SITE}/">`, `<meta property="og:url" content="${SITE}${path}">`)
    .replace('<meta property="og:locale" content="uz_UZ">', `<meta property="og:locale" content="${og}">`)
    .replace('/assets/og.png', `/assets/og-${lang}.png`)
    .replace(/(<script type="application\/ld\+json">)(.*?)(<\/script>)/, (_, open, json, close) => {
      const data = JSON.parse(json);
      for (const node of data['@graph']) {
        if (node['@type'] !== 'SoftwareApplication') continue;
        node.url = `${SITE}${path}`;
        node.description = strings['meta.description'];
      }
      return `${open}${JSON.stringify(data)}${close}`;
    });
}

const alternates = Object.entries(LOCALES)
  .map(([lang, { path }]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${SITE}${path}"/>`)
  .join('\n');
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${Object.values(LOCALES)
  .map(({ path }) => `  <url>\n    <loc>${SITE}${path}</loc>\n${alternates}\n  </url>`)
  .join('\n')}
</urlset>
`;

const files = { 'index.html': template, 'ru/index.html': page('ru'), 'en/index.html': page('en'), 'sitemap.xml': sitemap };
const check = process.argv.includes('--check');
let stale = 0;
for (const [name, content] of Object.entries(files)) {
  const file = join(root, name);
  if (existsSync(file) && readFileSync(file, 'utf8') === content) continue;
  stale += 1;
  if (check) console.error(`out of date: landing/public/${name}`);
  else {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
    console.log(`wrote landing/public/${name}`);
  }
}
process.exit(check && stale > 0 ? 1 : 0);
