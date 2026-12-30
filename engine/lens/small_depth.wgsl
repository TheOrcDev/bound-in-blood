// How far away the points of the smaller picture are, in metres. In two numbers of 16 bits: the first, and what it leaves out.
@group(1) @binding(0) var depth: texture_depth_2d;
@fragment fn fs(i: Screen) -> @location(0) vec4f {
  let d = textureLoad(depth, vec2i(i.uv * vec2f(textureDimensions(depth))), 0);
  let z = min(lens.screen.z / max(d, 1e-9), 60000.0);  // 0 is the sky
  let most = quantizeToF16(z);
  return vec4f(most, z - most, 0.0, 1.0);
}
