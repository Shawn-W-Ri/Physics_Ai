(() => {
  if (location.hostname !== 'shawn-w-ri.github.io') return;
  const site = new URL('https://www.aiphysics.me/');
  for (const [key, value] of new URLSearchParams(location.search)) {
    if (/^(model|task|family|q|sort|p_[a-zA-Z0-9_]+)$/.test(key)) site.searchParams.set(key, value);
  }
  if (/^#[a-zA-Z][a-zA-Z0-9_-]*$/.test(location.hash)) site.hash = location.hash;
  location.replace(site.href);
})();
