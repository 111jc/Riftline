// OP09–12. All authored dimensions are in millimetres in the V4 bind pose.
// Local frames put rigid parts, seams and weighted fabric into the same space
// before wardrobe merges them into the actor's shared skin.
import {BufferGeometry,Float32BufferAttribute,Euler,Quaternion,Vector3,Color} from 'three';
export {pi,tau,D,sin,cos,abs,max,min,sqrt,pow,clamp,ease,mix,lerp,sp,steps,shade,choose,armFrame,frame,profile,band,tape,cushion,plate,buckle,fastener,beltRadio,watch,harness,chestWrap,shirtCollar};

const pi = Math.PI;
const tau = 2 * pi;
const D = pi / 180;
const {sin,cos,abs,max,min,sqrt,pow} = Math;
const clamp = (t) => max(0, min(1, t));
const ease = (t) => (t = clamp(t), t * t * (3 - 2 * t));
const mix = (a, b, t) => a + (b - a) * t;
const lerp = (p, q, t) => p.map((a, i) => mix(a, q[i], t));
const sp = (x, n) => Math.sign(x) * pow(abs(x), n);
const steps = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n, i));
const shade = (c, f) => new Color(c).multiplyScalar(f).getHex();
const choose = (f, a, b, c) => [c, b, a][f.d];
function armFrame(k, s = 1, bone = 'UpperArm') {
  return frame(k, bone + (s > 0 ? '.L' : '.R'), [193 * s, 1461, 0], [0, 0, s * 38 * D]);
}
const q = (rot) => new Quaternion().setFromEuler(new Euler(...rot));
const r = (quat) => new Euler().setFromQuaternion(quat).toArray().slice(0, 3);
function frame(k, bone, origin = [0, 0, 0], rot = [0, 0, 0]) {
  const quat = Array.isArray(rot) ? q(rot) : rot;
  const from = new Vector3(...origin);
  const at = (p) => new Vector3(...p).applyQuaternion(quat).add(from).toArray();
  const pose = (o) => ({ ...o, rot: r(o.rot ? quat.clone().multiply(q(o.rot)) : quat) });
  return {
    k,
    bone,
    d: k.detail,
    at,
    sub(p = [0, 0, 0], a = [0, 0, 0], b = bone) {
      return frame(k, b, at(p), quat.clone().multiply(q(a)));
    },
    box(c, p, dim, o = {}) {
      k.box(bone, c, at(p), dim, pose(o));
    },
    ell(c, p, dim, o = {}) {
      k.ell(bone, c, at(p), dim, pose(o));
    },
    rod(c, p, e, r2, o = {}) {
      k.rod(bone, c, at(p), at(e), r2, o);
    },
    tube(c, pts, r2, o = {}) {
      if (pts.length === 2) return k.rod(bone, c, at(pts[0]), at(pts[1]), r2, { n: 5, ...o });
      k.tube(bone, c, pts.map(at), r2, { n: 5, segments: Math.ceil(pts.length * 1.32), ...o });
    },
    // fn(u,v) returns [x,y,z,light] or [x,y,z,[linear red,green,blue]].
    // Reverse winding explicitly on mirrored panels. Closed sides share vertices.
    patch(c, nu, nv, fn, opt = {}) {
      const pos = [], light = [], indices = [], w = nu + (!opt.wrap ? 1 : 0);
      for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) {
        const [x, y, z, l = 1] = fn(i / nu, j / nv, i, j);
        const p = at([x, y, z]);
        pos.push(...p);
        if (typeof l === 'number') light.push(l, l, l);
        else light.push(...l);
        if (i >= nu || j >= nv) continue;
        const a = j * w + i, b = j * w + (i + 1) % w;
        if (opt.flip) indices.push(a, b + w, b, a, a + w, b + w);
        else indices.push(a, b, b + w, a, b + w, a + w);
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new Float32BufferAttribute(light, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      k.geo(bone, c, g, opt);
    }
  };
}
function profile(rows, x) {
  for (let j = 1; j < rows.length; j++) {
    const [a, ...p] = rows[j - 1], [b, ...q] = rows[j];
    if (x <= b || j === rows.length - 1) return lerp(p, q, clamp((x - a) / (b - a)));
  }
  return [];
}
function band(f, c, [y, rx, rz, h], o = {}) {
  const n = o.n || choose(f, 28, 18, 10), power = o.power ?? 1;
  const fn = (u, v) => {
    const a = (o.start ?? 0) + (o.angle ?? tau) * u;
    const edge = v * (1 - v) * 4;
    return [(rx + edge * 1.7) * sp(sin(a), power), y + (v - 0.5) * h, (rz + edge * 1.7) * sp(cos(a), power), 0.72 + 0.32 * edge];
  };
  f.patch(c, n, f.d ? 2 : 1, fn, { mat: 'fabric', wrap: !o.angle, double: !!o.double });
  if (o.edge && f.d === 2) for (const y of [0, 1]) {
    const pts = steps(n, (u) => fn(u, y).slice(0, 3));
    if (!o.angle) pts.pop();
    f.tube(o.edge, pts, 1, { closed: !o.angle, n: 4 });
  }
}

// Anchored strips can turn a corner without rolling their entire width.
function tape(f, c, points, width, axis = [1, 0, 0], o = {}) {
  const pts = points.map((p, i) => {
    const [x, y, z] = p;
    const a = typeof axis === 'function' ? axis(i, p) : axis;
    return { p: [x, y, z], w: p[3] ?? width, a };
  });
  const nu = f.d ? 4 : 1, nv = pts.length - 1;
  const point = (u, j) => {
    const { p, w, a } = pts[j];
    const e = abs(u - 0.5) * 2;
    const q = p.map((x, i) => x + a[i] * (u - 0.5) * w);
    return [...q, e > 0.95 ? 0.58 : e > 0.61 ? 1.2 : 1];
  };
  f.patch(c, nu, nv, (u, v, i, j) => point(u, j), { mat: o.mat ?? 'fabric', double: true, flip: o.flip });
  if (o.edge && f.d === 2) {
    for (const u of [0, 1]) f.tube(o.edge, pts.map((_, j) => point(u, j).slice(0, 3)), o.r ?? 1.35, { mat: o.mat ?? 'fabric', n: 4 });
  }
}

// Lofted, ring-shaded soft packs with an optional field for squeezed folds.
function cushion(f, c, [w, h, d], o = {}) {
  const n = o.n || choose(f, 24, 16, 8), m = choose(f, 7, 5, 3);
  const rings = [
    [0, 0.025, 0.025, -0.46, 0.62],
    [0.14, 0.87, 0.89, -0.49, 0.77],
    [0.25, 0.99, 0.97, -0.36, 0.87],
    [0.39, 1, 1, 0.05, 0.93],
    [0.51, 0.98, 0.99, 0.34, 0.9],
    [0.66, 0.91, 0.93, 0.465, 1.07],
    [0.8, 0.68, 0.7, 0.5, 0.98],
    [1, 0.01, 0.01, 0.52, 1]
  ];
  const tip = o.power ?? 0.36, wr = o.fold ?? 1;
  const point = (u, v) => {
    const [sx, sy, sz, l] = profile(rings, v), a = u * tau;
    const x = sp(cos(a), tip) * sx * w * 0.5, y = sp(sin(a), tip) * sy * h * 0.5;
    const wrinkle = wr * (sin(x * 0.14 + y * 0.073) * 0.48 + sin(y * 0.16 - x * 0.043) * 0.66 + sin(a * 12 + v * 8) * 0.55);
    const z = d * sz + wrinkle;
    const out = o.map ? o.map(x, y, z, u, v) : [x, y, z];
    return [...out, l * (1 + 0.07 * wrinkle + 0.035 * sin(x * 0.379 + y * 0.181))];
  };
  f.patch(c, n, m, (u, v) => point(u, v), { wrap: true, mat: o.mat ?? 'fabric' });
  if (f.d === 2 && o.edge) {
    f.tube(o.edge, steps(n - 1, (_, i) => point(i / n, 0.69).slice(0, 3)), o.r ?? 1.4, { closed: true, mat: o.mat ?? 'fabric', n: 4 });
  }
}

// A bevelled convex insert. Counter-clockwise paths face local +Z.
function plate(f, c, path, t, o = {}) {
  const cx = path.reduce((s, p) => s + p[0], 0) / path.length;
  const cy = path.reduce((s, p) => s + p[1], 0) / path.length;
  const b = o.bevel ?? 0.08, front = o.front ?? 0;
  const rows = f.d ? [[3e-3, -t, 0.45], [1 - b, -t, 0.57], [1, -t * 0.77, 0.78], [1, -t * 0.28, 0.84], [1 - b, 0, 1.13], [2e-3, front, 1]] : [[1, -t, 0.75], [1, 0, 0.95], [2e-3, front, 1]];
  const pt = (i, j) => {
    const [x, y] = path[i], [m, z, l] = rows[j];
    const a = mix(cx, x, m), d = mix(cy, y, m);
    return [a, d, z + (o.curve ? o.curve(a, d) : 0), l];
  };
  f.patch(c, path.length, rows.length - 1, (u, v, i, j) => pt(i, j), { mat: o.mat ?? 'hard', wrap: true, double: !!o.double, flip: !!o.flip });
  if (f.d === 2 && o.edge) {
    f.tube(o.edge, path.map((_, i) => pt(i, rows.length - 2).slice(0, 3)), o.r ?? 1.2, { closed: true, n: 4 });
  }
}
function buckle(f, c, w, h, thick = 3, mat = 'metal') {
  if (!f.d) return;
  const x = w / 2, y = h / 2, z = thick, b = Math.min(x * 0.35, y * 0.36, thick * 2);
  const p = [[x - b, y, z], [-x + b, y, z], [-x, y - b, z], [-x, -y + b, z], [-x + b, -y, z], [x - b, -y, z], [x, -y + b, z], [x, y - b, z]];
  if (f.d === 1) {
    f.box(c, [0, 0, 0], [w, h, thick * 2], { mat, r: 0 });
    return;
  }
  f.tube(c, p, thick, { mat, n: 5, closed: true, segments: 16 });
  f.rod(c, [-x, 0, z], [x, 0, z], thick * 0.78, { n: 5, mat });
}
function fastener(f, c, w, h, edge = 0x68666a) {
  f.box(c, [0, 0, 0], [w, h, 8], { r: 3 });
  if (!f.d) return;
  for (const s of [-1, 1]) {
    f.box(edge, [s * (w * 0.5 - 3), 0, 3], [5, h - 5, 6], { r: 0, mat: 'metal' });
    if (f.d === 2) f.box(0x18181c, [s * (w * 0.5 - 9), 0, 5], [5, h - 4, 5], { r: 0 });
  }
  if (f.d === 2) {
    f.box(shade(c, 1.35), [0, 0, 4], [w * 0.53, h * 0.8, 4], { r: 2 });
    f.box(0x181a20, [0, 0, 6], [w * 0.26, 3, 2], { r: 0 });
  }
}
function beltRadio(f, c = 0x2a2930) {
  f.box(shade(c, 0.62), [0, 0, 0], [58, 99, 46], { r: 8, mat: 'fabric' });
  f.box(c, [0, 4, 17], [51, 98, 26], { r: 6 });
  f.rod(0x23232a, [-15, 45, 16], [-15, 134, 16], 5, { n: 9, r2: 4 });
  if (!f.d) return;
  f.box(0x16171b, [0, -8, 30], [37, 47, 3], { r: 2 });
  f.box(0x191a20, [0, 31, 30], [40, 21, 4], { r: 3 });
  f.rod(0x34343b, [12, 52, 11], [12, 66, 11], 6, { n: 8 });
  f.rod(0x444449, [-15, 52, 16], [-15, 69, 16], 7, { n: 8 });
  for (let i = -3; i <= 3; i++) f.box(shade(c, 1.9), [0, -9 + 5 * i, 32], [32, 2, 3], { r: 0 });
  if (f.d === 2) {
    f.rod(0x58565b, [-15, 131, 16], [-15, 137, 16], 5, { n: 8 });
    for (const s of [-1, 1]) f.rod(0x878280, [14 * s, 30, 30], [14 * s, 30, 33], 2, { n: 6, mat: 'metal' });
    f.box(0x678c82, [1, 29, 32], [8, 4, 1], { r: 0, mat: 'light' });
  }
}
function watch(k, steel = false) {
  const a = armFrame(k, 1, 'SleeveTwist').sub([0, -480, 0]);
  k.part('left-watch');
  band(a, 0x282329, [0, steel?34:31, steel?39:36, 27], { edge: steel ? 0x835e4a : 0x393a3e });
  const face = a.sub([steel?30:27, 0, 18], [0, 1.06, 0]);
  const rim = steel ? 0xb2a595 : 0x393b43;
  face.rod(0x141318, [0, 0, -5], [0, 0, 4], 24, { n: 20 });
  face.rod(rim, [0, 0, 4], [0, 0, 10], 23, { n: 28, mat: 'metal' });
  face.rod(0x1d2229, [0, 0, 10], [0, 0, 11], 19, { n: 26, mat: 'glass' });
  if (a.d !== 2) return;
  for (let i = 0; i < 12; i++) {
    const t = tau * i / 12, r2 = i % 3 === 0 ? 12 : 14;
    face.rod(steel ? 0xe1cfb6 : 0x94aebd, [r2 * cos(t), r2 * sin(t), 11], [17 * cos(t), 17 * sin(t), 11], 0.9, { n: 4 });
  }
  for (const [x, y] of [[-8, 6], [11, 10]]) face.rod(0xe3d2ba, [0, 0, 11.8], [x, y, 11.8], 1.2, { n: 4 });
  face.rod(0xbe8750, [0, 0, 12], [2, -14, 12], 0.72, { n: 4 });
  face.rod(rim, [21, 0, 3], [27, 0, 3], 3, { n: 8, mat: 'metal' });
  for (const s of [-1, 1]) face.box(rim, [0, s * 23, 0], [27, 6, 6], { r: 1, mat: 'metal' });
}
function harness(k, c, edge, opts = {}) {
  k.part('shoulder-webbing');
  for (const s of [-1, 1]) {
    const weight = (x, y, z) => {
      const v=0.27*ease((y-1442)/90);
      return { Chest: 1 - v, [s > 0 ? 'Clavicle.L' : 'Clavicle.R']: v };
    };
    const f = frame(k, weight);
    const dx=k.female?-2:-5;
    const points = [
      [75,1389,124],[84,1442,115],[98,1502,82],[110,1546,46],
      [114,1564,5],[111,1563,-44],[107,1531,-92],[100,1487,-132],
      [91,1448,-153],[80,1392,-163]
    ].map(([x, y, z]) => [s * (x + dx), y, z]);
    const w = opts.width || 45;
    tape(f,shade(c,.52),points,w+9,[1,0,0],{edge:shade(c,.68),r:4});
    // The thick backing closes the shoulder gap as the clavicle rotates.
    for(const side of [-1,1]){
      f.patch(shade(c,.69),1,points.length-1,(u,v,i,j)=>{
        const [x,y,z]=points[j],a=j*pi/9;
        return [x+side*(w+8)*.5,y+sin(a)*(4-21*u),z+cos(a)*(4-21*u)];
      },{mat:'fabric',double:true});
    }
    tape(f, c, points.map(([x, y, z], j) => [x, y + sin(j * pi / 9) * 5, z + cos(j * pi / 9) * 5]), w, [1, 0, 0], { edge: edge });
    if (f.d && opts.clips !== false) {
      const hw = f.sub([s*(90+dx),1460,111], [-0.53, 0, -s * 0.19]);
      hw.box(c, [0, 0, 0], [w, 49, 8], { mat: 'fabric', r: 2 });
      buckle(hw.sub([0, 0, 4]), opts.metal ?? 0x807d79, w + 2, 33, 3.6);
      if (f.d === 2) {
        hw.box(edge, [0, 17, 3], [w - 7, 5, 4], { r: 1 });
        hw.box(shade(c, 0.8), [0, -25, 4], [w * 0.85, 14, 3], { r: 1, mat: 'fabric' });
      }
    }
  }
}
function chestWrap(k, c, edge, ys = [1190, 1240], front = 129) {
  const f = frame(k, 'Chest');
  k.part('vest-side-bands');
  const rx=k.female?161:175;
  if(ys.length>1){
    const lo=Math.min(...ys)-27,hi=Math.max(...ys)+28;
    band(f,shade(c,.58),[(lo+hi)/2,rx-4,front-6,hi-lo],{power:.78});
    for(const s of [-1,1]){
      f.patch(shade(c,.79),9,2,(u,v)=>{
        const a=.68+u*1.75;
        return [s*(rx-3-17*v)*sp(sin(a),.78),hi,(front-6-16*v)*sp(cos(a),.78)];
      },{double:true,mat:'fabric'});
    }
  }
  for (const y of ys) {
    band(f,c,[y,rx,front,33],{power:.77,edge});
    // Return lips under the outer band retain contact on a folded waist.
    if(f.d)for(const s of [-1,1])for(const edgeY of [-16,16]){
      f.patch(shade(c,.62),10,1,(u,v)=>{
        const a=.61+u*1.91;
        return [s*(rx-21*v)*sp(sin(a),.77),y+edgeY,(front-17*v)*sp(cos(a),.77)];
      },{mat:'fabric',double:true});
    }
    if (!f.d) continue;
    for (const s of [-1, 1]) {
      const clip = f.sub([s * (rx - 17), y, front * 0.58], [0, s * 0.94, pi / 2]);
      buckle(clip, shade(edge, 0.77), 33, 24, 2.5);
    }
  }
}

// Open collar wraps a separate charcoal undershirt. The shirt points are
// folded triangles in front of the throat rather than painted-on stripes.
function shirtCollar(k,c,edge){
  const f=frame(k,'Chest'),open=k.id==='OP11';
  k.hide('Jacket');
  k.part('open-shirt-collar');
  // The inset follows the measured front of the V4 yoke. End it inside the
  // armour on the chest and turn the upper edge inward under the neck.
  const shape=open?
    [[0,1410,121,11],[.21,1458,105,22],[.47,1506,86,34],[.78,1548,79,46],[.91,1561,77,44],[.97,1558,68,39],[1,1553,42,30]]:
    [[0,1468,109,2],[.21,1491,98,8],[.47,1514,90,16],[.78,1545,81,28],[.91,1561,77,39],[.97,1558,68,37],[1,1553,42,30]];
  const neckline=(u,v)=>{
    const [y,z,w]=profile(shape,v),x=(u*2-1)*w;
    return [x,y+6*abs(u-.5),z-.0029*x*x,.77+.13*sin(u*pi)];
  };
  f.patch(0x302e32,choose(f,10,6,3),choose(f,11,7,4),neckline,{mat:'fabric',double:true});
  if(f.d)f.tube(0x464247,steps(10,u=>neckline(u,.89).slice(0,3)),2,{n:4,mat:'fabric'});
  const dyer=(x,y,z)=>{
    if(!open)return 1;
    const horiz=cos((x+z*.51)*.069),vert=cos((y+z*.11)*.069);
    return [.62+.17*horiz+.18*vert,.78+.105*horiz+.12*vert,.79+.105*horiz+.134*vert];
  };
  const bandAt=(u,v)=>{
    const angle=mix(.44,tau-.44,u),front=max(0,cos(angle));
    const wave=2.5*sin(3*angle-.45)+1.6*sin(v*4+angle*5);
    const x=sin(angle)*(mix(96,71,v)+wave);
    const y=mix(1529-29*front,1585-22*front,v)-wave;
    const z=cos(angle)*(mix(100,83,v)+wave)+mix(-7,0,v);
    return [x,y,z,dyer(x,y,z)];
  };
  const n=choose(f,32,20,10);
  f.patch(c,n,choose(f,6,4,2),bandAt,{mat:'fabric',double:true});
  if(f.d)f.tube(edge,steps(n,u=>bandAt(u,1).slice(0,3)),1.55,{mat:'fabric',n:4});
  for(const s of [-1,1]){
    const wing=(u,v)=>{
      const [x0,y0,z0]=bandAt(s>0?u*.214:1-u*.214,1);
      const tail=[s*(88-27*u-12*u*u),1502+28*u,80-6.5*u];
      const [x,y,z]=lerp([x0,y0,z0],tail,v);
      const depth=z+8*sin(pi*v)+4*u-9*u*u;
      return [x,y,depth,dyer(x,y,depth)];
    };
    f.patch(c,choose(f,8,5,3),choose(f,8,4,2),wing,{mat:'fabric',double:true});
    const strip=(u,v)=>{
      const [x0,y0,z0]=neckline(s>0?1:0,v*.91);
      const x=x0+s*(u*24-3),z=z0+1.5+sin(u*pi)*4-u*u*9;
      return [x,y0,z,dyer(x,y0,z)];
    };
    f.patch(c,choose(f,4,3,1),choose(f,11,7,3),strip,{mat:'fabric',double:true});
    if(f.d){
      f.tube(edge,steps(7,t=>wing(0,t).slice(0,3)),1.4,{mat:'fabric',n:4});
      f.tube(edge,steps(7,t=>wing(t,1).slice(0,3)),1.24,{mat:'fabric',n:4});
      f.tube(edge,steps(10,t=>strip(0,t).slice(0,3)),1.15,{mat:'fabric',n:4});
    }
  }
}


// A skinned backing under the hard inserts. The breadth and stand-off at
// each station come from cross-sections of the actual M01 top. Slot strips
// use exactly the same front surface as the fabric, including at the sides.
export function carrier(k,c,rows,{reverse=false,trim=0x454248,curve=.00119,thickness=47}={}){
  const f=frame(k,'Chest',[0,0,0],[0,reverse?pi:0,0]);
  const y0=rows[0][0],y1=rows[rows.length-1][0],m=choose(f,16,10,6);
  const surface=(x,y,h=0)=>{
    const [w,depth]=profile(rows,y),u=abs(x)/w;
    const off=4*ease((u-.93)/.07)+3*(1-ease(min(y-y0,y1-y)/8));
    return [x,y,depth-curve*x*x+h-off];
  };
  const outer=(u,v,d=0)=>{
    const y=mix(y0,y1,v);
    const [w]=profile(rows,y);
    return surface((u*2-1)*w,y,d);
  };
  f.patch(c,m,m,(u,v)=>{
    const p=outer(u,v),fade=.76+.24*ease(min(u,v,1-u,1-v)*12);
    return [...p,fade];
  },{mat:'fabric'});
  const edge=[
    t=>outer(t,0),t=>outer(1,t),t=>outer(1-t,1),t=>outer(0,1-t)
  ];
  for(const e of edge){
    f.patch(c,m,f.d?2:1,(u,v)=>{
      const [x,y,z]=e(u);
      return [x*(1-.09*v),y-(y-(y0+y1)/2)*.025*v,z-v*thickness,.9-.35*v];
    },{mat:'fabric',double:true});
    if(f.d===2)f.tube(trim,steps(12,e),1.6,{mat:'fabric',n:4});
  }
  return {f,surface,outer};
}
// Corrective cloth keys for the long split coat only. The shared backpack
// compression keys, if present, remain untouched. Deltas are in metres.
export function fitGear(entry,meshes){
  if(entry.id!=='OP12')return;
  for(const {geometry:g} of meshes){
    const pieces=g.userData.parts?.filter(p=>p.name.startsWith('split-hem-'));
    if(!pieces?.length)continue;
    const pos=g.attributes.position,index=g.index.array;
    const morphs=g.morphAttributes.position??=[];
    if(morphs.some(a=>a.name==='SkirtFront'))continue;
    if(morphs.length===0)g.morphTargetsRelative=true;
    for(const front of [true,false]){
      const delta=new Float32BufferAttribute(new Float32Array(pos.count*3),3);
      if(!g.morphTargetsRelative)delta.copyArray(pos.array);
      delta.name=front?'SkirtFront':'SkirtBack';
      for(const part of pieces)for(let i=part.start;i<part.start+part.count;i++){
        const n=index[i],x=pos.getX(n),y=pos.getY(n),z=pos.getZ(n);
        const mask=ease((1.035-y)/.19)*ease(((front?z:-z)-.055)/.096);
        const push=mask*(front?-.026:.063);
        const init=g.morphTargetsRelative?[0,0,0]:[x,y,z];
        delta.setXYZ(n,init[0]+.002*mask*Math.sign(x),init[1]+(front?.006:.028)*mask,init[2]+push);
      }
      morphs.push(delta);
    }
    for(const s of [-1,1]){
      const delta=new Float32BufferAttribute(new Float32Array(pos.count*3),3);
      if(!g.morphTargetsRelative)delta.copyArray(pos.array);
      delta.name=s>0?'SkirtLiftL':'SkirtLiftR';
      for(const part of g.userData.parts){
        const belt=part.name==='side-cases'||part.name==='belt-radio-L';
        if(!belt&&!part.name.startsWith('split-hem-'))continue;
        for(let i=part.start;i<part.start+part.count;i++){
          const n=index[i],x=pos.getX(n),y=pos.getY(n),z=pos.getZ(n);
          if(x*s<0)continue;
          const init=g.morphTargetsRelative?[0,0,0]:[x,y,z];
          if(belt){
            const radio=part.name==='belt-radio-L';
            // Swing the belt clips around the hip rather than through the
            // raised thigh. The cases keep a rigid shape at full flexion.
            const a=(radio?.42:.66)*s,px=x-s*(radio?.118:.167),pz=z-(radio?.10:.038);
            const dx=px*(cos(a)-1)+pz*sin(a)+s*(radio?.035:.015);
            const dz=-px*sin(a)+pz*(cos(a)-1)-(radio?.039:.077);
            delta.setXYZ(n,init[0]+dx,init[1]+(radio?.017:.004),init[2]+dz);
          }else{
            const drop=ease((1.061-y)/.127),side=ease(abs(x)/.115);
            const f=ease(z/.109),b=ease(-z/.111);
            const flare=side*drop;
            delta.setXYZ(n,init[0]+s*.015*flare,init[1]-.011*drop,init[2]+(.014*f-.017*b)*drop);
          }
        }
      }
      morphs.push(delta);
    }
  }
}
export function poseGear(rig,extras,pose){
  if(rig.entry.id!=='OP12'||!pose)return;
  const clip=pose.name.replace(/^Rifle_/,''),t=pose.phase;
  const front=clip==='Prone'?ease((t-.38)/.28):clip==='Crawl'?1:clip==='GetUp'?1-ease((t-.26)/.3):0;
  const back=clip==='Down'?ease((t-.30)/.217):clip==='Slide'?ease((t-.27)/.2):0;
  for(const mesh of extras){
    const d=mesh.morphTargetDictionary;
    if(d?.SkirtFront==null)continue;
    mesh.morphTargetInfluences[d.SkirtFront]=front;
    mesh.morphTargetInfluences[d.SkirtBack]=back;
    for(const side of ['L','R']){
      const {x,y,z,w}=rig.bones['Thigh'+side].quaternion;
      const pitch=Math.atan2(-2*(x*w+y*z),1-2*(x*x+z*z));
      mesh.morphTargetInfluences[d['SkirtLift'+side]]=ease((pitch-.6)/1.09)*(1-front)*(1-back);
    }
  }
}
