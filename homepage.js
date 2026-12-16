const root = document.documentElement;
const theme = document.querySelector('#theme');
const menu = document.querySelector('#menu');
const nav = document.querySelector('#main-nav');
const sections = Array.from(nav.querySelectorAll('a'), link => ({
  link,
  section: document.querySelector(link.hash)
}));

// Keep the current section visible in the navigation, even during manual scrolling.
function markLocation() {
  const end = window.scrollY + window.innerHeight >= root.scrollHeight - 2;
  const marker = Math.max(100, window.innerHeight * .25);
  let current = sections[0];
  for (const item of sections) {
    if (end || item.section.getBoundingClientRect().top <= marker) current = item;
  }
  if (current.link.hasAttribute('aria-current')) return;
  nav.querySelector('[aria-current]').removeAttribute('aria-current');
  current.link.setAttribute('aria-current', 'location');
}
window.addEventListener('scroll', markLocation, { passive: true });
window.addEventListener('resize', markLocation);
window.addEventListener('load', markLocation);

theme.hidden = false;
theme.setAttribute('aria-pressed', root.dataset.theme === 'dark');
theme.addEventListener('click', () => {
  const dark = root.dataset.theme !== 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  theme.setAttribute('aria-pressed', dark);
  try { localStorage.setItem('ingridyu-theme', root.dataset.theme); } catch { /* Private browsing. */ }
});

menu.hidden = false;
const menuOpen = () => menu.getAttribute('aria-expanded') === 'true';
const closeMenu = () => menu.setAttribute('aria-expanded', 'false');
menu.addEventListener('click', event => {
  menu.setAttribute('aria-expanded', !menuOpen());
  if (menuOpen() && event.detail === 0) sections[0].link.focus();
});
document.addEventListener('click', event => {
  if (menuOpen() && !menu.contains(event.target)) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuOpen()) {
    closeMenu();
    menu.focus();
  }
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.site-header')) closeMenu();
});

// Leave the address selectable if the browser denies clipboard access.
const copy = document.querySelector('#copy');
const statusText = document.querySelector('#copy-status');
const address = document.querySelector('.email a').href.slice('mailto:'.length);
let resetCopy;
copy.hidden = false;
copy.addEventListener('click', async () => {
  clearTimeout(resetCopy);
  const icon = copy.querySelector('use');
  try {
    await navigator.clipboard.writeText(address);
    statusText.textContent = 'Email copied';
    icon.setAttribute('href', '#i-check');
  } catch {
    statusText.textContent = address;
  }
  resetCopy = setTimeout(() => {
    statusText.textContent = '';
    icon.setAttribute('href', '#i-copy');
  }, statusText.textContent === address ? 8000 : 2200);
});

const newsToggle = document.querySelector('#news-toggle');
const newsItems = Array.from(document.querySelectorAll('#updates li'));
const previousNews = newsItems.slice(3);
function showNews(expanded) {
  previousNews.forEach(item => { item.hidden = !expanded; });
  newsToggle.setAttribute('aria-expanded', expanded);
  newsToggle.querySelector('span').textContent = expanded ? 'Show less' : `View all ${newsItems.length}`;
}
if (previousNews.length) {
  newsToggle.hidden = false;
  showNews(false);
  newsToggle.addEventListener('click', () => {
    const expanding = previousNews[0].hidden;
    showNews(expanding);
    if (expanding && previousNews[0].getBoundingClientRect().bottom > window.innerHeight) {
      document.querySelector('#news').scrollIntoView({ block: 'start' });
    }
  });
}

// Category links remain bookmarkable. Without scripting they jump to the relevant group.
const publications = document.querySelector('#publications');
const filters = publications.querySelectorAll('.filters a, .subtopics a');
const subtopics = publications.querySelector('.subtopics');
const groups = publications.querySelectorAll('.paper-group');
const modules = publications.querySelectorAll('.paper-module');

// Use the same topics in the compact picker and the desktop links.
const topicPicker = document.createElement('select');
topicPicker.setAttribute('aria-label', 'Embodied AI topic');
for (const link of subtopics.querySelectorAll('a')) {
  topicPicker.add(new Option(link.textContent, link.hash));
}
subtopics.append(topicPicker);

function showTopic(hash) {
  // Opening a different section must not change the height of the papers above it.
  const target = document.getElementById(hash.slice(1) || publications.id);
  if (target !== publications && !target?.matches('.paper-group, .paper-module')) return;
  const group = target.closest('.paper-group');
  const topic = target.closest('.paper-module');
  subtopics.hidden = group !== subtopics.parentElement;
  topicPicker.value = topic ? hash : topicPicker.options[0].value;
  for (const link of filters) {
    const active = subtopics.contains(link) ? target : group || publications;
    if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  for (const item of groups) item.hidden = group !== null && item !== group;
  for (const item of modules) item.hidden = topic !== null && item !== topic;
  markLocation();
}
function selectTopic(hash) {
  if (hash !== location.hash) history.pushState(null, '', hash);
  showTopic(hash);
  const top = publications.getBoundingClientRect().top;
  if (top < 0 || top > window.innerHeight / 2) publications.scrollIntoView();
}
topicPicker.addEventListener('change', () => selectTopic(topicPicker.value));
for (const link of filters) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selectTopic(link.hash);
  });
}
window.addEventListener('hashchange', () => showTopic(location.hash));
showTopic(location.hash);

// Play silent demos only in view. Respect motion preferences and explicit pauses.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const visible = new Set();
const paused = new Set();
function syncVideo(video) {
  if (visible.has(video) && !paused.has(video) && !reducedMotion.matches && !document.hidden) {
    video.play().catch(() => {}); // A browser may require a click first.
  } else {
    video.pause();
  }
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= .25) visible.add(entry.target);
      else visible.delete(entry.target);
      syncVideo(entry.target);
    }
  }, { threshold: .25 });
  for (const video of document.querySelectorAll('.preview video')) {
    const button = document.createElement('button');
    button.type = 'button';
    video.controls = false;
    video.after(button);
    const updateButton = () => {
      const action = video.paused ? 'Play' : 'Pause';
      button.setAttribute('aria-label', action + ' ' + video.getAttribute('aria-label'));
      button.classList.toggle('playing', !video.paused);
    };
    button.addEventListener('click', () => {
      if (video.paused) {
        paused.delete(video);
        video.play().catch(() => { video.controls = true; button.remove(); });
      } else {
        paused.add(video);
        video.pause();
      }
    });
    video.addEventListener('play', updateButton);
    video.addEventListener('pause', updateButton);
    updateButton();
    observer.observe(video);
  }
  document.addEventListener('visibilitychange', () => visible.forEach(syncVideo));
  reducedMotion.addEventListener('change', () => visible.forEach(syncVideo));
}
