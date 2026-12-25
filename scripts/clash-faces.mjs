const WEIGHTS = ['500', '600', '700'];

/**
 * Where Fontshare's CSS says each weight of Clash Display is. Its answer can
 * list other fonts too: in December 2026 it had Switzer in the same weights.
 */
export function clashFaces(css) {
  const faces = [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)]
    .map(([, body]) => ({
      family: body.match(/font-family:\s*['"]?([^'";]+)/)?.[1].trim(),
      weight: body.match(/font-weight:\s*(\d+)/)?.[1],
      url: body.match(/url\(['"]?([^'")]+\.woff2)['"]?\)/)?.[1],
    }))
    .filter((f) => f.family === 'Clash Display' && f.url);
  return WEIGHTS.map((weight) => {
    const url = faces.find((f) => f.weight === weight)?.url;
    if (!url) throw new Error(`no Clash Display ${weight} in Fontshare's answer`);
    return { weight, url: url.startsWith('//') ? `https:${url}` : url };
  });
}
