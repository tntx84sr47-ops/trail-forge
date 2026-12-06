// Independent quality rubric; no DOM or game dependencies.
export const qualityCriteria = [
  {id:'terrain',ru:'Рельеф и материалы земли',en:'Terrain and ground materials'},
  {id:'vegetation',ru:'Разнообразие и естественность растительности',en:'Vegetation diversity and natural appearance'},
  {id:'light',ru:'Освещение, тени и атмосфера',en:'Lighting, shadows and atmosphere'},
  {id:'water',ru:'Вода и береговая линия',en:'Water and shorelines'},
  {id:'characters',ru:'Персонажи, лица и одежда',en:'Characters, faces and clothing'},
  {id:'animation',ru:'Движения и анимации',en:'Motion and animation'},
  {id:'buildings',ru:'Архитектура и масштаб построек',en:'Architecture and building scale'},
  {id:'audio',ru:'Реалистичность звуков',en:'Audio realism'},
  {id:'interface',ru:'Удобство и читаемость интерфейса',en:'Interface usability and legibility'},
  {id:'world',ru:'Живой мир и разнообразие событий',en:'World life and event variety'},
  {id:'gameplay',ru:'Глубина и удовольствие от игры',en:'Gameplay depth and enjoyment'},
  {id:'cohesion',ru:'Целостность художественного стиля',en:'Art direction cohesion'},
] as const;
export type QualityId = typeof qualityCriteria[number]['id'];
export type QualityRating = 1 | 2 | 3 | 4 | 5;
export type QualityObservation = {rating: QualityRating; evidence: string};
export type QualityReview = Partial<Record<QualityId,QualityObservation>>;
export function summarizeQuality(review: QualityReview) {
  const values = qualityCriteria.flatMap(({id})=>{
    const o=review[id];
    return o && Number.isInteger(o.rating) && o.rating>=1 && o.rating<=5 && typeof o.evidence==='string' && o.evidence.trim() ? [{id,rating:o.rating}] : [];
  });
  const count=values.length;
  return {count,total:qualityCriteria.length,average:count?values.reduce((sum,x)=>sum+x.rating,0)/count:null,
    critical:values.filter(x=>x.rating<=2).map(x=>x.id),
    missing:qualityCriteria.filter(x=>!values.some(v=>v.id===x.id)).map(x=>x.id),
    // No average can conceal a critical defect; this is a provisional slice gate,
    // never a claim of AAA equivalence or a substitute for technical acceptance.
    sliceGate:count===qualityCriteria.length && values.every(x=>x.rating>=3) && values.reduce((sum,x)=>sum+x.rating,0)/count>=4};
}
