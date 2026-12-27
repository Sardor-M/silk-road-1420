import { uniform, vec3 } from 'three/tsl';

/** Colours for the cloths of the camel and for the carpet: how far the reds are turned round the wheel, and how deep they are. */
export const DYES = [
  { id: 'madder', price: 0, swatch: '#a32a22', name: { en: 'Madder red', uz: 'Roʻyan qizili' }, turn: 0 },
  { id: 'saffron', price: 40, swatch: '#c98a1c', name: { en: 'Saffron', uz: 'Zaʼfaron' }, turn: 0.105 },
  { id: 'pistachio', price: 40, swatch: '#5d8f35', name: { en: 'Pistachio', uz: 'Pista rangi' }, turn: 0.25 },
  { id: 'turquoise', price: 70, swatch: '#1f8f93', name: { en: 'Turquoise', uz: 'Firuza' }, turn: 0.49 },
  { id: 'indigo', price: 70, swatch: '#2f4fae', name: { en: 'Indigo', uz: 'Nil rangi' }, turn: 0.62 },
  { id: 'violet', price: 110, swatch: '#7b3a96', name: { en: 'Violet', uz: 'Binafsha' }, turn: 0.79 },
];
const TAU = Math.PI * 2;

/** Lets the colours of a material be turned round the wheel. Returns a function that takes the id of a dye. */
export function dyeable(materials) {
  const cos = uniform(1),
    sin = uniform(0),
    third = vec3(1 / 3),
    axis = vec3(1 / Math.sqrt(3));
  for (const m of materials) {
    const c = m.colorNode.rgb.toVar(),
      around = axis.cross(c),
      grey = c.dot(third);
    const turned = c.mul(cos).add(around.mul(sin)).add(vec3(grey).mul(cos.oneMinus()));
    m.colorNode = turned.max(0);
    m.needsUpdate = true;
  }
  return (id) => {
    const angle = (DYES.find((d) => d.id === id) ?? DYES[0]).turn * TAU;
    cos.value = Math.cos(angle);
    sin.value = Math.sin(angle);
  };
}
