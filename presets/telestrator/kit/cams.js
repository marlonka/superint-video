// The broadcast cameras. A camera is an eye, a point it looks at and a vertical field of view,
// filming into a rectangle of the frame; `project` gives pixels for 2D drawing and `viewProj` the
// same projection for WebGL, so pitch, players and ink always agree. The set-ups are the ones a
// match is filmed with: the main camera high on the halfway line, the camera high behind the
// goal, a high tactical camera, a tight camera on one player, and one straight down.
import { v3, M4, clamp, mix } from './m.js';

/** A camera filming into rect [x, y, w, h] of the frame. */
export function camera(rect, { eye, at, fov = .4 }) {
  const [rx, ry, rw, rh] = rect;
  const fwd = v3.norm(v3.sub(at, eye));
  const right = v3.norm(v3.cross([0, 1, 0], fwd)), up = v3.cross(fwd, right);
  const f = rh / 2 / Math.tan(fov / 2), cx = rx + rw / 2, cy = ry + rh / 2;
  const depth = p => v3.dot(v3.sub(p, eye), fwd);
  const project = p => {
    const d = v3.sub(p, eye), z = Math.max(.05, v3.dot(d, fwd));
    return [cx + f * v3.dot(d, right) / z, cy - f * v3.dot(d, up) / z, z];
  };
  // where the horizon sits (for the sky), in half-heights from the centre
  const pitch = Math.asin(clamp(fwd[1], -1, 1));
  const horizon = .5 * Math.tan(-pitch) / Math.tan(fov / 2);
  const V = M4.view(eye, right, up, fwd), P = M4.perspective(fov, rw / rh, .5, 900);
  return {
    rect, eye, at, fov, fwd, right, up, f, project, depth, horizon,
    scale: p => f / Math.max(.05, depth(p)),
    viewProj: M4.mul(P, V),
    /** Screen point → the point on the pitch (y = 0) under it. */
    unproject(sx, sy) {
      const dx = (sx - cx) / f, dy = -(sy - cy) / f;
      const dir = v3.norm(v3.add(fwd, v3.add(v3.mul(right, dx), v3.mul(up, dy))));
      if (dir[1] >= -1e-4) return null;
      const k = -eye[1] / dir[1];
      return [eye[0] + dir[0] * k, 0, eye[2] + dir[2] * k];
    },
  };
}

/** Field of view that shows `span` metres across a rect of aspect a at distance d. */
const fovFor = (span, d, a) => 2 * Math.atan(span / 2 / d / a);

/**
 * A set-up by name, aimed at a target on the pitch [x, z] (usually the smoothed ball):
 *  main   high on the halfway line, 32 m behind the near touchline, 22 m up; pans and zooms
 *  end    high behind the goal Blau attacks (+x), over the front of the stand, looking back
 *  high   a tall tactical camera on the near side, steep, for a wide area
 *  tight  the main camera's position, zoomed in on the target
 *  top    straight down over the target
 * o: {span (metres across), zoom (1 = the set-up's own), lift (m added to the eye), side}.
 */
export function shot(name, rect, target, o = {}) {
  const [tx, tz] = target, a = rect[2] / rect[3], zoom = o.zoom ?? 1;
  if (name === 'end') {
    const eye = [52.5 + 18, 22 + (o.lift || 0), clamp(tz * .35, -8, 8)];
    const at = [Math.min(tx, 44) - 6, 0, tz * .7];
    const d = v3.len(v3.sub(at, eye));
    return camera(rect, { eye, at, fov: fovFor((o.span ?? 40) / zoom, d, Math.min(a, 1.1)) });
  }
  if (name === 'high') {
    const eye = [clamp(tx, -40, 40) - 4, 46 + (o.lift || 0), -58];
    const at = [clamp(tx, -40, 40) + 2, 0, tz * .45 + 3];
    const d = v3.len(v3.sub(at, eye));
    return camera(rect, { eye, at, fov: fovFor((o.span ?? 58) / zoom, d, Math.max(a, .8)) });
  }
  if (name === 'top') {
    const eye = [tx, 150, tz - .01], at = [tx, 0, tz]; // just short of overhead: +x right, +z up, as the main camera sees it
    const span = o.span ?? 60;
    return camera(rect, { eye, at, fov: 2 * Math.atan(Math.max(span / a, o.depth ?? 0) / 2 / 150) / zoom });
  }
  // main and tight share the main camera's place on the gantry
  const eye = [0, 22 + (o.lift || 0), -66];
  const at = [tx, 0, mix(tz, 0, .35) + 1.5];
  const d = v3.len(v3.sub(at, eye));
  const span = name === 'tight' ? (o.span ?? 16) : (o.span ?? 46);
  return camera(rect, { eye, at, fov: fovFor(span / zoom, d, a) });
}

/** Mixes two cameras' set-ups (eye, at, fov) into a new camera for rect. */
export function mixCam(rect, A, B, k) {
  return camera(rect, { eye: v3.mix(A.eye, B.eye, k), at: v3.mix(A.at, B.at, k), fov: A.fov + (B.fov - A.fov) * k });
}
