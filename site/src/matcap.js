// Liquid metal, painted once into a small matcap (the lit sphere a MeshMatcapMaterial samples by
// surface normal): a body gradient, a faint iridescent band near the rim, a floor bounce, a key
// highlight and a rim light. No environment map and no lights to compute, so it is cheap to
// compile and to draw. Used by the work item on the model and by the 3D pointer.

import { CanvasTexture, SRGBColorSpace } from 'three';

export function metalMatcap(dark) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const radial = (x, y, r0, r1, stops) => {
    const gr = g.createRadialGradient(x, y, r0, x, y, r1);
    for (const [at, col] of stops) gr.addColorStop(at, col);
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  };
  radial(54, 48, 2, 70, dark
    ? [[0, '#626874'], [0.5, '#2b2f36'], [1, '#0c0e11']]
    : [[0, '#ffffff'], [0.5, '#d3d8e0'], [1, '#868d99']]);
  if (g.createConicGradient) {
    const hue = g.createConicGradient(-0.6, 64, 64);
    ['#58c7d8', '#8f7bf0', '#f0a36b', '#7fd6a0', '#58c7d8'].forEach((col, i) => hue.addColorStop(i / 4, col));
    g.save();
    g.globalAlpha = dark ? 0.22 : 0.3;
    g.filter = 'blur(3px)';
    g.lineWidth = 14;
    g.strokeStyle = hue;
    g.beginPath();
    g.arc(64, 64, 52, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
  radial(64, 112, 0, 40, [[0, dark ? 'rgba(150,160,178,0.35)' : 'rgba(255,255,255,0.5)'], [1, 'rgba(0,0,0,0)']]);
  radial(44, 38, 0, 24, [[0, 'rgba(255,255,255,0.95)'], [0.45, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
  radial(64, 64, 50, 64, [[0, 'rgba(255,255,255,0)'], [1, dark ? 'rgba(190,200,220,0.5)' : 'rgba(70,76,88,0.45)']]);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}
