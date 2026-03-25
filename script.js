
//  CMPS2212 - GUI Programming - Test #1
const API_KEY  = '10df6566a98d7c86473b2d3523ecd314';         
const BASE_URL = 'https://api.themoviedb.org/3';

const cache   = new Map();   // query string
let debounceTimer = null;    // setTimeout handle
let abortCtrl     = null;    // current AbortController
let activeIndex   = -1;      // keyboard-highlighted index
let currentQuery  = '';      // last executed query

let app, input, resultList, template, detail;

function debounce(query) {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    search(query);
  }, 300);
}

async function search(query) {
  if (!query) {
    clearResults();
    return;
  }

  if (cache.has(query)) {
    currentQuery = query;
    render(cache.get(query), query);
    return;
  }

  if (abortCtrl) {
    abortCtrl.abort();
  }
  abortCtrl = new AbortController();

  setLoading(true);

  try {
    const url = `${BASE_URL}/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(query)}`;
    const res = await fetch(url, { signal: abortCtrl.signal });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data    = await res.json();
    const results = data.results ?? [];

    cache.set(query, results);
    currentQuery = query;
    render(results, query);

  } catch (err) {
    if (err.name !== 'AbortError') {
      showError('Search failed. Please try again.');
      console.error('Search error:', err);
    }
  } finally {
    if (!abortCtrl?.signal.aborted) {
      setLoading(false);
    }
  }
}

function render(results, query) {
  resultList.innerHTML = '';
  activeIndex = -1;

  if (results.length === 0) {
    const empty = document.createElement('li');
    empty.style.padding = '1rem';
    empty.style.opacity = '0.5';
    empty.textContent   = 'No results found.';
    resultList.appendChild(empty);
    return;
  }

  const frag = new DocumentFragment(); 

  results.forEach((movie, idx) => {
    const clone   = template.content.cloneNode(true);  
    const item    = clone.querySelector('.movie-item');
    const titleEl = clone.querySelector('.title');

    titleEl.appendChild(buildHighlightedTitle(movie.title ?? 'Untitled', query));

    item.dataset.id    = movie.id;
    item.dataset.index = idx;

    item.addEventListener('click', () => {
      setActive(idx);
      loadDetail(movie.id);
    });

    frag.appendChild(clone); 
  });

  resultList.appendChild(frag);
}

async function loadDetail(movieId) {
  detail.innerHTML = '<p style="opacity:0.5;text-transform:uppercase;letter-spacing:2px;">Loading...</p>';

  const endpoints = [
    `${BASE_URL}/movie/${movieId}?api_key=${API_KEY}`,
    `${BASE_URL}/movie/${movieId}/credits?api_key=${API_KEY}`,
    `${BASE_URL}/movie/${movieId}/videos?api_key=${API_KEY}`,
  ];

  const [detailRes, creditsRes, videosRes] = await Promise.allSettled(
    endpoints.map(url => fetch(url).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }))
  );

  const movieDetail = detailRes.status  === 'fulfilled' ? detailRes.value  : null;
  const credits     = creditsRes.status === 'fulfilled' ? creditsRes.value : null;
  const videos      = videosRes.status  === 'fulfilled' ? videosRes.value  : null;

  renderDetail(movieDetail, credits, videos);
}

