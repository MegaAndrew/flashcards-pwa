/**
 * oxford-scrape.js
 *
 * Usage:
 *   npm install axios cheerio
 *   node oxford-scrape.js <word>
 *
 * Output: JSON to stdout.
 *
 * Key behavior:
 * - First request: BASE + word (no suffix).
 * - If 404: extract suggestions from <ul.class="result-list"> and return suggestions.
 * - If redirected to word_1: fetch suffix pages in parallel (_1, _2, ...) and stop at first 404 / non-200.
 * - If not redirected: parse only the first page.
 * - Extract 'pos' from span.pos for each page.
 * - No retries; errors logged.
 */

import get from 'axios';
import { load } from 'cheerio';

// const BASE_URL = 'https://www.oxfordlearnersdictionaries.com/definition/english/';
const BASE_URL = 'http://92.118.170.230:9164/oxford/definition/english/';

async function fetchUrl(url) {
  try {
    return await get(url, {
      headers: {
        Accept: 'text/html',
        'Access-Control-Allow-Origin': '*', // ✅ Allow CORS
        'Access-Control-Allow-Methods': '*',
        'Access-Control-Allow-Headers': '*',
      },
      maxRedirects: 5,
      validateStatus: () => true // we'll handle statuses
    });
  } catch (err) {
    console.error(`Network error fetching ${url}:`, err.message);
    return null;
  }
}

function getFinalUrlFromResponse(res, fallbackUrl) {
  if (!res) return fallbackUrl;
  return res.request?.res?.responseUrl || res.config?.url || fallbackUrl;
}

function parseSimilarWords(html) {
  const $ = load(html || '');
  const suggestions = [];
  $('ul.result-list li a').each((i, a) => {
    const txt = $(a).text().trim();
    if (txt) suggestions.push(txt);
  });
  return suggestions;
}

function parseEntry(html) {
  const result = [];

  const $ = load(html || '');
  const pos = $('span.pos').first().text().trim() || null;
  const pronunciationBr =
    $('div.phons_br span.phon').first().text().trim() ||
    $('span.phon').first().text().trim() ||
    null;

  $('ol.senses_multiple, ol.sense_single').each((_, ol) => {
    $(ol).find('li.sense').each((_, li) => {
      const def = $(li).find('.def').first().text().trim();
      if (!def) return;
      const grammar = $(li).find('.grammar').first().text().trim() || null;

      const examples = [];
      $(li).find('.examples li').each((i, ex) => {
        if (examples.length >= 3) return;
        const txt = $(ex).text().trim();
        if (txt) examples.push(txt);
      });

      result.push(`(${pos})\xA0${def}:<br/>${examples.join('<br/>')}`);
      // result.push({ 'pos': pos, 'pronunciation': pronunciationBr, 'grammar': grammar, 'definition': def, 'examples': examples });
    });
  });

  // const idioms = [];
  // $('div.idioms .idm-g').each((_, g) => {
  //   const phrase = $(g).find('.idm').first().text().trim();
  //   if (!phrase) return;
  //   $(g).find('li.sense').each((_, li) => {
  //     const def = $(li).find('.def').first().text().trim();
  //     if (!def) return;
  //     const examples = [];
  //     $(li).find('.examples li').each((i, ex) => {
  //       if (examples.length >= 3) return;
  //       const txt = $(ex).text().trim();
  //       if (txt) examples.push(txt);
  //     });
  //     idioms.push({ idiom: phrase, definition: def, examples });
  //   });
  //   // fallback: some idiom blocks may have a .def directly
  //   if ($(g).find('li.sense').length === 0) {
  //     const defFallback = $(g).find('.def').first().text().trim();
  //     const exFallback = [];
  //     $(g).find('.examples li').each((i, ex) => {
  //       if (exFallback.length >= 3) return;
  //       const txt = $(ex).text().trim();
  //       if (txt) exFallback.push(txt);
  //     });
  //     if (defFallback) idioms.push({ idiom: phrase, definition: defFallback, examples: exFallback });
  //   }
  // });

  return result;
}

function lastPathSegmentIsSuffix(url, suffixNumber = 1) {
  try {
    const u = new URL(url);
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length === 0) return false;
    const last = parts[parts.length - 1];
    return new RegExp(`_?${suffixNumber}$`).test(last);
  } catch (e) {
    return false;
  }
}

async function chainFetchWords(word, index, setSuggestions) {
  fetchUrl(`${BASE_URL}${encodeURIComponent(word)}_${index}`).then(response => {
    if (response.status === 200) {
      chainFetchWords(word, index + 1, setSuggestions);
      setSuggestions(parseEntry(response.data));
    } else {
      console.error(`Error fetching ${word}_${index}: ${response.statusText}`);
    }
  });
}

export async function scrapeWord(word, setSuggestions, setSimilarWords) {
  console.log('IN SCRAPEWORD');
  const startUrl = `${BASE_URL}${encodeURIComponent(word)}`;

  // First request: word (no suffix)
  const firstRes = await fetchUrl(startUrl);
  if (!firstRes) {
    console.error(`Network error at ${startUrl}`);
    return;
  }

  // If first request returned 404 -> extract suggestions and stop
  if (firstRes.status === 404) {
    console.log('Word is not found, fetching similar words');
    const similar = parseSimilarWords(firstRes.data);
    setSimilarWords(similar);
    return;
  }

  if (firstRes.status !== 200) {
    console.error(`HTTP ${firstRes.status} at ${startUrl}`);
    return;
  }

  // Determine final URL to detect redirect to word_1
  const finalFirstUrl = getFinalUrlFromResponse(firstRes, startUrl);

  // If redirected to word_1, then we should fetch multiple suffix pages.
  // Condition: finalFirstUrl path ends with _1 (exact match)
  // const redirectedToSuffix1 = /_(1)$/.test((new URL(finalFirstUrl)).pathname.split('/').filter(Boolean).pop());
  const redirectedToSuffix1 = new URL(finalFirstUrl).pathname.endsWith('_1');

  if (!redirectedToSuffix1) {
    // No redirect to _1: parse only this page (single POS variant)
    const parsed = parseEntry(firstRes.data);
    setSuggestions(parsed);
    // return {
    //   word,
    //   found: true,
    //   entries: [
    //     {
    //       pos: parsed.pos,
    //       data: parsed
    //     }
    //   ]
    // };
    return;
  }

  chainFetchWords(word, 2, setSuggestions);
  return;
}

/* CLI */
// if (require.main === module) {
//   const word = process.argv[2];
//   if (!word) {
//     console.error('Usage: node oxford-scrape.js <word>');
//     process.exit(1);
//   }

//   scrapeWord(word)
//     .then(result => {
//       console.log(JSON.stringify(result, null, 2));
//     })
//     .catch(err => {
//       console.error('Unexpected error:', err && err.message ? err.message : err);
//       process.exit(2);
//     });
// }

// export default { scrapeWord };