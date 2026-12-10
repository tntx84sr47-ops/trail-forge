// Composition downstream of existing desired streaming planner.
// Actual resident set is the source of truth for transitions and shadow ownership.
import {incrementalAdmission} from "./m35-litter-incremental-admission.mjs";
import {planFadeBudget} from "./m35-litter-streaming.mjs";
import {planShadowOwners} from "./m35-litter-shadow-budget.mjs";
export function composeResidentLitter(desired,anchors,{cap,shadowCap,nowMs,previous=null,rate=480,burst=16,durationMs=180,maxGhosts=24,maxOwners=32,priority=null,maxPriorityWaitMs=250}={}){
 if(!Number.isSafeInteger(cap)||cap<0||desired.triangles>cap||!Number.isSafeInteger(shadowCap)||shadowCap<0)throw Error("resident budget");
 const admission=incrementalAdmission(desired,anchors,{previous:previous?.admission,nowMs,rate,burst,priority,maxPriorityWaitMs});
 // The fade planner derives changes only from objects that were actually resident.
 const fade=planFadeBudget(admission,anchors,{cap,previous:previous?.fade,nowMs,durationMs,maxGhosts});
 const shadow=planShadowOwners(admission,fade,anchors,{cap:shadowCap,previous:previous?.shadow,maxOwners});
 return {admission,fade,shadow};
}
