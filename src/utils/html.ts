/** Tiny, dependency-free readers for static HTML checks (no browser needed). */
const attr = (tag: string, name: string) => new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tag)?.slice(2).find((x) => x !== undefined);

export function tags(html: string, tag: string): string[] {
  return html.match(new RegExp(`<${tag}\\b[^>]*>`, 'gi')) ?? [];
}

/** Content of <meta name=…> or <meta property=…>. */
export function meta(html: string, key: string): string | undefined {
  for (const t of tags(html, 'meta')) if (attr(t, 'name') === key || attr(t, 'property') === key) return attr(t, 'content');
  return undefined;
}

/** href of the first <link rel=…> whose rel contains the given token. */
export function link(html: string, rel: string): string | undefined {
  for (const t of tags(html, 'link')) if ((attr(t, 'rel') ?? '').split(/\s+/).includes(rel)) return attr(t, 'href');
  return undefined;
}

export function title(html: string): string | undefined {
  return /<title>([^<]*)<\/title>/i.exec(html)?.[1];
}

export function htmlLang(html: string): string | undefined {
  return /<html[^>]*\slang="([^"]+)"/i.exec(html)?.[1];
}

/** Every absolute http(s) URL referenced from src/href attributes. */
export function absoluteRefs(html: string): string[] {
  return [...html.matchAll(/\s(?:src|href)\s*=\s*"(https?:\/\/[^"]+)"/gi)].map((m) => m[1]);
}

/** A JS string assignment like `const CACHE = 'god-v2';` from a service worker. */
export function swConst(js: string, name: string): string | undefined {
  return new RegExp(`const\\s+${name}\\s*=\\s*['"]([^'"]+)['"]`).exec(js)?.[1];
}

/** The FILES array a service worker precaches. */
export function swFiles(js: string): string[] {
  const m = /const\s+FILES\s*=\s*(\[[^\]]*\])/.exec(js);
  return m ? (JSON.parse(m[1].replace(/'/g, '"')) as string[]) : [];
}

export { attr as attrOf };
