// Plant cutouts. A single opaque draw, after the ground and creatures.
// Colour is baked from individual leaves. Vertex tint carries the shade
// inside the plant. Coordinates relative to the foot keep it firmly rooted.
@group(2) @binding(0) var leaves: texture_2d<f32>;
@group(2) @binding(4) var sample_leaf: sampler;

struct Plant {
  @builtin(position) at: vec4f,
  @location(0) rel: vec3f,
  @location(1) uv: vec2f,
  @location(2) dye: vec3f,
  @location(5) canopy: f32,
  @location(3) normal: vec3f,
  @location(4) @interpolate(flat) fade: u32,
}
@vertex fn vs(@location(0) pos: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f, @location(3) paint: vec4f,
              @location(5) x: vec4f, @location(6) y: vec4f, @location(7) z: vec4f, @location(8) tint: vec4f, @location(9) surface: vec4f) -> Plant {
  let c = vec4f(pos,1.0);
  var rel = vec3f(dot(x,c),dot(y,c),dot(z,c));
  let p = rel + sun.eye.xyz;
  let t = frame.more.w;
  let gust = sin(dot(p.xz,vec2f(1.43,0.89)) - 2.67*t);
  let wave = sin(4.7*t - p.x*3.1 + 1.4*p.z + p.y*3.0);
  let bend = clamp(pos.y*1.6,0.0,1.0);
  let tip = bend * bend;
  let pressure = rel.xz - frame.cutaway.xz;
  let near = 1.0-smoothstep(0.06,0.73,dot(pressure,pressure));
  let push = near*tip*select(0.0,1.0,p.y<1.6 && frame.cutaway.w>0.0);
  rel.x += tip*(0.066*gust+0.021*wave) + push*pressure.x*0.68;
  rel.z += tip*(0.027*gust-0.017*wave) + push*pressure.y*0.68;
  rel.y -= tip*0.019*abs(wave) + push*0.16;
  // a plant that is pressed flat has steeper normals, not flatter ones: divided by how long each axis is, squared
  let m = normal / max(x.xyz*x.xyz + y.xyz*y.xyz + z.xyz*z.xyz, vec3f(1e-6));
  let n = normalize(vec3f(dot(x.xyz,m),dot(y.xyz,m),dot(z.xyz,m)));
  return Plant(frame.matrix*vec4f(rel,1.0),rel,uv,paint.rgb*tint.rgb,through_leaves(rel),n,(u32(surface.w)>>6u)&1u);
}
@fragment fn fs(i:Plant) -> @location(0) vec4f {
  let texel = textureSample(leaves,sample_leaf,i.uv);
  if (textureDimensions(leaves).x<=1u || texel.a<0.35 || covers_hero(i.rel,i.at.xy,i.fade)) { discard; }
  let n = normalize(i.normal);
  let sunlit = i.canopy*sun_shadow_by(i.rel,n,i.at.xy,select(2,5,frame.right.w>1.5));
  let d = dot(n,sun.to_sun.xyz);
  let back = max(-d,0.0);
  let light = vec3f(0.10+0.90*max(d,0.0)) + vec3f(0.63,0.76,0.47)*back;
  let midway = sun.to_sun.xyz-normalize(i.rel);
  let wax = pow(max(dot(n,midway/max(length(midway),1e-4)),0.0),24.0);
  let c = 0.021*wax*sunlit*sun.sun_light.rgb*i.dye + i.dye*texel.rgb*(ambient_from(n)+light*sun.sun_light.rgb*(sunlit/PI));
  return vec4f(in_haze(c,i.rel),1.0);
}
fn soft_noise(p: vec2f) -> f32 {
  let i = floor(p); let f = p - i; let u = f * f * (3.0 - 2.0 * f);
  let a = fract(sin(vec4f(dot(i, vec2f(127.1, 311.7)), dot(i + vec2f(1.0, 0.0), vec2f(127.1, 311.7)), dot(i + vec2f(0.0, 1.0), vec2f(127.1, 311.7)), dot(i + 1.0, vec2f(127.1, 311.7)))) * 4375.85);
  return mix(mix(a.x, a.y, u.x), mix(a.z, a.w, u.x), u.y);
}
// Leaves high above, which nobody has to draw: where the sun comes through between crowns and between leaves. 1: all of it.
fn through_leaves(place: vec3f) -> f32 {
  if (frame.wood.x <= 0.0) { return 1.0; }
  let w = place + frame.eye.xyz;
  var q = w.xz + sun.to_sun.xz * ((frame.wood.y - w.y) / max(sun.to_sun.y, 0.2));
  let t = frame.more.w;
  q += vec2f(sin(t * 0.55 + q.y * 0.35), cos(t * 0.43 + q.x * 0.31)) * 0.09;
  // the finest layer only where it can still change something: at the seams between light and shade
  var open = 0.42 * soft_noise(q * 0.24) + 0.35 * soft_noise(q * 0.92 + 7.3);
  if (open > 0.58) { return 1.0; }
  if (open > 0.20) { open += 0.23 * soft_noise(q * 2.2 - 3.1); }
  return 1.0 - frame.wood.x * (1.0 - smoothstep(0.43, 0.58, open));
}

