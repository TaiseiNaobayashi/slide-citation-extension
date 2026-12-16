// Runs inside the article page (injected via chrome.scripting). Must be self-contained.
function extractFromPage() {
  const sel = n => `meta[name="${n}" i], meta[property="${n}" i]`;
  const val = el => (el.getAttribute('content') || '').trim();
  const one = (...names) => {
    for (const n of names) for (const el of document.querySelectorAll(sel(n))) { const c = val(el); if (c) return c; }
    return '';
  };
  const all = (...names) => {
    for (const n of names) {
      const v = [...document.querySelectorAll(sel(n))].map(val).filter(Boolean);
      if (v.length) return v;
    }
    return [];
  };

  let authors = all('citation_author', 'dc.creator', 'dcterms.creator', 'prism.author', 'bepress_citation_author');
  if (!authors.length) {
    const s = one('citation_authors');
    if (s) authors = s.split(';').map(x => x.trim()).filter(Boolean);
  }

  const DOI_RE = /10\.\d{4,9}\/[^\s"'<>]+/;
  let doi = '';
  for (const c of [one('citation_doi'), one('prism.doi'), one('bepress_citation_doi'), one('doi'),
                   ...all('dc.identifier'), ...all('dcterms.identifier')]) {
    if (DOI_RE.test(c)) { doi = c; break; }
  }
  if (!doi) {
    // Fallback: first doi.org link that is not inside a reference list.
    for (const a of document.querySelectorAll('a[href*="doi.org/10."]')) {
      if (a.closest('[id*="reference" i], [class*="reference" i], [id*="bib" i], [class*="bib" i], li')) continue;
      doi = a.href;
      break;
    }
  }

  return {
    authors,
    doi,
    journal: one('citation_journal_title', 'prism.publicationname', 'citation_conference_title', 'bepress_citation_journal_title'),
    journalAbbr: one('citation_journal_abbrev', 'citation_journal_abbreviation'),
    date: one('citation_publication_date', 'citation_date', 'citation_cover_date', 'prism.coverdate',
              'prism.publicationdate', 'citation_online_date', 'dc.date', 'dcterms.issued', 'article:published_time'),
    volume: one('citation_volume', 'prism.volume'),
    issue: one('citation_issue', 'prism.number', 'prism.issueidentifier'),
    firstPage: one('citation_firstpage', 'prism.startingpage'),
    lastPage: one('citation_lastpage', 'prism.endingpage'),
    arxiv: one('citation_arxiv_id'),
    title: one('citation_title', 'dc.title', 'prism.title') || '',
    url: location.href
  };
}
