export function uid(prefix = ''): string {
  const rnd = crypto.getRandomValues(new Uint8Array(9));
  const s = Array.from(rnd, (b) => b.toString(36)).join('');
  return (prefix ? prefix + '_' : '') + Date.now().toString(36) + s;
}

export function nowISO(): string {
  return new Date().toISOString();
}

export function fmtDate(iso: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : 'en-GB', {
      dateStyle: 'medium', timeStyle: 'short'
    }).format(new Date(iso));
  } catch { return iso; }
}

export function fmtBytes(n: number): string {
  if (!n && n !== 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0, v = n;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v < 10 && i > 0 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}

export function fmtCost(usd: number): string {
  if (!isFinite(usd)) return '—';
  if (usd === 0) return '$0';
  if (usd < 0.01) return `$${usd.toFixed(5)}`;
  return `$${usd.toFixed(3)}`;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function debounce<T extends (...a: unknown[]) => void>(fn: T, ms: number): T {
  let t: ReturnType<typeof setTimeout> | null = null;
  return ((...args: unknown[]) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  }) as T;
}

export function download(filename: string, content: string, mime = 'application/json'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/** Very small, safe subset of markdown -> HTML for rendering model answers. */
export function renderMarkdown(src: string): string {
  const esc = escapeHtml(src);
  const lines = esc.split('\n');
  let html = '', inCode = false, inList = false;
  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (inCode) { html += '</code></pre>'; inCode = false; }
      else { html += '<pre class="code"><code>'; inCode = true; }
      continue;
    }
    if (inCode) { html += line + '\n'; continue; }
    let l = line
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|\s)\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/`([^`\n]+)`/g, '<code class="inline">$1</code>');
    const heading = /^(#{1,4})\s+(.*)$/.exec(l);
    const li = /^\s*[-*•]\s+(.*)$/.exec(l);
    if (heading) {
      if (inList) { html += '</ul>'; inList = false; }
      const h = Math.min(heading[1].length + 2, 6);
      html += `<h${h}>${heading[2]}</h${h}>`;
    } else if (li) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += `<li>${li[1]}</li>`;
    } else {
      if (inList) { html += '</ul>'; inList = false; }
      if (l.trim() === '') html += '<div class="md-gap"></div>';
      else html += `<p>${l}</p>`;
    }
  }
  if (inList) html += '</ul>';
  if (inCode) html += '</code></pre>';
  return html;
}
