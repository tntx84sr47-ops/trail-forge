// M4e refinement: narrow outer corner and a posterior rim return.
// Dependencies injected to preserve the previous separately tested implementations.
export function refineRim(pose,baseCount,weights,cornerLift,addRimLining){
 return addRimLining(cornerLift(pose,baseCount,{weights,lift:.004,width:3}),baseCount,{depth:.00065,returnY:0});
}
