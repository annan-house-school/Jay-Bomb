// Paired scenery keeps the same hiding spots on both sides of the field.
export function coverLayout() {
  /** @type {Array<[number,number,number,number,number,string,number]>} */
  const seeds = [
    [-32,8,5,1.2,2.3,'sandbags',0],[-20,6,3,2.6,2.6,'crate',.12],
    [-7,5,5.5,.9,2.6,'wall',-.2],[7,10,3,2.6,2.5,'crate',-.18],
    [20,3,5,1.3,2.1,'sandbags',.2],[32,13,4,.9,2.7,'wall',.3],
    [-29,22,3.2,2.8,2.7,'crate',.1],[26,28,5.5,1.2,2.1,'sandbags',-.4],
    [-18,34,5,.9,2.6,'wall',.2],[12,35,3,2.8,2.6,'crate',-.15],
    [-36,32,4.5,1.3,2.1,'sandbags',.25],[36,34,3,2.8,2.6,'crate',.3],
    [-11,12,2.8,2.8,2.4,'crate',0],[0,9,4.5,1.2,2.1,'sandbags',0],
    [16,17,5,.9,2.6,'wall',.2],[-17,26,3,2.5,2.6,'crate',-.1],
  ];
  for (const [x,z] of [[-37,2],[-25,36],[-5,38],[32,0],[37,23],[21,36],[-36,15],[-19,14],[25,12]])
    seeds.push([x,z,3,2.8,2.3,'rock',.35]);
  return seeds.flatMap(([x,z,w,d,h,kind,yaw]) => [1,-1].map(side => ({
    x:x*side,z:z*side,w,d,h,kind,yaw:yaw+(side<0?Math.PI:0),r:Math.hypot(w,d)/2,
  })));
}
export function insideCover(cover, x, z, padding = 0) {
  const dx=x-cover.x,dz=z-cover.z,c=Math.cos(cover.yaw||0),s=Math.sin(cover.yaw||0);
  return Math.abs(dx*c-dz*s)<cover.w/2+padding && Math.abs(dx*s+dz*c)<cover.d/2+padding;
}
// Ray/box slabs: return the fraction of a 3D shot at its first impact.
export function coverHit(cover, from, to) {
  const c=Math.cos(cover.yaw||0),s=Math.sin(cover.yaw||0);
  const local=p=>[(p.x-cover.x)*c-(p.z-cover.z)*s,p.y,(p.x-cover.x)*s+(p.z-cover.z)*c];
  const a=local(from),b=local(to),min=[-cover.w/2,0,-cover.d/2],max=[cover.w/2,cover.h,cover.d/2];
  let near=0,far=1;
  for(let axis=0;axis<3;axis++){
    const delta=b[axis]-a[axis];
    if(Math.abs(delta)<1e-9){if(a[axis]<min[axis]||a[axis]>max[axis])return null;}
    else {let t0=(min[axis]-a[axis])/delta,t1=(max[axis]-a[axis])/delta;if(t0>t1)[t0,t1]=[t1,t0];near=Math.max(near,t0);far=Math.min(far,t1);if(near>far)return null;}
  }
  return far>=0&&near<=1?Math.max(0,near):null;
}
