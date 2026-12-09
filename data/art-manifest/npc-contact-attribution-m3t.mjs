// Discrete channel ablation: presence under one channel is not a physical cause certificate.
export function attributeContacts(mesh,weights,scan,classify,transverse){
 const full=scan(mesh,weights,classify,transverse),lid=scan(mesh,[weights[0],weights[1],0],classify,transverse),jaw=scan(mesh,[0,0,weights[2]],classify,transverse);
 const counts={lidOnly:0,jawOnly:0,both:0,combinedOnly:0},witness={};
 for(const [id,category] of full.pairs){if(category==='degeneratePairs')continue;const l=lid.pairs.get(id)===category,j=jaw.pairs.get(id)===category;const k=l&&j?'both':l?'lidOnly':j?'jawOnly':'combinedOnly';counts[k]++;(witness[k]??=[]);if(witness[k].length<3)witness[k].push(id);}
 return {weights,counts,witness,tests:full.tested+lid.tested+jaw.tested};
}
