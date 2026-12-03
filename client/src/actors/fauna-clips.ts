export type ClipGait='idle'|'walk'|'trot'|'gallop';
/** Exact clip names are deliberately not assumed. Exclude all aggressive/hurt clips. */
export function selectClipNames(names:readonly string[]):Record<ClipGait,string|undefined>{
  const safe=names.filter(n=>!/attack|death|dead|hurt|hit|bite|fight|roar/i.test(n));
  const find=(re:RegExp)=>safe.find(n=>re.test(n));
  const idle=find(/idle|stand|rest|breath/i),walk=find(/walk|amble/i),trot=find(/trot|jog|run/i),gallop=find(/gallop|sprint|run/i);
  return {idle,walk,trot:trot??walk,gallop:gallop??trot??walk};
}
