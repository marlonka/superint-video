// Geography: a plain projection, smoothing for coasts plotted by hand, distances. Pure: no DOM.

const RAD = Math.PI / 180;

/** Great-circle distance in kilometres between two [lon, lat] points. */
export function km(a, b) {
  const dLat = (b[1] - a[1]) * RAD, dLon = (b[0] - a[0]) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLon / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** A distance for a tag, computed and never typed: rounded to what the eye can check, with the language's thousands mark. */
export function kmLabel(a, b, language = 'de') {
  const d = km(a, b), step = d >= 2000 ? 100 : d >= 200 ? 10 : 1;
  return `${(Math.round(d / step) * step).toLocaleString(language)} km`;
}

/**
 * The map's projection: equirectangular, longitude scaled by the cosine of the middle latitude.
 * `bounds` = {west, east, south, north} in degrees (east may be above 180 for a map across the
 * date line), `width` the map's width in map pixels (7200 by default: zoom 1 shows 1920 of them).
 */
export function projection(bounds, width = 7200) {
  const { west, east, south, north } = bounds;
  const c = Math.cos(((south + north) / 2) * RAD);
  const k = width / ((east - west) * c);
  const mid = (west + east) / 2;
  /** Longitude brought next to the map's middle, so 170 and -170 lie 20 degrees apart. */
  const near = lon => { while (lon - mid > 180) lon -= 360; while (lon - mid < -180) lon += 360; return lon; };
  const project = ([lon, lat]) => [(near(lon) - west) * c * k, (north - lat) * k];
  return { project, k, c, width, height: (north - south) * k, bounds };
}

/** Chaikin corner cutting. Three passes turn hand-plotted vertices into a drawn line. */
export function chaikin(points, passes = 3, closed = true) {
  let p = points;
  for (let n = 0; n < passes; n++) {
    const q = [];
    const m = p.length;
    for (let i = 0; i < (closed ? m : m - 1); i++) {
      const a = p[i], b = p[(i + 1) % m];
      q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]);
    }
    if (!closed) { q.unshift(p[0]); q.push(p[m - 1]); }
    p = q;
  }
  return p;
}
