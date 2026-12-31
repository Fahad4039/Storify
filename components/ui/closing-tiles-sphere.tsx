"use client";

/*
 * Closing scene, ported from floo.design: a field of work tiles on the inside of a slowly
 * turning sphere, with a "Let's build yours" call to action.
 * Based on the Marquee portfolio by Andrii Boichuk.
 * © 2026 Andrii Boichuk · https://aboichuk.com · Code: MIT License, keep this notice
 * (https://aboichuk.com/privacy/#license) · ref ab-fbf82ebd
 */

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "@/components/language/link";
import { ArrowUpRight, ChevronRight, Store } from "lucide-react";
import { useRouter } from "@/hooks/use-locale-navigation";

export type ClosingTile = {
  src: string;
  title?: string;
  tag?: string;
  href?: string;
  actionLabel?: string;
};

export type ClosingTilesProps = {
  title?: string;
  ctaLabel?: string;
  ctaSub?: string;
  href?: string;
  onCtaClick?: () => void;
  /** Avatar inside the button: an image URL or any node. */
  avatar?: ReactNode;
  /** Custom icon beside CTA label (replaces default Meet icon when provided). */
  ctaIcon?: ReactNode;
  tiles?: ClosingTile[];
  /** Turning speed; 1.3 is the original. */
  speed?: number;
  /** Speed multiplier while the pointer is on the button. */
  boost?: number;
  /** Rows of tiles across the view (more rows, smaller tiles). */
  rows?: number;
  /** Field of view in degrees. */
  fov?: number;
  /** How much of each cell a tile fills (0.4 to 0.9). */
  fill?: number;
  /** Scene background. */
  background?: string;
  /** Section height, any CSS length. */
  height?: string;
  className?: string;
};

// Work tiles: floo.design shots. Add `title` and `tag` to show a caption when a tile is opened.
export const CLOSING_TILES: ClosingTile[] = [
  { src: "https://cdn.21st.dev/assets/mirror/30/30553e75bffdba3e04bfddae9195bf5b5854ada404db645a8441e651c9955c0f.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/6d/6df651c6b211688ff468f22e38dc8dac70f20e606eb2dea5a2bdd220f28294ec.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/10/10c6ef76f217e0c8a6ec6ec5c3787d83d111102c455ac53b4e7d28b60a9f9d9e.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/73/73b819883cd9b0142f0aae74d5674c454c326a712212750f94907352a48c919b.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/15/156103c4b4927419a20ff6ddad3c025124069561703dab6602947ad2df2eb3e9.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/c0/c02c7671bf257262842d646c8182f6848597ed8edab7b9eeaff6197e3f678451.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/8c/8c24b116e147bf44da1377cf4972668ee0f328614d27b58b01306003f16bb0a5.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/5d/5d8f20d041686bfc44ab0740ede7f53b76918877415d4b4a0a135a1a0b61ce33.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/23/231a111196714299dba063c36baffc7e22094dd00a0d6c8ad38c177be38a8a8d.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/b6/b624398db0320209a173bf69a22c3d9a85d25bddd7f33861058c7861c8f34627.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/76/769a53fb87805fae5d32e6fd5beb6362863b3a48f3f3cec5d83ed4a3cf665a11.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/d9/d9602c490cd42b482a399aca330053cf9fb460cf0048a16aef0130700653980a.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/fb/fb6d5f4783bc0c7140e5e69f37b7a49d7059c13485c5e62c4a88f37c7d35c540.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/4e/4e2b8ed1b9132af7254537bf9071e438854690f185fe0b4efc185976d2db30d1.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/0e/0e66f104407f3a3ec8e11dc9bf7b9d7601f849729c5f594aaab3d7828fd637a7.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/3e/3e3ecc530575270cc9c37e386f32637c919f46a118ef1344e33525069610cb77.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/6b/6bd9fd4a575ded478c1e3efb9b3736b7a62ea32ad14745e1a2eb51dacf7ce177.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/21/21db85691875b2494813e6278ce00c0751ccd6dbba6e52170eb9ab9f97d20259.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/42/4230e97fdc18603f68ab50fcda0c4d5714c78d9f7201b67020af5804b1a3d109.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/9f/9f16dbe69fb4a83c9f0c69c3d2157ecfe94119774b86e327292be98780cbfb48.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/b7/b7ef1c0d8d0f198f4d80e7f6e023a0a1187e9c357c93e5947e222269cec43e16.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/21/21294639a93e1d813dde02d090615d3b1afd1cc6156ba74712899f7def8155e2.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/05/059897033f9a3b8d0cf00df29372569c7afdb4e85671ec0fa3759f983b3776d2.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/7d/7d3d4d8c8bc67d61483842a6a5f460aca5b6548f5f9d301e791765afe0b08040.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/46/46dd33283e8298467d1477643338f0bc360245c7a9c9d49c7cd2ef7cca46b596.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/0b/0bab0196a600723399f134342e4595c34ef0dd61f0ceb3d914b4aaaa94256c5f.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/a8/a857f5a44201aff6d16fb4cba72135f3b8c2308200f0cd7901f72037014834a2.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/3b/3b33d35bd23402116f62bc048adddc1c9b1d9a1f9350cb2dc1c5e937c6f5fea6.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/41/41be714c6e30d51b15b10db6b8e431a0984280ad8b45f930b590dea2c29e07c4.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/a6/a62852251e0cc2ca3345356ac09f7f4e82924238b470c48b910f4356a8efacbc.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/d1/d12cefd4bd70c0bac986fce02478bd51f8abf9f92851c7a60c10cb05971619b8.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/f8/f8bb98726d45424ce6fa70ae34938b362096b942fe1b8c574f3a834f1fdc641a.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/82/8225d2858503b78ecc1e93f93b051d7833df25ca782857848a6f520859aff8b1.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/c1/c1d8f1f5c9d3fbf3dacf72b6ddeb38a76df1b5a42df2e3db693d362991c4419f.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/0c/0c2077904a4d3d3c176f1acca11aab93fb9f2ce68ab3dd8a6862a94ad2721d53.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/7c/7c46a6c3b661da0934a570c5b25be88aa927cc901c010e7504de62c7529a4bb0.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/b8/b895ba01a09cda7c971352e7801b2c5c995db370233b9e2e46aa993dc46805b9.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/47/4724dfcdd32e281282c212021671dd06fbf15a02c44dcbd87045d5a02188e4ca.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/c9/c9cd6b8457155c320c11c252a6a617ec37bc83a3b0e4bd8916220c58a250edc9.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/f6/f6a77ab7281322e5ef8068c8f0a0d48c8aea42b0252e5eb54d10f0d18b8324d9.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/61/613eaae9120b1383d2876de68ada447c81829241676707f0fc4a9db849ba547d.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/7e/7e841bf1a3531b5a353425f520797f486c5163a9b132c0fcf2bfbca7be186506.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/4e/4e683c71edac18da3dcc38c8b22804438730296b97a3aba7751d5e6587ca26d6.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/6b/6b290d17a45ed34de727327e4f1e824e2c26ccdf3799ea125d362ef2be802b9b.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/93/9350dc3900295c43cef226f9b23e3ee509ad5090f3157f2c19a453d989bbd619.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/f8/f8754da606a7e1aa05271ad317409b06a547de4ca192cc577d46e5cc430c2ce4.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/91/919df7f8ff7eb41f305935a30dbca40c15ee866d1ebf874a971c42c3bff7a000.webp" },
  { src: "https://cdn.21st.dev/assets/mirror/59/59ba9985d6d965f51f5f7df26bb2d0bfaa108e5da924d085cf89615d9f81827e.webp" },
];

