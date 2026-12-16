/* PLASS Restaurant media library — live Drive folder browsing. */
(() => {
'use strict';
const KEY = "AIzaSyB_5iIYNSE_L2Px30wCWXcxBnab06_MHv4";
const ROOT = '1jIKZjDOnRcRdcDmBKKhfBrLQw5vxJaN9';
const FOLDER = 'application/vnd.google-apps.folder';
const API = 'https://www.googleapis.com/drive/v3/files';
const sort = new Intl.Collator('en', {numeric:true,sensitivity:'base'});
let session = 0, current = null, expanded = null;
const el = (tag, text, cls) => {
  const n=document.createElement(tag); if(text!==undefined)n.textContent=text;
  if(cls)n.className=cls; return n;
};
function button(text, onClick, cls) {const b=el('button',text,cls);b.type='button';b.onclick=onClick;return b}
const fileOrder=(a,b)=>sort.compare(a.name,b.name)||a.id.localeCompare(b.id);
const typeMatch=(f,kind)=>kind==='images'?(f.mimeType?.startsWith('image/')||/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name)):(f.mimeType?.startsWith('video/')||/\.(mp4|webm|mov|m4v|avi|mkv)$/i.test(f.name));
async function list(folder, signal){
  let token,files=[];
  do {
    const q=new URLSearchParams({key:KEY,q:"'"+folder.id+"' in parents and trashed = false",pageSize:'1000',fields:'nextPageToken,files(id,name,mimeType,resourceKey,modifiedTime)',orderBy:'name'});
    if(token)q.set('pageToken',token);
    const headers=folder.resourceKey?{'X-Goog-Drive-Resource-Keys':folder.id+'/'+folder.resourceKey}:{};
    let r;
    for(let attempt=0;attempt<3;attempt++){
      r=await fetch(API+'?'+q,{cache:'no-store',headers,signal});
      if(r.ok||![429,500,502,503,504].includes(r.status))break;
      await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
    }
    if(!r.ok)throw Error('Google Drive could not list this folder (HTTP '+r.status+'). Check its sharing settings and try again.');
    const data=await r.json();files.push(...(data.files||[]));token=data.nextPageToken;
  } while(token);
  return [...new Map(files.map(f=>[f.id,f])).values()].sort(fileOrder);
}
const keyQuery=f=>f.resourceKey?'&resourcekey='+encodeURIComponent(f.resourceKey):'';
const media=f=>API+'/'+encodeURIComponent(f.id)+'?alt=media&key='+encodeURIComponent(KEY)+keyQuery(f)+(f.modifiedTime?'&v='+encodeURIComponent(f.modifiedTime):'');
const download=f=>'https://drive.google.com/uc?export=download&id='+encodeURIComponent(f.id)+keyQuery(f);
const preview=f=>'https://drive.google.com/file/d/'+encodeURIComponent(f.id)+'/preview'+(f.resourceKey?'?resourcekey='+encodeURIComponent(f.resourceKey):'');
function closeFull(){
  const stage=expanded; expanded=null;
  if(!stage)return;
  stage.classList.remove('rm-expanded');
  document.body.classList.remove('rm-viewing');
  stage.querySelector('.rm-exit')?.setAttribute('hidden','');
  try{screen.orientation?.unlock?.()}catch{}
  if(document.fullscreenElement===stage)document.exitFullscreen?.().catch(()=>{});
}
document.addEventListener('fullscreenchange',()=>{if(expanded&&!document.fullscreenElement&&expanded.dataset.native==='yes')closeFull()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&expanded)closeFull()});
function dispose(){
  session++;
  current?.controller?.abort();
  if(current?.host)current.host.querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load()});
  closeFull();current=null;
}
async function full(stage){
  if(expanded===stage){closeFull();return}
  expanded=stage;stage.dataset.native='no';stage.classList.add('rm-expanded');document.body.classList.add('rm-viewing');
  stage.querySelector('.rm-exit').hidden=false;
  try{if(stage.requestFullscreen){await stage.requestFullscreen();if(expanded===stage)stage.dataset.native='yes'}}catch{}
  if(expanded===stage)try{await screen.orientation?.lock?.('landscape')}catch{}
}
function start(kind,host){
  dispose();
  current={kind,host,stack:[],files:[],index:0,controller:null};
  openRoot();
}
const title=()=>current.kind==='images'?'Image Reports':'Video Reports';
const unit=()=>current.kind==='images'?'image':'video';
function top(){
  const h=current.host; h.querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load()}); h.replaceChildren(el('h1',title()));
  return h;
}
function cancelRequest(){current.controller?.abort();current.controller=new AbortController();return current.controller.signal}
function valid(id){return current&&session===id}
function status(text,action){
  const h=top();h.append(el('p',text,'muted'));
  if(action)h.append(button('Refresh folders',action));
}
async function openRoot(){
  if(!current)return; const run=++session,signal=cancelRequest();
  current.stack=[];status('Checking Google Drive…');
  try{
    const all=await list({id:ROOT},signal);if(!valid(run))return;
    const target=all.find(f=>f.mimeType===FOLDER&&f.name.trim().toLowerCase()==='output '+current.kind);
    if(!target){status('The '+title().toLowerCase()+' folder is not available yet. Refresh after Google Drive finishes syncing.',openRoot);return}
    openFolder([target]);
  }catch(e){if(valid(run)&&e.name!=='AbortError')status(e.message,openRoot)}
}
async function openFolder(stack){
  if(!current)return;
  closeFull();const run=++session, signal=cancelRequest();current.stack=stack;
  const h=top();folderBar(h,stack);h.append(el('p','Loading folder…','muted'));
  try{
    const items=await list(stack.at(-1),signal);if(!valid(run))return;
    current.items=items;current.files=items.filter(f=>f.mimeType!==FOLDER&&typeMatch(f,current.kind));current.index=0;
    if(current.files.length&&!items.some(f=>f.mimeType===FOLDER))showItem();
    else showTOC();
  }catch(e){if(valid(run)&&e.name!=='AbortError'){const h=top();folderBar(h,stack);h.append(el('p',e.message,'notice'))}}
}
function folderBar(h,stack){
  const bar=el('div',undefined,'row rm-folderbar');
  if(stack.length>1)bar.append(button('‹ Back',()=>openFolder(stack.slice(0,-1))));
  if(stack.length>1)bar.append(button('Table of Contents',openRoot));bar.append(button('Refresh folders',stack.length===1?openRoot:()=>openFolder(stack)));
  h.append(bar);
  if(stack.length>1)h.append(el('h2',stack.slice(1).map(x=>x.name).join(' / '),'rm-path'));
}
function showTOC(){
  if(!current)return;
  closeFull();const {stack,items,files}=current;
  const h=top();folderBar(h,stack);
  const folders=items.filter(f=>f.mimeType===FOLDER);
  const rows=el('div',undefined,'rm-toc');
  for(const folder of folders){
    const b=button(undefined,()=>openFolder([...stack,folder]),'rm-folder');
    b.append(el('span',folder.name),el('span','›','rm-arrow'));rows.append(b);
  }
  if(files.length){
    const b=button(undefined,()=>{current.index=0;showItem()},'rm-folder');
    b.append(el('span','View '+files.length.toLocaleString()+' '+unit()+(files.length===1?'':'s')),el('span','›','rm-arrow'));rows.append(b);
  }
  if(!folders.length&&!files.length)h.append(el('p','No '+unit()+' files yet. Refresh after the upload finishes.','muted'));
  else h.append(rows);
}
function showItem(){
  if(!current?.files.length)return;
  closeFull();const {files,index,stack}=current,f=files[index],kind=current.kind;
  const h=top();
  if(current.items.some(f=>f.mimeType===FOLDER)){
    const nav=el('div',undefined,'row rm-folderbar');
    nav.append(button('‹ Folder contents',showTOC),button('Table of Contents',openRoot),button('Refresh folders',()=>openFolder(stack)));h.append(nav);
    if(stack.length>1)h.append(el('h2',stack.slice(1).map(x=>x.name).join(' / '),'rm-path'));
  }else folderBar(h,stack);
  const pager=el('div',undefined,'rm-pager');
  const move=n=>{if(!current)return;current.index=Math.max(0,Math.min(files.length-1,n));showItem()};
  for(const [label,n,disabled] of [['First',0,index===0],['Previous',index-1,index===0],['Next',index+1,index===files.length-1],['Last',files.length-1,index===files.length-1]]){
    const b=button(label,()=>move(n));b.disabled=disabled;pager.append(b);
  }
  h.append(el('p',(index+1).toLocaleString()+' / '+files.length.toLocaleString(),'rm-count'),pager);
  const form=el('form',undefined,'rm-jump'),input=el('input');
  input.type='number';input.min='1';input.max=String(files.length);input.step='1';input.required=true;input.value=String(index+1);input.setAttribute('aria-label','Go to '+unit()+' number');
  const go=el('button','Go to');go.type='submit';
  form.append(input,go);form.onsubmit=e=>{e.preventDefault();if(input.reportValidity())move(Number(input.value)-1)};h.append(form);
  const stage=el('div',undefined,'rm-stage');
  const exit=button('Exit full screen',closeFull,'rm-exit');exit.hidden=true;
  let mediaNode;
  if(kind==='images'){
    const img=el('img');img.alt=f.name;img.decoding='async';img.src=media(f);
    img.onerror=()=>{if(img.dataset.fallback)return;img.dataset.fallback='1';img.src='https://drive.google.com/thumbnail?id='+encodeURIComponent(f.id)+'&sz=w1920'+keyQuery(f)};
    mediaNode=img;
  }else{
    const video=el('video');video.controls=true;video.preload='metadata';video.playsInline=true;video.src=media(f);
    video.onerror=()=>{if(!video.isConnected)return;const iframe=el('iframe');iframe.title=f.name;iframe.src=preview(f);iframe.allowFullscreen=true;iframe.allow='autoplay; fullscreen';video.replaceWith(iframe)};
    mediaNode=video;
  }
  stage.append(mediaNode,exit);h.append(stage,el('p',f.name,'rm-filename'));
  const actions=el('div',undefined,'rm-actions');
  actions.append(button('Full Screen Landscape',()=>full(stage),'primary'));
  const link=el('a','Download this '+unit());link.href=download(f);link.target='_blank';link.rel='noopener noreferrer';actions.append(link);
  h.append(actions);

}
window.restaurantMedia={start,dispose};
})();
