// Sun shadows from the cascades, sharpest near the camera. Needs `shadows` and `shadow_sampler`.
fn shadow_in(c: u32, rel: vec3f, normal: vec3f, n: i32, turn: f32) -> f32 {
  let k = sun.cascades[c];
  // Look a little above the surface, so it does not shade itself.
  let slope = 1.0 - saturate(dot(normal, sun.to_sun.xyz));
  let p = rel + normal * k.size.x * (0.8 + 2.0 * slope);
  let q = vec3f(dot(p, k.right.xyz) + k.right.w, dot(p, k.up.xyz) + k.up.w, dot(p, k.depth.xyz) + k.depth.w);
  let uv = q.xy * vec2f(0.5, -0.5) + 0.5;
  let z = q.z - k.size.x * 0.6 / k.size.y;
  let texel = 1.0 / vec2f(textureDimensions(shadows).xy);
  // The sun is not a point: far edges are softer. Two to three texels hide the grid.
  let reach = max(2.2, 0.030 / k.size.x);
  var lit = 0.0;
  // Each look turns on by the golden angle: the same spiral as cos and sin of i * 2.4 for less work.
  var way = vec2f(cos(turn), sin(turn));
  for (var i = 0; i < n; i++) {
    // The widest and the innermost looks come first, by turns: where six of them agree, nearly every pixel, the others
    // would say the same. The innermost have to be among them, or a thin branch across the middle would be missed.
    if (i == 6 && n > 7 && (lit < 0.01 || lit > 5.99)) { return lit / 6.0; }
    let ring = select(n - 1 - i / 2, i / 2, (i & 1) == 1);
    let r = sqrt((f32(ring) + 0.5) / f32(n)) * reach;
    lit += textureSampleCompareLevel(shadows, shadow_sampler, uv + way * r * texel, u32(k.size.z), z);
    way = vec2f(way.x * -0.73736888 - way.y * 0.67549030, way.x * 0.67549030 + way.y * -0.73736888);
  }
  return lit / f32(n);
}
fn sun_shadow(rel: vec3f, normal: vec3f, at: vec2f) -> f32 { return sun_shadow_by(rel, normal, at, i32(sun.maps.y)); }
// `samples`: fewer for what is small on the screen.
fn sun_shadow_by(rel: vec3f, normal: vec3f, at: vec2f, samples: i32) -> f32 {
  let count = u32(sun.maps.x);
  let d = dither(at);
  for (var c = 0u; c < count; c++) {
    let k = sun.cascades[c];
    let q = abs(vec2f(dot(rel, k.right.xyz) + k.right.w, dot(rel, k.up.xyz) + k.up.w));
    // Neighbouring cascades mix over the last tenth, by dither; the frames after average it out.
    // The square is a shaft along the sunlight, and the map only knows it down to a depth. A slope further
    // on lies in the shaft as well: the next map has to say, or it would be dark with straight edges.
    let deep = dot(rel, k.depth.xyz) + k.depth.w;
    if (deep < 0.999 && max(q.x, q.y) < 0.97 - 0.1 * d) { return shadow_in(c, rel, normal, samples, d * 6.2831853); }
  }
  return 1.0;
}
