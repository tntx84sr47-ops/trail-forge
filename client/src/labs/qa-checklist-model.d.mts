export type QaStatus='todo'|'pass'|'fail'|'na';
export interface QaIssue{title:string;actual:string;expected:string;steps:string;severity:'low'|'medium'|'high'|'blocker'}
export interface QaData{checks:Record<string,QaStatus>;unexpected:QaIssue[];notes:string}
export interface QaMeta{build:string;platform:string;viewport:string;quality:string}
export const QA_ITEMS: readonly (readonly [string,string,string,string])[];
export const QA_STATUSES: readonly QaStatus[];
export function normalizeQa(raw:unknown): QaData;
export function qaSummary(state:unknown): {pass:number;fail:number;na:number;todo:number;total:number;checked:number};
export function qaReport(state:unknown,meta:QaMeta): {schema:string;time:string;build:string;platform:string;viewport:string;quality:string;summary:ReturnType<typeof qaSummary>;checks:Array<{id:string;group:string;expectation:string;en:string;status:QaStatus}>;unexpected:QaIssue[];notes:string};
export function qaMarkdown(report:ReturnType<typeof qaReport>):string;
