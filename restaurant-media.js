/* PLASS Restaurant media library — live Drive folder browsing. */
(() => {
'use strict';
const KEY = "AIzaSyB_5iIYNSE_L2Px30wCWXcxBnab06_MHv4";
const ROOT = '1jIKZjDOnRcRdcDmBKKhfBrLQw5vxJaN9';
const FOLDER = 'application/vnd.google-apps.folder';
const REPORT_SHEET = '1vEcly_XIKNPRcivFVeBgopVcBxtU36iQhoe6BIXIlWM';
const DEFAULT_REPORTS = {"image":[["Annual Financial Report","Annual Financial Reports","Year-by-year financial statements and operating results."],["menu items","Menu Item Performance","Monthly sales and performance reports for individual menu items."],["payroll","Employee Payroll & Earnings","Employee-level payroll records and earnings over time."],["receipts","Customer Receipts","Itemized customer transactions, including sales, taxes and tips."]],"video":[["menu items","Menu Item Performance Videos","Animated reports showing individual menu item performance over time."],["payroll","Employee Payroll & Earnings Videos","Chronological video reports of individual employees' payroll and earnings."],["receipts","Customer Receipt Videos","Chronological video presentations of itemized customer receipts."]]};
const PDF_REPORTS = [
  ['Annual Financial Report','Annual Financial Reports','Year-by-year financial statements and operating results, including revenue, expenses and profitability.'],
  ['Annual Tax Preparation','Annual Tax Preparation Reports','Annual simulated business tax records and supporting accounting summaries.'],
  ['Employee Schedule Crew Groups','Employee Scheduling & Crew Assignments','Historical employee work schedules organized by crew groups, workdays and shift assignments.'],
  ['receipts','Customer Receipt Archive','Itemized customer transactions and their associated sales, taxes and tips.'],
  ['payroll','Employee Payroll & Earnings','Historical employee payroll and earnings records.'],
  ['menu items','Menu Item Performance','Historical sales and performance reports for menu items.'],
  ['Annual Loan','Annual Loan Reports','Historical loan activity and repayment records.'],
  ['Annual Asset','Annual Asset Reports','Historical asset ownership and replacement records.']
];
const reportKey=s=>String(s||'').trim().replace(/\s*\/\s*/g,'/').toLowerCase();
const titleCase=s=>s===s.toLowerCase()?s.replace(/(^|\s)[a-z]/g,c=>c.toUpperCase()):s;
function descriptionMap(rows){
  const map=new Map();
  for(const row of rows||[]){
    if(!row?.[0]||reportKey(row[0])==='folder name')continue;
    map.set(reportKey(row[0]),{title:String(row[1]||'').trim(),description:String(row[2]||'').trim()});
  }
  return map;
}
let reportCallback=0;
function gvizReports(tab){
  return new Promise((resolve,reject)=>{
    const name='plassReportRows'+(++reportCallback);
    const script=document.createElement('script');
    let timer;
    const finish=(error,value)=>{clearTimeout(timer);script.remove();delete window[name];error?reject(error):resolve(value)};
    window[name]=data=>{if(data?.status!=='ok'||!data.table)return finish(Error('Report sheet unavailable'));finish(null,(data.table.rows||[]).map(row=>(row.c||[]).map(cell=>cell?.v??'')))};
    script.onerror=()=>finish(Error('Report sheet unavailable'));
    script.src='https://docs.google.com/spreadsheets/d/'+REPORT_SHEET+'/gviz/tq?'+new URLSearchParams({sheet:tab,headers:'1',range:'A:C',tqx:'out:json;responseHandler:'+name,t:Date.now().toString()});
    timer=setTimeout(()=>finish(Error('Report sheet timed out')),4000);
    document.head.append(script);
  });
}
async function loadDescriptions(kind){
  if(kind==='pdfs')return descriptionMap(PDF_REPORTS);
  const tab=kind==='images'?'image':'video';
  try{return descriptionMap(await gvizReports(tab))}
  catch{return descriptionMap(DEFAULT_REPORTS[tab])}
}
function folderDescription(stack){
  const folder=stack.at(-1);
  const path=stack.slice(1).map(f=>f.name).join('/');
  const entry=current.descriptions?.get(reportKey(path))||current.descriptions?.get(reportKey(folder.name));
  return folder.virtualPDF?pdfInfo(folder.virtualPDF,stack.slice(0,-1)):{title:entry?.title||titleCase(folder.name),description:entry?.description||''};
}
function folderPath(stack){return stack.slice(1).map((_,i)=>folderDescription(stack.slice(0,i+2)).title).join(' / ')}

const API = 'https://www.googleapis.com/drive/v3/files';
const sort = new Intl.Collator('en', {numeric:true,sensitivity:'base'});
let session = 0, current = null, expanded = null;
const el = (tag, text, cls) => {
  const n=document.createElement(tag); if(text!==undefined)n.textContent=text;
  if(cls)n.className=cls; return n;
};
function button(text, onClick, cls) {const b=el('button',text,cls);b.type='button';b.onclick=onClick;return b}
const fileOrder=(a,b)=>sort.compare(a.name,b.name)||a.id.localeCompare(b.id);
const typeMatch=(f,kind)=>kind==='pdfs'?(f.mimeType==='application/pdf'||/\.pdf$/i.test(f.name)):kind==='images'?(f.mimeType?.startsWith('image/')||/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name)):(f.mimeType?.startsWith('video/')||/\.(mp4|webm|mov|m4v|avi|mkv)$/i.test(f.name));
async function list(folder, signal){
  let token,files=[];
  do {
    const q=new URLSearchParams({key:KEY,q:"'"+folder.id+"' in parents and trashed = false",pageSize:'1000',fields:'nextPageToken,files(id,name,mimeType,resourceKey,modifiedTime,size)',orderBy:'name'});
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
  if(stage.classList.contains('rm-pdf-stage'))stage.remove();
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
  if(kind==='lectures')showLectures();else openRoot();
}
const title=()=>current.kind==='lectures'?'App Tutorial':current.kind==='pdfs'?'PDF Reports':current.kind==='images'?'Image Reports':'Video Reports';
const unit=()=>current.kind==='pdfs'?'PDF':current.kind==='images'?'image':'video';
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
    const [all,descriptions]=await Promise.all([list({id:ROOT},signal),loadDescriptions(current.kind)]);if(!valid(run))return;
    current.descriptions=descriptions;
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
    const leaf=stack.at(-1);
    const items=leaf.virtualPDF?[leaf.virtualPDF]:await list(leaf,signal);if(!valid(run))return;
    current.items=items;current.files=items.filter(f=>f.mimeType!==FOLDER&&typeMatch(f,current.kind));current.index=0;
    if(current.kind==='pdfs')showPDFs();
    else if(current.files.length&&!items.some(f=>f.mimeType===FOLDER))showItem();
    else showTOC();
  }catch(e){if(valid(run)&&e.name!=='AbortError'){const h=top();folderBar(h,stack);h.append(el('p',e.message,'notice'))}}
}
function folderBar(h,stack){
  const bar=el('div',undefined,'row rm-folderbar');
  if(stack.length>1)bar.append(button('‹ Back',()=>openFolder(stack.slice(0,-1))));
  if(stack.length>1)bar.append(button('Table of Contents',openRoot));bar.append(button('Refresh folders',stack.length===1?openRoot:()=>openFolder(stack)));
  h.append(bar);
  if(stack.length>1)h.append(el('h2',folderPath(stack),'rm-path'));
}
function showTOC(){
  if(!current)return;
  closeFull();const {stack,items,files}=current;
  const h=top();folderBar(h,stack);
  const folders=items.filter(f=>f.mimeType===FOLDER);
  const rows=el('div',undefined,'rm-toc');
  for(const folder of folders){
    const b=button(undefined,()=>openFolder([...stack,folder]),'rm-folder');
    const info=folderDescription([...stack,folder]),copy=el('div',undefined,'rm-folder-copy');
    copy.append(el('strong',info.title));if(info.description)copy.append(el('span',info.description,'rm-folder-description'));
    b.append(copy,el('span','›','rm-arrow'));rows.append(b);
  }
  if(files.length){
    const b=button(undefined,()=>{current.index=0;showItem()},'rm-folder');
    b.append(el('span','View '+files.length.toLocaleString()+' '+unit()+(files.length===1?'':'s')),el('span','›','rm-arrow'));rows.append(b);
  }
  if(!folders.length&&!files.length)h.append(el('p','No '+unit()+' files yet. Refresh after the upload finishes.','muted'));
  else h.append(rows);
}
function pdfInfo(f,stack){
  const basename=f.name.replace(/\.pdf$/i,'');
  const path=stack.slice(1).map(x=>x.name).concat(basename).join('/');
  const map=current.descriptions;
  const direct=map?.get(reportKey(path))||map?.get(reportKey(basename));
  if(direct)return direct;
  const parent=stack.slice(1).reverse().map(x=>map?.get(reportKey(x.name))).find(Boolean);
  if(parent)return {title:parent.title+' — '+titleCase(basename),description:parent.description};
  const receipt=/\breceipts?\b/i.test(basename);
  if(receipt)return {title:titleCase(basename),description:'Historical itemized customer receipts, including sales, taxes and tips.'};
  return {title:titleCase(basename.replace(/[_-]+/g,' ')),description:'Landscape report from the PLASS Restaurant Simulator.'};
}
function pdfSize(bytes){
  const n=Number(bytes);
  if(!Number.isFinite(n)||n<=0)return '';
  if(n>=1073741824)return (n/1073741824).toFixed(1)+' GB';
  if(n>=1048576)return (n/1048576).toFixed(1)+' MB';
  return Math.max(1,Math.round(n/1024))+' KB';
}
function pdfLink(f,label,url,cls){
  const link=el('a',label,cls);link.href=url;link.target='_blank';link.rel='noopener noreferrer';return link;
}
function openPDF(f,info){
  closeFull();
  if(!current||current.kind!=='pdfs')return;
  const stage=el('div',undefined,'rm-stage rm-pdf-stage');
  const frame=el('iframe');frame.title=info.title;frame.allowFullscreen=true;frame.allow='fullscreen';frame.src=preview(f);
  const exit=button('Exit full screen',closeFull,'rm-exit');exit.hidden=true;
  const direct=pdfLink(f,'Open in Drive','https://drive.google.com/file/d/'+encodeURIComponent(f.id)+'/view'+(f.resourceKey?'?resourcekey='+encodeURIComponent(f.resourceKey):''),'rm-pdf-direct');
  stage.append(frame,direct,exit);current.host.append(stage);full(stage);
}
function showPDFs(){
  if(!current)return;
  closeFull();const {stack,items,files}=current;
  const h=top();folderBar(h,stack);
  const folders=items.filter(f=>f.mimeType===FOLDER),rows=el('div',undefined,'rm-toc');
  const atRoot=stack.length===1;
  if(atRoot)for(const f of files)folders.push({id:'virtual:'+f.id,name:f.name.replace(/\.pdf$/i,''),virtualPDF:f});
  folders.sort((a,b)=>sort.compare(folderDescription([...stack,a]).title,folderDescription([...stack,b]).title));
  for(const folder of folders){
    const b=button(undefined,()=>openFolder([...stack,folder]),'rm-folder');
    const info=folderDescription([...stack,folder]),copy=el('div',undefined,'rm-folder-copy');
    copy.append(el('strong',info.title));if(info.description)copy.append(el('span',info.description,'rm-folder-description'));
    b.append(copy,el('span','›','rm-arrow'));rows.append(b);
  }
  for(const f of atRoot?[]:files){
    const info=pdfInfo(f,stack.at(-1).virtualPDF?stack.slice(0,-1):stack),card=el('article',undefined,'rm-pdf-card'),cover=el('div',undefined,'rm-pdf-cover');
    const mark=el('span','PDF','rm-pdf-mark');mark.setAttribute('aria-hidden','true');
    cover.append(mark,el('span','PLASS Restaurant Simulator','rm-pdf-brand'));
    const body=el('div',undefined,'rm-pdf-body');
    body.append(el('h2',info.title),el('p',info.description),el('small',['Landscape PDF',pdfSize(f.size)].filter(Boolean).join(' · ')));
    if(Number(f.size)>=10*1048576)body.append(el('p','Large file — opened only on request.','rm-pdf-size-note'));
    const actions=el('div',undefined,'rm-pdf-actions');
    actions.append(button('Full Screen Landscape',()=>openPDF(f,info),'primary'),pdfLink(f,'Download PDF',download(f)));
    body.append(actions);card.append(cover,body);rows.append(card);
  }
  if(!folders.length&&!files.length)h.append(el('p','No PDF reports yet. Refresh after the upload finishes.','muted'));
  else h.append(rows);
}
function showItem(){
  if(!current?.files.length)return;
  closeFull();const {files,index,stack}=current,f=files[index],kind=current.kind;
  const h=top();
  if(current.items.some(f=>f.mimeType===FOLDER)){
    const nav=el('div',undefined,'row rm-folderbar');
    nav.append(button('‹ Folder contents',showTOC),button('Table of Contents',openRoot),button('Refresh folders',()=>openFolder(stack)));h.append(nav);
    if(stack.length>1)h.append(el('h2',folderPath(stack),'rm-path'));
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

/* Curated lecture catalog: production clips are deliberately not included. */
const LECTURES = [{
  id:'16Ca-kSnObhavwNn1TbyrBWXra85_6bgx',
  name:'PLASS Tutorial Restaurant Simulator.mp4',
  title:'PLASS Restaurant Simulator — Application Tutorial & Business Analysis',
  description:'Learn how to navigate and use the PLASS Restaurant Simulator, then examine simulated restaurant operations, financial performance, workforce management, operating expenses, financing and long-term sustainability in the context of real-world restaurant management.',
  poster:'restaurant.jpg',
  topics:['Application tutorial','Business simulation analysis','Real-world business insights']
}];
function lectureDuration(seconds){
  if(!Number.isFinite(seconds)||seconds<=0)return '';
  const mins=Math.floor(seconds/60),secs=Math.floor(seconds%60);
  return mins+' min '+String(secs).padStart(2,'0')+' sec';
}

function showLectures(){
  if(!current||current.kind!=='lectures')return;
  const h=top();
  for(const f of LECTURES){
    const card=el('article',undefined,'card lecture-card');
    const body=el('div',undefined,'lecture-body');
    body.append(el('h2',f.title));
    const stage=el('div',undefined,'rm-stage');
    const exit=button('Exit full screen',closeFull,'rm-exit');exit.hidden=true;
    const video=el('video');video.controls=true;video.preload='auto';video.playsInline=true;video.poster=f.poster;
    video.setAttribute('aria-label',f.title);
    const status=el('p','Loading video… Playback will start automatically if your browser allows it.','lecture-status');
    status.setAttribute('role','status');
    const duration=el('p','', 'muted lecture-duration');duration.hidden=true;
    const message=text=>{if(video.isConnected)status.textContent=text};
    video.onloadedmetadata=()=>{const d=lectureDuration(video.duration);if(d){duration.textContent=d;duration.hidden=false}};
    video.oncanplay=()=>{if(video.paused)message('Press the play button on the video to start.')};
    video.onplaying=()=>message('Playing lecture');
    video.onwaiting=()=>message('Buffering video…');
    video.onpause=()=>{if(!video.ended)message('Paused — press play on the video to continue.')};
    video.onended=()=>message('Lecture complete.');
    video.onerror=()=>{
      if(!video.isConnected)return;
      const frame=el('iframe');frame.title=f.title;frame.src=preview(f);frame.allowFullscreen=true;frame.allow='autoplay; fullscreen';
      status.textContent='Loading Google Drive video player… Press play in the video when it is ready.';
      video.replaceWith(frame);
      frame.onload=()=>{if(frame.isConnected)status.textContent='Press play inside the video player to begin.'};
    };
    stage.append(video,exit);body.append(stage,status,duration);
    const actions=el('div',undefined,'rm-actions');
    actions.append(button('Full Screen Landscape',()=>full(stage),'primary'),pdfLink(f,'Download Video',download(f)),pdfLink(f,'Open in Google Drive','https://drive.google.com/file/d/'+encodeURIComponent(f.id)+'/view'));
    body.append(actions,el('p',f.description),el('h3','Lecture topics'));
    const topics=el('ol',undefined,'lecture-topics');for(const topic of f.topics)topics.append(el('li',topic));body.append(topics);
    card.append(body);h.append(card);
    video.src=media(f);
    if(f===LECTURES[0]){
      const attempt=video.play();
      if(attempt&&typeof attempt.catch==='function')attempt.catch(()=>{if(!video.error)message('Press the play button on the video to start.')});
    }
  }
}

window.restaurantMedia={start,dispose};
})();