const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
const clamp = (a: number, v: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp(0, (v - a) / (b - a), 1);
  return t * t * (3 - 2 * t);
};

type Rect = { x0: number; y0: number; x1: number; y1: number };
type Layout = { F: number; w: number; h: number; W: number; H: number; safe: Rect; lat: number[]; lon: number[]; img: number[] };

// Same grid as the original: a chessboard of cells on a sphere around the camera.
function layout(W: number, H: number, safe: Rect, rows: number, fov: number, fill: number, nImg: number): Layout {
  const F = Math.max(W, H * 1.2, 560) / 2 / Math.tan(clamp(25, fov, 65) * RAD);
  const span = 2 * Math.atan(Math.sqrt(W * H) / 2 / F);
  const l = clamp(0.7, Math.sqrt(W * H) / 1138, 1);
  const d = (span / clamp(2, rows * l, 16)) * 1.06;
  const c = clamp(0.4, fill, 0.9);
  const u = (safe.y1 - safe.y0) / 2;
  const p = Math.max(8, H / 2 - u);
  const big = F * d * c > 0.75 * p;
  const m = big ? Math.max(d, Math.atan((u + p / 2) / F)) : d;
  const h = big ? Math.min(0.6 * p, F * m * c) : F * m * c;
  const w = (h * 4) / 3;
  const I = Math.min(
    Math.floor((72 * RAD) / m),
    Math.max(1, Math.ceil((Math.atan((H / 2 + Math.abs(safe.y0 + safe.y1) / 2) / F) + h / F / 2) / m - 1e-9) - 1),
  );
  const B = Math.cos(Math.min(I * m + h / F / 2, Math.PI / 2 - 0.01));
  const D = 2 * Math.max(1, Math.floor((Math.PI * B) / ((m * 4) / 3)));
  const j = TAU / D;
  const lat: number[] = [];
  const lon: number[] = [];
  const img: number[] = [];
  for (let V = -I; V <= I; V++)
    for (let L = V & 1; L < D; L += 2) {
      lat.push(V * m);
      lon.push(L * j);
      img.push((((L >> 1) + (V + I) * 5) % nImg + nImg) % nImg);
    }
  return { F, w, h, W, H, safe, lat, lon, img };
}