function renderDetail(movie, credits, videos) {
  const panel = document.createElement('div');
  panel.style.cssText = 'padding:2rem; max-width:700px; width:100%; overflow-y:auto; max-height:100%;';

  if (movie) {
    const genres = (movie.genres ?? []).map(g => g.name).join(', ') || 'N/A';

    const title = document.createElement('h2');
    title.style.cssText = 'text-transform:uppercase; letter-spacing:3px; color:#ffc300; margin-bottom:0.5rem;';
    title.textContent   = movie.title ?? 'Unknown Title';

    const meta = document.createElement('p');
    meta.style.cssText  = 'font-size:0.85rem; opacity:0.6; margin-bottom:1rem;';
    meta.textContent    = `${movie.release_date?.slice(0,4) ?? '—'}  ·  ${movie.runtime ?? '—'} min  ·  ★ ${movie.vote_average?.toFixed(1) ?? '—'}`;

    const genreLabel = document.createElement('p');
    genreLabel.style.cssText = 'font-size:0.8rem; text-transform:uppercase; letter-spacing:2px; color:#ffc300; margin-bottom:0.25rem;';
    genreLabel.textContent   = 'Genres';

    const genreVal = document.createElement('p');
    genreVal.style.cssText = 'margin-bottom:1rem; font-size:0.9rem;';
    genreVal.textContent   = genres;

    const overviewLabel = document.createElement('p');
    overviewLabel.style.cssText = 'font-size:0.8rem; text-transform:uppercase; letter-spacing:2px; color:#ffc300; margin-bottom:0.25rem;';
    overviewLabel.textContent   = 'Overview';

    const overview = document.createElement('p');
    overview.style.cssText = 'line-height:1.7; font-size:0.9rem; opacity:0.85; margin-bottom:1.5rem;';
    overview.textContent   = movie.overview || 'No overview available.';

    panel.append(title, meta, genreLabel, genreVal, overviewLabel, overview);
  } else {
    const err = document.createElement('p');
    err.style.cssText = 'color:#ffc300; margin-bottom:1rem;';
    err.textContent   = 'Movie details unavailable.';
    panel.appendChild(err);
  }

  const creditsSection = document.createElement('div');
  creditsSection.style.marginBottom = '1.5rem';

  const creditsLabel = document.createElement('p');
  creditsLabel.style.cssText = 'font-size:0.8rem; text-transform:uppercase; letter-spacing:2px; color:#ffc300; margin-bottom:0.5rem;';
  creditsLabel.textContent   = 'Cast';

  if (credits) {
    const topCast = (credits.cast ?? []).slice(0, 6);
    const castStr = topCast.map(c => c.name).join('  ·  ') || 'N/A';

    const castEl = document.createElement('p');
    castEl.style.cssText = 'font-size:0.85rem; opacity:0.85; line-height:1.8;';
    castEl.textContent   = castStr;

    const directorEntry = (credits.crew ?? []).find(c => c.job === 'Director');

    const dirLabel = document.createElement('p');
    dirLabel.style.cssText = 'font-size:0.8rem; text-transform:uppercase; letter-spacing:2px; color:#ffc300; margin:0.75rem 0 0.25rem;';
    dirLabel.textContent   = 'Director';

    const dirVal = document.createElement('p');
    dirVal.style.cssText = 'font-size:0.85rem; opacity:0.85;';
    dirVal.textContent   = directorEntry?.name ?? 'N/A';

    creditsSection.append(creditsLabel, castEl, dirLabel, dirVal);
  } else {
    const err = document.createElement('p');
    err.style.cssText = 'opacity:0.5; font-size:0.85rem;';
    err.textContent   = 'Credits unavailable.';
    creditsSection.append(creditsLabel, err);
  }

  panel.appendChild(creditsSection);

  const videosSection = document.createElement('div');

  const videosLabel = document.createElement('p');
  videosLabel.style.cssText = 'font-size:0.8rem; text-transform:uppercase; letter-spacing:2px; color:#ffc300; margin-bottom:0.5rem;';
  videosLabel.textContent   = 'Trailer';

  if (videos) {
    const trailer = (videos.results ?? []).find(v => v.type === 'Trailer' && v.site === 'YouTube');
    if (trailer) {
      const link = document.createElement('a');
      link.href          = `https://www.youtube.com/watch?v=${trailer.key}`;
      link.target        = '_blank';
      link.rel           = 'noopener noreferrer';
      link.style.cssText = 'color:#ffc300; font-size:0.9rem;';
      link.textContent   = `Watch: ${trailer.name}`;
      videosSection.append(videosLabel, link);
    } else {
      const none = document.createElement('p');
      none.style.cssText = 'opacity:0.5; font-size:0.85rem;';
      none.textContent   = 'No trailer available.';
      videosSection.append(videosLabel, none);
    }
  } else {
    const err = document.createElement('p');
    err.style.cssText = 'opacity:0.5; font-size:0.85rem;';
    err.textContent   = 'Videos unavailable.';
    videosSection.append(videosLabel, err);
  }

  panel.appendChild(videosSection);
  detail.replaceChildren(panel);
}
 
function handleKey(e) {
  const items = resultList.querySelectorAll('.movie-item');
  if (!items.length) return;

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    setActive(Math.min(activeIndex + 1, items.length - 1));
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    setActive(Math.max(activeIndex - 1, 0));
  } else if (e.key === 'Enter' && activeIndex >= 0) {
    const activeItem = items[activeIndex];
    if (activeItem) loadDetail(activeItem.dataset.id);
  }
}

function setActive(idx) {
  const items = resultList.querySelectorAll('.movie-item');
  items.forEach(el => el.classList.remove('active'));
  activeIndex = idx;
  if (items[idx]) {
    items[idx].classList.add('active');
    items[idx].scrollIntoView({ block: 'nearest' });
  }
}

function buildHighlightedTitle(title, query) {
  const container = document.createElement('span');
  const idx = title.toLowerCase().indexOf(query.toLowerCase());

  if (idx === -1) {
    container.textContent = title;
    return container;
  }

  const before = document.createTextNode(title.slice(0, idx));
  const match  = document.createElement('span');
  const after  = document.createTextNode(title.slice(idx + query.length));

  match.className   = 'highlight';
  match.textContent = title.slice(idx, idx + query.length); // textContent only — never innerHTML

  container.appendChild(before);
  container.appendChild(match);
  container.appendChild(after);
  return container;
}

function setLoading(bool) {
  app.dataset.loading = bool;
}

function clearResults() {
  resultList.innerHTML = '';
  activeIndex = -1;
  detail.innerHTML = '<div class="empty-state"><p>Select a movie</p></div>';
  setLoading(false);
}

function showError(msg) {
  resultList.innerHTML = '';
  const li = document.createElement('li');
  li.style.cssText = 'padding:1rem; color:#ff6b6b; font-size:0.85rem;';
  li.textContent   = msg;
  resultList.appendChild(li);
  setLoading(false);
}

document.addEventListener('DOMContentLoaded', () => {
  app        = document.getElementById('app');
  input      = document.getElementById('search');
  resultList = document.getElementById('results');
  template   = document.getElementById('movieTemplate');
  detail     = document.querySelector('.detail');

  input.addEventListener('input',   (e) => debounce(e.target.value.trim()));
  input.addEventListener('keydown', (e) => handleKey(e));
});
