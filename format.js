// Shared citation logic for the popup and the options page.
(function (root) {
  'use strict';

  const DEFAULTS = {
    preset: 'acs',
    customTemplate: '{author}, *{journal}* **{year}**[, {volume}][, {pages}]',
    nameFormat: 'full',          // see NAME_FORMATS
    maxAuthors: 2,               // more authors than this -> "First et al."
    andWord: '&',
    etAlItalic: false,
    useAbbrev: true,
    pageMode: 'range',           // range | first
    useCrossref: true,
    fontFamily: '',
    autoCopy: false,
    copyRich: true
  };

  const PRESETS = {
    acs:    { label: 'ACS風 — Smith et al. J. Am. Chem. Soc. 2024, 146, 1234.',
              template: '{author} *{journal}* **{year}**[, *{volume}*][, {pages}].' },
    nature: { label: 'Nature風 — Smith et al. Nature 600, 123 (2024).',
              template: '{author} *{journal}*[ **{volume}**][, {pages}] ({year}).' },
    cell:   { label: 'Cell風 — Smith et al. (2024). Cell 184, 123.',
              template: '{author} ({year}). *{journal}*[ *{volume}*][, {pages}].' },
    short:  { label: '短縮 — Smith et al., Nature (2024)',
              template: '{author}, *{journal}* ({year})' },
    doi:    { label: '短縮+DOI — Smith et al., Nature (2024) doi:…',
              template: '{author}, *{journal}* ({year})[ doi:{doi}]' },
    custom: { label: 'カスタム（設定画面で編集）', template: null }
  };

  const NAME_FORMATS = {
    full: 'Taisei Naobayashi（フルネーム）',
    full_inverted: 'Naobayashi, Taisei',
    last: 'Naobayashi（姓のみ）',
    last_initials: 'Naobayashi, T.',
    last_initials_nodot: 'Naobayashi T',
    initials_last: 'T. Naobayashi'
  };

  const PLACEHOLDERS = {
    author: '著者（設定の形式・et al. ルールを適用）',
    first_author: '筆頭著者の姓のみ',
    journal: '雑誌名（略称設定に従う）',
    journal_full: '雑誌名（正式）',
    journal_abbr: '雑誌名（略称、なければ正式）',
    year: '年',
    volume: '巻',
    issue: '号',
    pages: 'ページ（範囲 or 最初のページ）',
    first_page: '最初のページ / 論文番号',
    doi: 'DOI',
    doi_url: 'https://doi.org/…',
    title: '論文タイトル（通常は使わない）'
  };

  const SAMPLE = {
    authors: [
      { family: 'Yamada', given: 'Taro' },
      { family: 'Smith', given: 'John A.' },
      { family: 'Müller', given: 'Anna' }
    ],
    journal: 'Journal of the American Chemical Society',
    journalAbbr: 'J. Am. Chem. Soc.',
    year: '2024', volume: '146', issue: '12',
    firstPage: '1234', lastPage: '1240',
    doi: '10.1021/jacs.4c00000',
    title: '（サンプル）'
  };

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plain = s => ({ text: String(s || ''), html: esc(s || '') });

  function normalizeDoi(s) {
    if (!s) return '';
    let str = String(s);
    try { str = decodeURIComponent(str); } catch (e) { /* keep raw */ }
    const m = str.match(/10\.\d{4,9}\/[^\s"'<>?#]+/);
    if (!m) return '';
    let d = m[0]
      .replace(/[.,;:)\]]+$/, '')
      .replace(/\/(full|abstract|pdf|epdf|html|fulltext|meta)$/i, '')
      .replace(/(\.full)?\.pdf(\+html)?$/i, '')
      .replace(/\.full$/i, '');
    if (/^10\.1101\//.test(d)) d = d.replace(/v\d+$/, '');   // bioRxiv / medRxiv version suffix
    return d;
  }

  function yearOf(s) {
    const m = String(s || '').match(/(1[89]|20)\d{2}/);
    return m ? m[0] : '';
  }

  const PARTICLES = new Set(['van', 'von', 'der', 'den', 'de', 'del', 'della', 'di', 'da', 'du', 'le', 'la', 'dos', 'das', 'ter', 'ten', 'st.']);

  function parseName(s) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    if (s.includes(',')) {
      const [f, ...g] = s.split(',');
      return { family: f.trim(), given: g.join(' ').trim() };
    }
    const parts = s.split(' ');
    if (parts.length === 1) return { family: s, given: '' };
    if (/[぀-ヿ一-鿿]/.test(s)) {           // 日本語・中国語表記は「姓 名」
      return { family: parts[0], given: parts.slice(1).join(' ') };
    }
    let i = parts.length - 1;
    while (i > 1 && PARTICLES.has(parts[i - 1].toLowerCase())) i--;
    return { family: parts.slice(i).join(' '), given: parts.slice(0, i).join(' ') };
  }

  function initials(given, dot) {
    return given.split(/[\s.]+/).filter(Boolean).map(p =>
      p.split('-').filter(Boolean).map(q => q.charAt(0).toUpperCase() + (dot ? '.' : '')).join('-')
    ).join(dot ? ' ' : '');
  }

  function formatName(a, fmt) {
    const fam = a.family || a.name || '';
    if (!a.given || fmt === 'last') return fam;
    const cjk = /[぀-ヿ一-鿿]/.test(fam + a.given);
    switch (fmt) {
      case 'full': return cjk ? `${fam}${a.given}` : `${a.given} ${fam}`;
      case 'full_inverted': return cjk ? `${fam}${a.given}` : `${fam}, ${a.given}`;
      case 'last_initials': return `${fam}, ${initials(a.given, true)}`;
      case 'last_initials_nodot': return `${fam} ${initials(a.given, false)}`;
      case 'initials_last': return `${initials(a.given, true)} ${fam}`;
      default: return fam;
    }
  }

  function formatAuthors(authors, s) {
    const names = (authors || []).map(a => formatName(a, s.nameFormat)).filter(Boolean);
    if (!names.length) return plain('');
    const max = Math.max(1, parseInt(s.maxAuthors, 10) || 1);
    if (names.length > max) {
      return {
        text: `${names[0]} et al.`,
        html: `${esc(names[0])} ${s.etAlItalic ? '<i>et al.</i>' : 'et al.'}`
      };
    }
    const sep = s.nameFormat === 'last_initials' || s.nameFormat === 'full_inverted' ? '; ' : ', ';
    const conj = (s.andWord || '&').trim();
    let t;
    if (names.length === 1) t = names[0];
    else if (names.length === 2) t = `${names[0]} ${conj} ${names[1]}`;
    else t = names.slice(0, -1).join(sep) + `${sep.trim()} ${conj} ` + names[names.length - 1];
    return plain(t);
  }

  function resolveAbbr(d, abbrMap) {
    if (abbrMap && d.journal && abbrMap[d.journal]) return abbrMap[d.journal];
    return d.journalAbbr || d.journal || '';
  }

  function buildValues(d, s, abbrMap, overrides) {
    const abbr = resolveAbbr(d, abbrMap);
    const full = d.journal || abbr;
    let first = d.firstPage || '';
    let last = d.lastPage || '';
    if (!first && d.pages) [first, last] = String(d.pages).split(/[-–—]/).map(x => (x || '').trim());
    const range = first && last && last !== first ? `${first}–${last}` : first;
    const v = {
      author: formatAuthors(d.authors, s),
      first_author: plain(d.authors && d.authors[0] ? (d.authors[0].family || d.authors[0].name || '') : ''),
      journal: plain(s.useAbbrev ? abbr : full),
      journal_full: plain(full),
      journal_abbr: plain(abbr),
      year: plain(d.year),
      volume: plain(d.volume),
      issue: plain(d.issue),
      pages: plain(s.pageMode === 'first' ? first : range),
      first_page: plain(first),
      doi: plain(d.doi),
      doi_url: plain(d.doi ? `https://doi.org/${d.doi}` : ''),
      title: plain(d.title)
    };
    for (const [k, val] of Object.entries(overrides || {})) {
      v[k] = plain(val);
      if (k === 'author' && s.etAlItalic) v[k].html = v[k].html.replace(/et al\./, '<i>et al.</i>');
    }
    return v;
  }

  function templateFor(s) {
    if (s.preset === 'custom' || !PRESETS[s.preset]) return s.customTemplate || DEFAULTS.customTemplate;
    return PRESETS[s.preset].template;
  }

  // Template syntax: {key} placeholder, *italic*, **bold**, [optional part] (dropped if any {key} inside is empty)
  function render(tpl, vals, s) {
    const has = k => vals[k] && vals[k].text;
    tpl = tpl.replace(/\[([^\[\]]*)\]/g, (m, inner) => {
      const keys = [...inner.matchAll(/\{(\w+)\}/g)].map(x => x[1]);
      return keys.every(has) ? inner : '';
    });
    let html = esc(tpl)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\*(.+?)\*/g, '<i>$1</i>')
      .replace(/\{(\w+)\}/g, (m, k) => (vals[k] ? vals[k].html : ''));
    let text = tpl.replace(/\*/g, '').replace(/\{(\w+)\}/g, (m, k) => (vals[k] ? vals[k].text : ''));

    const tidy = str => str
      .replace(/\(\s*\)/g, '')
      .replace(/[ \t ]+/g, ' ')
      .replace(/ +([,.;:)])/g, '$1')
      .replace(/([,;:])(?:\s*[,;:])+/g, '$1')
      .replace(/,\s*\./g, '.')
      .replace(/\.{2,}/g, '.')
      .replace(/^[\s,.;:]+/, '')
      .replace(/[\s,;:]+$/, '')
      .trim();

    html = html.replace(/<(i|b)>\s*<\/\1>/g, '');
    html = tidy(html).replace(/\.(<\/[ib]>)\./g, '.$1');
    text = tidy(text);
    if (s && s.fontFamily) html = `<span style="font-family:${esc(s.fontFamily)}">${html}</span>`;
    return { text, html };
  }

  function fromMeta(m) {
    m = m || {};
    let journal = m.journal || '';
    let journalAbbr = m.journalAbbr || '';
    if (!journal && m.arxiv) journal = journalAbbr = `arXiv:${m.arxiv}`;
    return {
      authors: (m.authors || []).map(parseName).filter(Boolean),
      journal, journalAbbr,
      year: yearOf(m.date),
      volume: m.volume || '',
      issue: m.issue || '',
      firstPage: m.firstPage || '',
      lastPage: m.lastPage || '',
      doi: normalizeDoi(m.doi) || normalizeDoi(m.url),
      title: m.title || '',
      url: m.url || ''
    };
  }

  function parseCrossref(m) {
    const dp = x => (x && x['date-parts'] && x['date-parts'][0] && x['date-parts'][0][0]) || '';
    const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const [fp, lp] = String(m.page || '').split(/[-–]/);
    return {
      authors: (m.author || []).map(a =>
        a.family ? { family: a.family, given: a.given || '' } : (a.name ? { family: a.name, given: '' } : null)
      ).filter(Boolean),
      journal: strip(m['container-title'] && m['container-title'][0]) ||
               strip(m.institution && m.institution[0] && m.institution[0].name),
      journalAbbr: strip(m['short-container-title'] && m['short-container-title'][0]),
      year: String(dp(m['published-print']) || dp(m.issued) || dp(m['published-online']) || ''),
      volume: m.volume || '',
      issue: m.issue || '',
      firstPage: (fp || '').trim() || m['article-number'] || '',
      lastPage: (lp || '').trim(),
      doi: m.DOI || '',
      title: strip(m.title && m.title[0])
    };
  }

  async function fetchCrossref(doi, timeoutMs) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs || 8000);
    try {
      const r = await fetch('https://api.crossref.org/works/' + encodeURIComponent(doi), { signal: ctl.signal });
      if (!r.ok) return null;
      const j = await r.json();
      return j && j.message ? parseCrossref(j.message) : null;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(t);
    }
  }

  // Page metadata wins for bibliographic fields (publisher-curated); Crossref fills gaps and gives structured names.
  function merge(page, cr) {
    if (!cr) return page;
    const p = page || {};
    return {
      authors: cr.authors && cr.authors.length ? cr.authors : (p.authors || []),
      journal: p.journal || cr.journal,
      journalAbbr: p.journalAbbr || cr.journalAbbr,
      year: p.year || cr.year,
      volume: p.volume || cr.volume,
      issue: p.issue || cr.issue,
      firstPage: p.firstPage || cr.firstPage,
      lastPage: p.firstPage ? p.lastPage : cr.lastPage,
      doi: p.doi || cr.doi,
      title: p.title || cr.title,
      url: p.url || ''
    };
  }

  function hasData(d) {
    return !!(d && (d.journal || (d.authors && d.authors.length)));
  }

  const api = {
    DEFAULTS, PRESETS, NAME_FORMATS, PLACEHOLDERS, SAMPLE,
    normalizeDoi, yearOf, parseName, formatAuthors, buildValues, templateFor, render,
    fromMeta, parseCrossref, fetchCrossref, merge, hasData
  };
  root.SC = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
