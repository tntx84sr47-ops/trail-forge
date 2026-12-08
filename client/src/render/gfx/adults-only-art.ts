/** Icon-only toddler plate for the existing adults-only refusal toast.
 * This is presentation only; it never changes the server's refusal or the leave timer.
 */
import {loadBook} from '../../start/profiles';
import {localToast} from '../../ui/panels/text';
import {artIcon} from './ui-art-icons';
export function activeToddler():boolean{
 try{const book=loadBook(localStorage);return book.list.some(p=>p.id===book.active&&p.kind==='toddler');}
 catch{return false;}
}
export function shieldMarkup(){return artIcon('shield',48);}
export function adultsOnlyArtToast(text:string,ms?:number):void{
 localToast(text,ms);
 if(!activeToddler())return;
 const el=document.getElementById('pn-toast');if(!el)return;
 const span=document.createElement('span');
 span.setAttribute('role','img');span.setAttribute('aria-label',text);
 span.style.cssText='display:inline-flex;align-items:center;justify-content:center;min-width:48px;min-height:48px';
 span.innerHTML=shieldMarkup();el.replaceChildren(span);
}
