// Small text helpers shared by the parser and the retrieval code.
// Everything here is pure: a string goes in, plain data comes out.
// Page and issue text is untrusted, so it is only ever split and compared,
// never evaluated and never turned into a regular expression.

// Words that carry no meaning for matching ("the", "we", "add", ...).
const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'of', 'to', 'in', 'on', 'for',
  'from', 'by', 'with', 'without', 'at', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'it', 'its', 'this', 'that', 'these', 'those', 'we', 'our', 'us', 'you', 'your', 'they', 'their',
  'them', 'i', 'he', 'she', 'not', 'no', 'so', 'do', 'does', 'did', 'done', 'have', 'has', 'had',
  'will', 'would', 'should', 'could', 'can', 'may', 'might', 'must', 'shall', 'all', 'any', 'some',
  'each', 'every', 'into', 'onto', 'over', 'under', 'about', 'after', 'before', 'than', 'also',
  'just', 'only', 'more', 'most', 'less', 'very', 'per', 'via', 'use', 'uses', 'using', 'used',
  'new', 'add', 'adds', 'added', 'make', 'makes', 'need', 'needs', 'want', 'get', 'one', 'two',
  'there', 'here', 'when', 'where', 'which', 'who', 'what', 'why', 'how', 'because', 'while',
  'other', 'others', 'such', 'same', 'own', 'up', 'out', 'now', 'let', 'lets', 'etc', 'eg', 'ie',
  'adr', 'decision', 'decisions', 'decide', 'decided', 'team', 'teams', 'issue', 'ticket', 'story',
  'task', 'work', 'please', 'instead', 'stay', 'stays', 'keep', 'keeps', 'go', 'goes', 'run', 'runs',
]);

// Turns HTML entities (&amp;, &#39;, &#x2014;, ...) into characters.
// Control characters are dropped so decoded text can never fake our internal markers.
const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-',
  hellip: '...', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', bull: '-', middot: '-',
};

export function decodeEntities(text) {
  return String(text ?? '').replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, name) => {
    let code;
    if (name[0] === '#') {
      code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      if (!Number.isFinite(code) || code > 0x10ffff) return ' ';
      if (code < 32 && code !== 9 && code !== 10 && code !== 13) return ' ';
      return String.fromCodePoint(code);
    }
    const named = NAMED_ENTITIES[name.toLowerCase()];
    return named === undefined ? whole : named;
  });
}

// Collapses runs of spaces and trims.
export function cleanText(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim();
}

// A deliberately simple stemmer so "sessions", "session" and "caching", "cache" match.
// It does not need to be linguistically right, only consistent on both sides.
export function stem(word) {
  let w = word.toLowerCase();
  if (w.length > 4 && w.endsWith('ies')) w = w.slice(0, -3) + 'y';
  else if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}

// Splits text into meaningful word stems: lower-case, letters and digits only,
// no stopwords, no bare numbers.
// Returns [{ stem, word }] so the UI can show the user's own word, not the stem.
export function tokenizeWithWords(text) {
  const words = String(text ?? '').toLowerCase().match(/[a-z0-9]+/g) || [];
  const out = [];
  for (const word of words) {
    if (word.length < 2 || /^[0-9]+$/.test(word) || STOPWORDS.has(word)) continue;
    const s = stem(word);
    if (STOPWORDS.has(s)) continue;
    out.push({ stem: s, word });
  }
  return out;
}

export function tokenize(text) {
  return tokenizeWithWords(text).map((t) => t.stem);
}

// Lower-cases, trims and de-duplicates a list of labels or component names.
export function normaliseList(values) {
  const list = Array.isArray(values) ? values : [];
  const seen = new Set();
  for (const v of list) {
    const s = cleanText(v).toLowerCase();
    if (s) seen.add(s);
  }
  return [...seen];
}

// Splits "a, b; c" or "a\nb" into ["a", "b", "c"].
export function splitList(text) {
  return String(text ?? '')
    .split(/[,;\n]/)
    .map(cleanText)
    .filter(Boolean);
}

// First sentence of a paragraph (up to the first ". ", "! " or "? ").
export function firstSentence(text) {
  const t = cleanText(text);
  const m = t.match(/^(.+?[.!?])(\s|$)/);
  return m ? m[1] : t;
}