// Projected look of one tile: visible or not, and how washed out (near the copy, at the edges).
function wash(o: Layout, lat: number, lon: number) {
  const { F, w, h, W, H, safe } = o;
  const cl = Math.cos(lat);
  const sl = Math.sin(lat);
  const co = Math.cos(lon);
  const so = Math.sin(lon);
  const ctr = [F * cl * so, F * sl, F * cl * co];
  const ex = [co, 0, -so];
  const ey = [-sl * so, cl, -sl * co];
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
    const z = ctr[2] + (a * w * ex[2] + b * h * ey[2]) / 2;
    if (z < 0.15 * F) return 1;
    xs.push((F * (ctr[0] + (a * w * ex[0] + b * h * ey[0]) / 2)) / z);
    ys.push((-F * (ctr[1] + (a * w * ex[1] + b * h * ey[1]) / 2)) / z);
  }
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  if (x0 > W / 2 || x1 < -W / 2 || y0 > H / 2 || y1 < -H / 2) return 1;
  const A = cl * co;
  const mx = (F * cl * so) / A;
  const my = (-F * sl) / A;
  const k = 1.08;
  const bx0 = mx + (x0 - mx) * k;
  const bx1 = mx + (x1 - mx) * k;
  const by0 = my + (y0 - my) * k;
  const by1 = my + (y1 - my) * k;
  const ft = Math.max(
    smooth(0, 1.5 * w, Math.max(safe.x0 - 2 - bx1, bx0 - safe.x1 - 2)),
    smooth(0, 0.15 * h, Math.max(safe.y0 - 2 - by1, by0 - safe.y1 - 2)),
  );
  const X = 0.34 * smooth(0.7, 1.3, Math.hypot(mx / (W / 2), my / (H / 2)));
  const facing = cl * co - (w * Math.abs(so) + h * Math.abs(sl * co)) / 2 / F;
  return 1 - (1 - X) * ft * smooth(0.15, 0.32, facing);
}

const FLOO_MARK = (
  <svg viewBox="0 0 96 96" className="size-full" aria-hidden="true">
    <rect width="96" height="96" fill="#16161a" />
    <g transform="translate(22.4 22.4) scale(2.13)">
      <path
        fill="#fff"
        d="M10.94 19.31C10.67 19.27 10.4 19.05 10.31 18.81C10.27 18.7 10.27 18.57 10.26 16.59C10.25 14.3 10.26 14.41 10.12 14.3C9.95 14.17 9.79 14.18 9.49 14.36C9.18 14.54 8.71 14.77 8.49 14.84C7.94 15.02 7.7 15.04 6.47 15.03L5.46 15.02L5.31 14.96C5.15 14.88 4.99 14.72 4.91 14.56C4.86 14.45 4.86 14.42 4.85 13.63C4.84 12.68 4.85 12.62 5.02 12.41C5.1 12.31 5.16 12.26 5.3 12.19L5.48 12.1L6.55 12.09C7.47 12.08 7.64 12.07 7.76 12.04C8.19 11.91 8.59 11.59 8.77 11.23C8.89 10.98 8.9 10.93 8.92 9.98C8.94 9.04 8.96 8.85 9.07 8.39C9.57 6.42 11.37 4.9 13.55 4.6C13.92 4.55 14.81 4.55 15.09 4.59C15.61 4.67 15.74 4.71 16.14 4.88C16.66 5.1 17.03 5.4 17.34 5.86C17.55 6.18 17.65 6.41 17.76 6.86C17.9 7.4 17.9 7.17 17.9 11.95L17.9 18.73C17.9 19.05 17.63 19.31 17.3 19.31C17.04 19.28 16.78 19.23 16.53 19.15C15.45 18.8 14.78 18.01 14.58 16.85C14.55 16.63 14.54 16.29 14.53 12.39L14.52 8.17L14.47 8.06C14.4 7.91 14.21 7.74 14.08 7.69C13.7 7.56 13.17 7.67 12.79 7.96C12.53 8.16 12.35 8.44 12.25 8.81C12.18 9.06 12.18 9.69 12.24 9.94C12.33 10.3 12.45 10.65 12.61 10.94C12.69 11.11 12.84 11.4 12.93 11.57C13.02 11.75 13.16 12.06 13.24 12.26C13.45 12.79 13.53 13.11 13.61 13.68C13.64 13.91 13.64 18.66 13.61 18.78C13.58 18.9 13.46 19.07 13.36 19.14C13.14 19.28 13.11 19.3 12.87 19.32C12.58 19.34 11.08 19.34 10.94 19.31Z"
      />
    </g>
  </svg>
);

