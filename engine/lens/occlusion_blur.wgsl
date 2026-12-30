// Averages the occlusion's 4 by 4 pattern without crossing edges.
@group(1) @binding(0) var depth: texture_depth_2d;
@group(1) @binding(2) var occlusion: texture_2d<f32>;      // and how far away that point is
@fragment fn fs(i: Screen) -> @location(0) f32 {
  let size = vec2i(textureDimensions(occlusion));
  let at = vec2i(i.clip.xy);
  let z = textureLoad(occlusion, at, 0).g;
  var sum = 0.0;
  var total = 0.0;
  for (var y = -2; y <= 1; y++) { for (var x = -2; x <= 1; x++) {
    let q = clamp(at + vec2i(x, y), vec2i(0), size - 1);
    let there = textureLoad(occlusion, q, 0).rg;
    let w = max(1.0 - abs(there.g - z) / (0.04 * z + lens.screen.w / 32.0), 0.0) + 1e-4;
    sum += w * there.r;
    total += w;
  } }
  return sum / total;
}
