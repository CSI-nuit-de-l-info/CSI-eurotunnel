export const cachePrefix = 'horizon2046-eurotunnel-v1-';

export function packageResources(manifest, scope) {
  const root = new URL(scope);
  const prefix = root.pathname + 'assets/';
  const resources = new Map();
  for (const entry of manifest) {
    const url = new URL(entry.url, root);
    if (url.origin !== root.origin || url.search || url.hash) continue;
    const shell = url.pathname === root.pathname + 'index.html';
    const file = url.pathname.slice(prefix.length);
    if (!shell && (!url.pathname.startsWith(prefix)
      || !/^[\w.-]+\.(?:js|css|woff2?|jpg|jpeg|png|webp|avif|svg|ico)$/i.test(file))) continue;
    resources.set(url.href, {
      url: url.href,
      fetchUrl: shell ? root.href : url.href,
      revision: entry.revision ?? '',
      shell,
      optional: /^coastScene-[\w-]+\.js$/.test(file),
    });
  }
  return [...resources.values()].sort((a, b) => Number(a.shell) - Number(b.shell) || a.url.localeCompare(b.url));
}

export function matchesNavigation(request, scope) {
  if (request.method !== 'GET' || request.mode !== 'navigate') return false;
  const url = new URL(request.url);
  const root = new URL(scope);
  return url.origin === root.origin
    && (url.pathname === root.pathname || url.pathname === root.pathname + 'index.html');
}

export function matchesAsset(request, resources) {
  if (request.method !== 'GET' || request.headers.has('Range')) return null;
  return resources.find(file => !file.shell && file.url === request.url) ?? null;
}

export function responseMatchesResource(response, resource) {
  if (response.status !== 200 || response.redirected || response.type === 'opaque') return false;
  if (/\b(?:private|no-store)\b/i.test(response.headers.get('cache-control') ?? '')
    || /(?:^|[,\s])(?:cookie|authorization|\*)(?:$|[,\s])/i.test(response.headers.get('vary') ?? '')) return false;
  const contentType = response.headers.get('content-type') ?? '';
  if (resource.shell) return /^text\/html\b/i.test(contentType);
  if (/\.js$/.test(resource.url)) return /^(?:text|application)\/(?:java|ecma)script\b/i.test(contentType);
  if (/\.css$/.test(resource.url)) return /^text\/css\b/i.test(contentType);
  if (/\.woff2?$/.test(resource.url)) return /^(?:font\/|application\/(?:font-|octet-stream))/i.test(contentType);
  // Some hosts (Django on Windows without a .webp mimetype) label build images
  // as generic binary. Accept that for manifest image files, never HTML.
  return /^image\//i.test(contentType) || /^application\/octet-stream\b/i.test(contentType);
}