// Button light: palette (page, two greys, white), timing and lens from floo.design.
const FX = { colors: ["#ffffff", "#eceef3", "#d8dbe3", "#ffffff"], speed: 1, boost: 4, scale: 0.4, intensity: 1, rim: 1, lens: 1.4, follow: 8, fill: 0.6 };
const FX_SHADER = `precision mediump float;
uniform vec2 R,Q,E;uniform vec3 A,B,C,D;uniform float T,H,K,M,P,S,I,Z,W,L,O,X;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){return .5*n(p)+.25*n(p*2.)+.125*n(p*4.)+.0625*n(p*8.);}
void main(){
float a=R.x/R.y,t=T,r=O;
vec2 u=gl_FragCoord.xy/R,p=(2.*gl_FragCoord.xy-R)/R.y,d=abs(p)-vec2(a-r,1.-r);
float e=clamp(r-length(max(d,0.))-min(max(d.x,d.y),0.),0.,1.);
vec2 q=p*S;
for(float j=2.;j<5.;j++)q+=.6*sin(q.yx*j*2.5+t*vec2(1.,-.7)+j*vec2(1.7,2.9))/j;
float v0=.5+.5*sin(length(q)*2.4-t*.4);
vec2 w=u*vec2(2.,1.)*2.;
float n1=fb(w+t*.5),n2=fb(w+n1+vec2(t,t*1.2)*.5),b=smoothstep(.2,1.,u.x);
float e2=abs(e-X),fo=X>0.?smoothstep(0.,X,e):1.;
float rim=smoothstep((mix(.15,.35,n2)*mix(1.,1.4,H)+K*.15)*W,0.,e2)*mix(.6,1.5,b)*fo;
float sp=smoothstep(.03,0.,abs(e-X-.12+n1*.08))*mix(.5,2.,b)*W;
float l=smoothstep(L,0.,length(p-Q)),k=smoothstep(L*2.5,0.,length(p-Q));
vec3 c=mix(mix(A,B,smoothstep(.65,0.,u.y)),C,smoothstep(.15,.95,v0)*l*I*mix(.6,1.,H))-(A-C)*rim*(.15+.6*k)+D*sp*.2*k;
c+=C*K*exp(-length(u-.5)*6.)*.6;
gl_FragColor=vec4(c,1.);}`;

const FONTS = `@font-face{font-family:"DM Sans Variable";font-style:normal;font-display:swap;font-weight:100 1000;src:url(https://cdn.21st.dev/assets/mirror/ca/ca72d2bcea8f4daa783dbdfa2d9b46068c3ce38168e05918fb867aa453b4f890.woff2) format("woff2-variations")}
@font-face{font-family:"DM Mono";font-style:normal;font-display:swap;font-weight:400;src:url(https://cdn.21st.dev/assets/mirror/e1/e1896b13b2b1bb112fac2f9571bd6c40e118746e77a4511edbf43fbb41bf3e1e.woff2) format("woff2")}
`;

const CSS = `
.ct-btn{--h:min(clamp(72px,calc(2.6vw + 48px),96px),calc((100vw - 36px) / 4.2));height:var(--h);padding:0 calc(var(--h) * .42) 0 8px;gap:14px;
background:rgba(255,255,255,0.08);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,0.22);
box-shadow:inset 0 1px rgba(255,255,255,0.22),0 14px 36px -14px rgba(0,0,0,0.75);
transition:background-color .25s ease,border-color .25s ease,transform .2s ease;-webkit-tap-highlight-color:transparent;user-select:none;touch-action:none}
.ct-btn:hover{background:rgba(255,255,255,0.13);border-color:rgba(255,255,255,0.34)}
.ct-btn:focus-visible{outline:2px solid #fff;outline-offset:3px}
.ct-btn>:not(.ct-fx){position:relative;z-index:2}
.ct-fx{display:none}
.ct-btn .ct-av{width:calc(var(--h) - 16px);height:calc(var(--h) - 16px);border:2px solid rgba(255,255,255,0.28);background:rgba(20,20,26,0.78);box-shadow:0 4px 14px rgba(0,0,0,0.45)}
.ct-btn .ct-lab{font:600 clamp(15px,calc(var(--h) * .23),22px)/1.2 "DM Sans Variable","DM Sans",ui-sans-serif,system-ui,sans-serif;letter-spacing:-.015em;color:#ffffff}
.ct-btn .ct-sub{font:400 clamp(11px,calc(var(--h) * .15),14px)/1.25 "DM Mono",ui-monospace,monospace;color:rgba(255,255,255,0.78)}
.ct-tile{position:absolute;overflow:hidden;border-radius:10px;background:transparent;border:1px solid rgba(255,255,255,0.08);backface-visibility:hidden}
.ct-tile img{display:block;width:100%;height:100%;object-fit:contain;padding:8%;background:transparent;pointer-events:none;user-select:none}
@keyframes ct-in{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}

@keyframes ct-chev-glide{0%,100%{transform:translateX(0);opacity:.45}50%{transform:translateX(5px);opacity:1}}
@keyframes ct-swipe-nudge{0%,100%{transform:translate3d(0,0,0)}25%{transform:translate3d(18px,0,0)}55%{transform:translate3d(6px,0,0)}78%{transform:translate3d(14px,0,0)}}
@keyframes ct-shimmer{0%{transform:translateX(-120%)}100%{transform:translateX(220%)}}
.ct-chev-1{animation:ct-chev-glide 1.35s ease-in-out infinite}
.ct-chev-2{animation:ct-chev-glide 1.35s ease-in-out .2s infinite}
.ct-chev-3{animation:ct-chev-glide 1.35s ease-in-out .4s infinite}
.ct-nudge{animation:ct-swipe-nudge .65s cubic-bezier(.22,1,.36,1)}
.ct-shimmer-bar{animation:ct-shimmer 2.8s ease-in-out infinite}`;

