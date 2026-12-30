// What every step of a picture knows. Stands before the other texts. Places are relative to the camera in metres, depth
// is reversed (0 is far away), light is linear and may be brighter than 1. After a change: node kit/plain/make-shader.mjs

struct Frame {
  matrix: mat4x4f,
  // to the picture's right and upper edge and to its middle, one metre ahead; right.w: the level, 0 low to 2 high;
  // up.w: how much of the vivid tone curve (tone.wgsl); ahead.w: how thick the low mist is at its level, sun.w: that level above the camera, sun_color.w: 1 / how high it is
  right: vec4f,
  up: vec4f,
  ahead: vec4f,
  sun: vec4f,
  sun_color: vec4f,
  sky: vec4f,
  horizon: vec4f,
  // stars, 1.73 / how far one sees, share of the light from everywhere, seconds
  more: vec4f,
  // exposure, how much the glow counts, clouds, nebula
  tone: vec4f,
  // its colour, and how many lamps there are
  nebula: vec4f,
  // width and height of the light, which may be larger than the screen, and one divided by each
  size: vec4f,
  // the water's colour, and how high its waves go; its height above the camera, whether there is any, how clear it is
  sea: vec4f,
  sea_at: vec4f,
  // two for each lamp: its place and reach, its light and how big it is
  lamps: array<vec4f, 32>,
  // one for each stuff: the layer of its picture and one more, 0 for none; how many pictures go on a metre; what brings the
  // picture to a mean brightness of 1 (laid.wgsl)
  laid: array<vec4f, 16>,
  cutaway: vec4f,
  // leaves above: how much of the sun they take and how high they are; how wet the ground is; how much like film
  wood: vec4f,
  // the light that the sunlit ground throws back
  back: vec4f,
  // the camera in the world
  eye: vec4f,
}
@group(0) @binding(0) var<uniform> frame: Frame;

// Project onto the plane through the hero perpendicular to the viewing ray.
// The dither stays fixed in pixel space for both passes and all instances.
fn covers_hero(place: vec3f, pixel: vec2f, enabled: u32) -> bool {
  let focus_point = frame.cutaway.xyz;
  let radius = frame.cutaway.w;
  if (enabled == 0u || radius <= 0.0) { return false; }
  let depth = dot(place, focus_point) / max(dot(focus_point, focus_point), 0.0001);
  if (depth >= 1.0 || depth <= 0.0) { return false; }
  let d = length(place / depth - focus_point);
  // quite open inside, and only a narrow rim is grainy: a wide one looks like a screen door on a pillar
  let fill = 1.0 - smoothstep(radius * 0.84, radius * 0.98, d);
  let grain = fract(52.982 * fract(dot(floor(pixel), vec2f(0.06711056, 0.00583715))));
  return grain < fill;
}

