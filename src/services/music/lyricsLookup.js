import axios from 'axios';
import { logger } from '../../utils/logger.js';

const GENIUS_SEARCH_URL = 'https://genius.com/api/search/multi';
const REQUEST_TIMEOUT_MS = 6_000;
const MIN_LYRICS_LENGTH = 35;
const MIN_LYRICS_WORDS = 7;
const MAX_LYRICS_LENGTH = 2_000;

const URL_PATTERN = /^https?:\/\//i;
const COVER_MARKER_PATTERN = /\b(remix|cover|karaoke|live|acoustic|instrumental|sing[\s-]?off|tribute|parody|mashup|rework|edit|version)\b/i;

function cleanText(value) {
  return String(value ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * A query is treated as lyrics only when it is long free text and not a URL.
 * Short "artist song" searches keep their current behaviour.
 */
export function looksLikeLyrics(query) {
  const text = String(query ?? '').trim();
  if (URL_PATTERN.test(text) || text.length < MIN_LYRICS_LENGTH || text.length > MAX_LYRICS_LENGTH) {
    return false;
  }
  return text.split(/\s+/).filter(Boolean).length >= MIN_LYRICS_WORDS;
}

function scoreCandidate(hit, order) {
  const result = hit?.result;
  const title = cleanText(result?.title);
  const artist = cleanText(result?.artist_names || result?.primary_artist?.name);
  if (!title || !artist) {
    return null;
  }

  let score = Number(hit.matched_words) || 0;
  score -= order * 0.25;
  if (COVER_MARKER_PATTERN.test(title)) {
    score -= 8;
  }
  if (COVER_MARKER_PATTERN.test(artist)) {
    score -= 4;
  }

  return { title, artist, score };
}

/**
 * Identify a song from pasted lyric text using Genius's public search endpoint.
 * Only hits that Genius matched on lyrics are considered. Returns null on any
 * failure so /mplay can fall back to the original query.
 */
export async function identifySongFromLyrics(query) {
  if (String(process.env.LYRICS_LOOKUP_ENABLED ?? 'true').toLowerCase() === 'false') {
    return null;
  }

  const text = String(query ?? '').trim().slice(0, MAX_LYRICS_LENGTH);

  try {
    const { data } = await axios.get(GENIUS_SEARCH_URL, {
      params: { q: text },
      timeout: REQUEST_TIMEOUT_MS,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; TitanBotLyricsLookup/1.0)',
      },
    });

    const candidates = [];
    for (const section of data?.response?.sections || []) {
      for (const hit of section?.hits || []) {
        if (hit?.type !== 'song' || hit?.index !== 'lyric') {
          continue;
        }
        const candidate = scoreCandidate(hit, candidates.length);
        if (candidate) {
          candidates.push(candidate);
        }
      }
    }

    if (!candidates.length) {
      return null;
    }

    candidates.sort((a, b) => b.score - a.score);
    return { title: candidates[0].title, artist: candidates[0].artist };
  } catch (error) {
    logger.debug?.(`Lyrics lookup failed: ${error?.message || error}`);
    return null;
  }
}