export function ClosingTiles({
  title = "Let’s build yours",
  ctaLabel = "Get it Now",
  ctaSub = "Swipe to Build your Shop Now",
  href = "#",
  onCtaClick,
  avatar,
  ctaIcon,
  tiles = CLOSING_TILES,
  speed = 1.3,
  boost = 2.5,
  rows = 10,
  fov = 47,
  fill = 0.9,
  background = "transparent",
  height = "100svh",
  className = "",
}: ClosingTilesProps) {
  const _uid = useId();
  const rootRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLAnchorElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const tileEls = useRef<(HTMLDivElement | null)[]>([]);
  const router = useRouter();
  const [lay, setLay] = useState<Layout | null>(null);
  const [focus, setFocus] = useState(-1);
  const [swipeProgress, setSwipeProgress] = useState(0);
  const [swiping, setSwiping] = useState(false);
  const [swipeHint, setSwipeHint] = useState(false);
  const swipeStartXRef = useRef(0);
  const swipeMaxRef = useRef(1);
  const swipeDidDragRef = useRef(false);
  const swipePointerIdRef = useRef<number | null>(null);

  const navigateCta = () => {
    if (onCtaClick) {
      onCtaClick();
      return;
    }
    if (href && href !== "#") {
      router.push(href);
    }
  };
  const live = useRef({ speed, boost, focus: -1, hot: false });
  live.current.speed = speed;
  live.current.boost = boost;
  live.current.focus = focus;
  void _uid;

  // Lay out the grid from the section size and where the copy sits.
  useEffect(() => {
    const root = rootRef.current;
    const copy = copyRef.current;
    if (!root || !copy || !tiles.length) return;
    const run = () => {
      const r = root.getBoundingClientRect();
      const c = copy.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const mg = r.width < 768 ? 32 / 3 : 16;
      const safe = { x0: c.left - cx - mg, y0: c.top - cy - mg, x1: c.right - cx + mg, y1: c.bottom - cy + mg };
      setLay(layout(r.width, r.height, safe, rows, fov, fill, tiles.length));
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(root);
    ro.observe(copy);
    return () => ro.disconnect();
  }, [rows, fov, fill, tiles.length]);

  // Turn the sphere: autoplay spin, drag with inertia, boost while the button is hovered.
  useEffect(() => {
    const field = fieldRef.current;
    if (!lay || !field) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let t = 0;
    let drag = 0;
    let vel = 0;
    let push = 0;
    let rate = reduce ? 1 : live.current.boost;
    let last = performance.now();
    let raf = 0;
    let down: { x: number; id: number; moved: boolean } | null = null;

    const frame = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      const target = live.current.hot ? live.current.boost : 1;
      rate += (target - rate) * (1 - Math.exp(-dt / (target > rate ? 0.23 : 1.17)));
      if (!reduce && live.current.focus < 0) t += dt * live.current.speed * rate;
      if (!down) {
        vel = reduce ? 0 : (vel + push) * 0.972;
        push *= 0.965;
        drag += vel * dt * 60;
      }
      for (let i = 0; i < lay.lat.length; i++) {
        const el = tileEls.current[i];
        if (!el) continue;
        let lon = (lay.lon[i] + 4 * RAD * t + drag) % TAU;
        if (lon < 0) lon += TAU;
        if (lon > Math.PI) lon -= TAU;
        const lat = lay.lat[i];
        const wsh = Math.abs(lon) > 1.45 ? 1 : wash(lay, lat, lon);
        if (wsh >= 0.995) {
          if (el.style.visibility !== "hidden") el.style.visibility = "hidden";
          continue;
        }
        el.style.visibility = "visible";
        el.style.opacity = (1 - wsh).toFixed(3);
        el.style.pointerEvents = wsh > 0.6 ? "none" : "auto";
        el.style.transform = `translateZ(${lay.F}px) rotateY(${-lon}rad) rotateX(${-lat}rad) translateZ(${-lay.F}px)`;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      down = { x: e.clientX, id: e.pointerId, moved: false };
      vel = push = 0;
    };
    const onMove = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      const dx = e.clientX - down.x;
      if (!down.moved && Math.abs(dx) < 4) return;
      if (!down.moved) {
        down.moved = true;
        field.setPointerCapture(e.pointerId);
        field.style.cursor = "grabbing";
      }
      down.x = e.clientX;
      drag += dx / lay.F;
      push += ((dx / lay.F) * 0.24 - push) * 0.36;
    };
    const onUp = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      const moved = down.moved;
      down = null;
      field.style.cursor = "";
      if (field.hasPointerCapture(e.pointerId)) field.releasePointerCapture(e.pointerId);
      if (!moved) {
        const hit = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest("[data-tile]");
        if (hit && field.contains(hit)) setFocus(Number((hit as HTMLElement).dataset.tile));
      }
    };
    field.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      cancelAnimationFrame(raf);
      field.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [lay]);

  useEffect(() => {
    if (focus < 0) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFocus(-1);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus]);

  // The button's WebGL hover light, ported from floo.design (mode 3, light palette).
  useEffect(() => {
    const el = btnRef.current, cv = fxRef.current;
    if (!el || !cv) return;
    const enter = () => (live.current.hot = true);
    const leave = () => (live.current.hot = false);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("focus", enter);
    el.addEventListener("blur", leave);
    const off = () => {
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("focus", enter);
      el.removeEventListener("blur", leave);
    };
    if (matchMedia("(prefers-reduced-motion: reduce), (hover: none)").matches) return off;
    const gl = cv.getContext("webgl", { antialias: false, depth: false, alpha: false });
    if (!gl) return off;
    const sh = (type: number, src: string) => {
      const x = gl.createShader(type)!;
      gl.shaderSource(x, src);
      gl.compileShader(x);
      return x;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}"));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FX_SHADER));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return off;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const U: Record<string, WebGLUniformLocation | null> = {};
    for (const c of "RQEABCDTHKMPSIZWLOX") U[c] = gl.getUniformLocation(prog, c);
    const cols = FX.colors.map((h) => [0, 2, 4].map((i) => parseInt(h.slice(1 + i, 3 + i), 16) / 255));
    const s = { t: Math.random() * 20, h: 0, k: 0, p: 0, x: 0, y: 0, tx: 0, ty: 0, ex: 0, ey: 0 };
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return [((e.clientX - r.left) / r.height) * 2 - r.width / r.height, 1 - ((e.clientY - r.top) / r.height) * 2];
    };
    const penter = (e: PointerEvent) => {
      [s.tx, s.ty] = at(e);
      if (s.p < 0.01) [s.ex, s.ey] = at(e);
    };
    const pmove = (e: PointerEvent) => ([s.tx, s.ty] = at(e));
    const pdown = () => (s.k = 1);
    el.addEventListener("pointerenter", penter);
    el.addEventListener("pointermove", pmove);
    el.addEventListener("pointerdown", pdown);
    let raf = 0, last = 0, on = false;
    const frame = (now: number) => {
      const o = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      const dpr = Math.min(devicePixelRatio || 1, window.innerWidth < 768 ? 1.35 : 2);
      const w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr);
      if (w && h) {
        const hot = el.matches(":hover, :focus-visible") ? 1 : 0;
        s.h += (hot - s.h) * (1 - Math.exp(-o * 8));
        s.k *= Math.exp(-o * 4);
        s.t += o * FX.speed * (1 + (FX.boost - 1) * s.h);
        if (!el.matches(":hover")) {
          s.tx = hot ? 0 : Math.sin(s.t * 0.6) * (w / h - 1) * 0.8;
          s.ty = hot ? 0 : Math.cos(s.t * 0.45) * 0.35;
          if (hot && s.p < 0.01) s.ex = s.ey = 0;
        }
        const f = 1 - Math.exp(-o * FX.follow);
        s.x += (s.tx - s.x) * f;
        s.y += (s.ty - s.y) * f;
        s.p = Math.min(1, Math.max(0, s.p + (hot ? o : -o * 1.6) / FX.fill));
        if (cv.width !== w || cv.height !== h) {
          cv.width = w;
          cv.height = h;
        }
        gl.viewport(0, 0, w, h);
        gl.uniform2f(U.R, w, h);
        gl.uniform2f(U.Q, s.x, s.y);
        gl.uniform2f(U.E, s.ex, s.ey);
        "ABCD".split("").forEach((c, m) => gl.uniform3f(U[c], cols[m][0], cols[m][1], cols[m][2]));
        const v = [s.t, s.h, s.k, 3, s.p * s.p * (3 - 2 * s.p), FX.scale, FX.intensity, 0, FX.rim, FX.lens, 1, 0];
        [..."THKMPSIZWLOX"].forEach((c, m) => gl.uniform1f(U[c], v[m]));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        el.classList.add("is-gl");
      }
      raf = on ? requestAnimationFrame(frame) : 0;
    };
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      if (on && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(el);
    return () => {
      on = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      off();
      el.removeEventListener("pointerenter", penter);
      el.removeEventListener("pointermove", pmove);
      el.removeEventListener("pointerdown", pdown);
      el.classList.remove("is-gl");
    };
  }, []);

  const focused = focus >= 0 && lay ? tiles[lay.img[focus]] : null;

  return (
    <section
      ref={rootRef}
      className={`relative flex min-h-[560px] w-full items-center justify-center overflow-hidden bg-transparent px-5 text-foreground ${className}`}
      style={{ height, background, fontFamily: '"DM Sans Variable","DM Sans",ui-sans-serif,system-ui,sans-serif' }}
    >
      <style>{FONTS + CSS}</style>

      <div
        ref={fieldRef}
        className="absolute inset-0 cursor-grab touch-pan-y select-none transition-opacity duration-700"
        style={{ perspective: lay ? `${lay.F}px` : undefined, opacity: lay ? 1 : 0, zIndex: focused ? 4 : 1 }}
        aria-hidden="true"
      >
        <div className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transformStyle: "preserve-3d" }}>
          {lay?.lat.map((_, i) => {
            const tile = tiles[lay.img[i]];
            return (
              <div
                key={i}
                ref={(el) => {
                  tileEls.current[i] = el;
                }}
                data-tile={i}
                className="ct-tile"
                style={{ width: lay.w, height: lay.h, left: -lay.w / 2, top: -lay.h / 2, visibility: "hidden", cursor: "pointer" }}
              >
                <img src={tile.src} alt="" draggable={false} decoding="async" />
              </div>
            );
          })}
        </div>
      </div>

      {/* Centered Store Preview Popup (opens in the middle, NOT a bottom sheet) */}
      {focused && (
        <div
          className="absolute inset-0 z-[5] flex cursor-zoom-out flex-col items-center justify-center gap-4 bg-black/75 p-6 backdrop-blur-[4px]"
          onClick={() => setFocus(-1)}
          role="dialog"
          aria-label={focused.title || "Store preview"}
        >
          <div
            className="flex w-[min(420px,88vw)] flex-col items-center gap-4 rounded-3xl border border-white/15 bg-zinc-950/90 p-5 text-center shadow-[0_30px_80px_-20px_rgba(0,0,0,.85)]"
            style={{ animation: "ct-in .35s cubic-bezier(.22,1,.36,1) both" }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={focused.src}
              alt={focused.title || ""}
              className="aspect-[4/3] w-full rounded-2xl bg-zinc-900/90 object-contain p-4 shadow-lg"
            />
            {(focused.title || focused.tag) && (
              <div className="space-y-1">
                {focused.title && <div className="text-lg font-semibold text-white">{focused.title}</div>}
                {focused.tag && (
                  <div className="text-xs tracking-[.02em] text-white/65" style={{ fontFamily: '"DM Mono",ui-monospace,monospace' }}>
                    {focused.tag}
                  </div>
                )}
              </div>
            )}
            <div className="flex w-full items-center justify-center gap-2.5 pt-1">
              {focused.href ? (
                <Link
                  href={focused.href}
                  onClick={() => setFocus(-1)}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-5 text-sm font-semibold text-zinc-950 shadow-sm transition-transform active:scale-95 hover:bg-white/90"
                >
                  <span>{focused.actionLabel || "View full profile"}</span>
                  <ArrowUpRight className="size-4" />
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => setFocus(-1)}
                className="inline-flex h-10 items-center justify-center rounded-full border border-white/20 px-4 text-xs font-medium text-white/80 transition-colors hover:bg-white/10"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        ref={copyRef}
        className="relative z-[3] flex flex-col items-center gap-6 text-center transition-opacity duration-300"
        style={{ opacity: focused ? 0 : 1, pointerEvents: focused ? "none" : undefined }}
      >
        <h2 className="m-0 text-[clamp(20px,calc(.6vw+15px),26px)] font-semibold leading-[1.38] tracking-[-0.015em] text-foreground drop-shadow-xs">{title}</h2>
        <a
          ref={btnRef}
          href={href}
          role="slider"
          aria-label={ctaSub}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(swipeProgress * 100)}
          onPointerDown={(e) => {
            const el = btnRef.current;
            if (!el) return;
            const rect = el.getBoundingClientRect();
            const avSize = Math.max(48, rect.height - 16);
            swipeMaxRef.current = Math.max(1, rect.width - avSize - 16);
            swipeStartXRef.current = e.clientX;
            swipeDidDragRef.current = false;
            swipePointerIdRef.current = e.pointerId;
            try {
              el.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            setSwiping(true);
          }}
          onPointerMove={(e) => {
            if (!swiping || swipePointerIdRef.current !== e.pointerId) return;
            const dx = Math.max(0, e.clientX - swipeStartXRef.current);
            if (dx > 8) swipeDidDragRef.current = true;
            setSwipeProgress(Math.min(1, dx / swipeMaxRef.current));
          }}
          onPointerUp={(e) => {
            if (!swiping || swipePointerIdRef.current !== e.pointerId) return;
            const el = btnRef.current;
            try {
              if (el?.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            swipePointerIdRef.current = null;
            setSwiping(false);
            if (swipeProgress >= 0.65) {
              setSwipeProgress(1);
              navigateCta();
              window.setTimeout(() => setSwipeProgress(0), 400);
            } else {
              setSwipeProgress(0);
            }
          }}
          onPointerCancel={() => {
            swipePointerIdRef.current = null;
            setSwiping(false);
            setSwipeProgress(0);
          }}
          onClick={(e) => {
            e.preventDefault();
            // Strictly swipe-only: clicking does NOT trigger navigation; nudge thumb to show swipe gesture.
            if (!swipeDidDragRef.current) {
              setSwipeHint(true);
              window.setTimeout(() => setSwipeHint(false), 680);
            }
          }}
          className="ct-btn relative isolate inline-flex cursor-grab items-center overflow-hidden rounded-full no-underline active:cursor-grabbing"
        >
          <canvas ref={fxRef} className="ct-fx" aria-hidden="true" />
          {/* Animated swipe fill progress trail */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 rounded-full bg-gradient-to-r from-emerald-500/35 via-primary/40 to-emerald-400/50"
            style={{
              width: `${Math.max(0, Math.min(100, Math.round(swipeProgress * 100)))}%`,
              opacity: swipeProgress > 0.02 ? 1 : 0,
              transition: swiping ? "opacity 120ms ease" : "width 280ms cubic-bezier(0.22,1,0.36,1), opacity 220ms ease",
            }}
          />
          {/* Subtle animated shimmer sweep inviting horizontal swipe */}
          {!swiping && swipeProgress === 0 ? (
            <span
              aria-hidden="true"
              className="ct-shimmer-bar pointer-events-none absolute inset-y-0 left-0 z-10 w-1/3 bg-gradient-to-r from-transparent via-white/18 to-transparent"
            />
          ) : null}
          <span
            className={`ct-av relative z-20 grid flex-none place-items-center overflow-hidden rounded-full ${swipeHint ? "ct-nudge" : ""}`}
            style={{
              transform: `translate3d(${Math.round(swipeProgress * swipeMaxRef.current)}px, 0, 0) scale(${swiping ? 1.06 : 1})`,
              transition: swiping ? "transform 0ms linear" : "transform 280ms cubic-bezier(0.22,1,0.36,1)",
            }}
            aria-hidden="true"
          >
            {typeof avatar === "string" && avatar.trim() ? (
              <img src={avatar} alt="" className="size-full object-contain p-1.5" />
            ) : avatar ? (
              avatar
            ) : (
              <Store className="size-6 text-white" />
            )}
          </span>
          <span
            className="grid justify-items-start gap-[calc(var(--h)*.05)] text-left transition-opacity duration-150"
            style={{ opacity: Math.max(0.2, 1 - swipeProgress * 1.1) }}
          >
            <span className="ct-lab inline-flex items-center gap-2 whitespace-nowrap">
              {ctaLabel}
              {ctaIcon ?? <ArrowUpRight className="size-[0.95em] shrink-0" />}
            </span>
            <span className="ct-sub inline-flex items-center gap-1 whitespace-nowrap">
              <span>{ctaSub}</span>
              <span className="inline-flex items-center -space-x-1.5">
                <ChevronRight className="ct-chev-1 h-3.5 w-3.5" />
                <ChevronRight className="ct-chev-2 h-3.5 w-3.5" />
                <ChevronRight className="ct-chev-3 h-3.5 w-3.5" />
              </span>
            </span>
          </span>
        </a>
      </div>
    </section>
  );
}

export default ClosingTiles;
