// Deploy as a separate Worker. Set ADMIN_PASSWORD (strong, >=12 chars; keep stable after setup; managed login passwords may be 8–128 chars) and GITHUB_TOKEN as encrypted secrets.
// No D1, KV, Apps Script, or browser-side publishing key.
const REPO='catonpe-droid/Khandoba-Andur', ROOT='', ORIGINS=new Set(['https://codenetz.cc.cd','https://www.khandobaandur.com','https://khandobaandur.com']);
const enc=new TextEncoder(), dec=new TextDecoder();
const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('');
async function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length>2048)return false;const x=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(a))),y=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(b)));let n=0;for(let i=0;i<x.length;i++)n|=x[i]^y[i];return n===0}
async function hmac(secret,value){const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',k,enc.encode(value)))}
async function credential(env){const f=await github(env,'auth/password.json');const c=JSON.parse(unbase64(f.content));if(c.version!==1||!['bootstrap','managed'].includes(c.mode)||c.mode==='managed'&&(!/^[a-f0-9]{32}$/.test(c.salt)||!/^[a-f0-9]{64}$/.test(c.verifier)))throw Object.assign(Error('Password configuration unavailable'),{status:503});return {c,sha:f.sha}}
async function verifier(env,password,salt){const peppered=await hmac(env.ADMIN_PASSWORD,'khandoba-password-v1|'+password);const k=await crypto.subtle.importKey('raw',enc.encode(peppered),'PBKDF2',false,['deriveBits']);const saltBytes=Uint8Array.from(salt.match(/../g),x=>parseInt(x,16));return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:saltBytes,iterations:100000},k,256))}
async function passwordOK(env,c,password){if(typeof password!=='string'||password.length>128)return false;return c.mode==='bootstrap'?equal(password,env.ADMIN_PASSWORD):equal(await verifier(env,password,c.salt),c.verifier)}
async function sign(env,s,revision){return hmac(env.ADMIN_PASSWORD+'|'+env.GITHUB_TOKEN,'session-v2|'+revision+'|'+s)}
async function valid(env,token,revision){const [t,n,h,...rest]=String(token||'').split('.');return !rest.length&&/^\d{13}$/.test(t)&&/^[a-f0-9-]{36}$/.test(n)&&/^[a-f0-9]{64}$/.test(h)&&Number(t)>Date.now()&&Number(t)<Date.now()+8*3600000+1000&&await equal(h,await sign(env,t+'.'+n,revision))}
function base64(s){const bytes=enc.encode(s);let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(str)}
function unbase64(s){return dec.decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)))}
function check(d){if(!d||typeof d!=='object'||!d.settings||!d.photos)throw Error('Invalid content');for(const k of ['posts','slides','gallery','videos','history','fields'])if(!Array.isArray(d[k])||d[k].length>400)throw Error('Invalid '+k);
if(!d.slides.length)throw Error('At least one banner is required');
const str=(s,n)=>typeof s==='string'&&s.length<=n, image=s=>str(s,2500)&&(s===''||/^https:\/\//i.test(s));
for(const k of ['siteName','location','phone','phone2','email','donationBank','donationAccount','donationIfsc','whatsapp'])if(!str(d.settings[k],300))throw Error('Invalid setting '+k);
for(const k of ['phone','phone2','whatsapp'])if(!/^\d{10}$/.test(d.settings[k]))throw Error('Invalid phone');
if(!/^\d{9,18}$/.test(d.settings.donationAccount)||!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(d.settings.donationIfsc)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.settings.email))throw Error('Invalid bank or email details');
const ids=new Set();for(const p of d.posts){if(!p||!str(p.title,500)||!p.title||!str(p.cardTitle,500)||!str(p.summary,3000)||!str(p.body,200000)||!image(p.cover)||!['news','archive','page'].includes(p.kind)||!/^[A-Za-z0-9_-]{1,140}$/.test(p.id)||ids.has(p.id)||!str(p.path,400)||!p.path.endsWith('/'+p.id+'.html')||!/^\d{4}-\d{2}(?:-\d{2})?$/.test(p.date))throw Error('Invalid article');ids.add(p.id)}
for(const p of d.slides)if(!p.title||!str(p.title,500)||!str(p.over,500)||!str(p.subtitle,500)||!str(p.text,3000)||!p.image||!image(p.image))throw Error('Invalid banner');
for(const p of d.gallery)if(!str(p.title,500)||!p.image||!image(p.image))throw Error('Invalid gallery');
for(const p of d.videos)if(!str(p.title,500)||!/^[-_A-Za-z0-9]{11}$/.test(p.id))throw Error('Invalid video');
for(const p of d.history)if(!ids.has(p.id)||!str(p.title,500)||!str(p.summary,3000)||!image(p.cover))throw Error('Invalid history');
for(const p of d.fields)if(!str(p.value,6000))throw Error('Invalid page text');
for(const k of Object.keys(d.photos))if(!image(d.photos[k]))throw Error('Invalid image');
}
async function github(env,path,method='GET',payload){const r=await fetch('https://api.github.com/repos/'+REPO+'/contents/'+ROOT+path+(method==='GET'?'?ref=main':''),{method,headers:{'Authorization':'Bearer '+env.GITHUB_TOKEN.trim(),'User-Agent':'khandoba-cms','Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(payload?{'Content-Type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{})});const x=await r.json();if(!r.ok)throw Object.assign(Error(r.status===409||r.status===422?'Conflict: reload before publishing.':'GitHub request failed ('+r.status+')'),{status:r.status===409||r.status===422?409:502});return x}

function sharePage(template,p,photos){
 const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 const clean=s=>String(s??'').replace(/\[!\[[^\]]*\]\([^)]+\)\]\([^)]+\)|!\[[^\]]*\]\([^)]+\)/g,' ').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*#_`>]/g,' ').replace(/\s+/g,' ').trim();
 const safe=s=>typeof s==='string'&&/^https:\/\/[^/@\s]+(?:\/|$)/i.test(s)&&!/\s|InShot_20251226_134500128\.jpg/i.test(s)?s:'';
 const first=[...String(p.body||'').matchAll(/!\[[^\]]*\]\((https:\/\/[^)\s]+)\)/g)].map(m=>safe(m[1])).find(Boolean);
 let image=safe(p.cover)||first||safe(photos?.darshan)||'';
 if(image&&/^https:\/\/blogger\.googleusercontent\.com\//i.test(image))image=image.replace(/\/(?:s\d+(?:-r)?|w\d+-h\d+)\//,'/s1600/');
 const url='https://www.khandobaandur.com/lekh-'+encodeURIComponent(p.id)+'.html', title=p.title+' | श्री खंडोबा देवस्थान ट्रस्ट', description=(clean(p.summary)||clean(p.body)||p.title).slice(0,180);
 const meta=(name,value,property=false)=>`<meta ${property?'property':'name'}="${esc(name)}" content="${esc(value)}">`;
 const tags=[`<link rel="canonical" href="${esc(url)}">`,meta('temple-article-id',p.id),meta('og:type','article',true),meta('og:site_name','श्री खंडोबा देवस्थान ट्रस्ट',true),meta('og:locale','mr_IN',true),meta('og:title',p.title,true),meta('og:description',description,true),meta('og:url',url,true),meta('twitter:card',image?'summary_large_image':'summary'),meta('twitter:title',p.title),meta('twitter:description',description)];if(image)tags.push(meta('og:image',image,true),meta('og:image:secure_url',image,true),meta('og:image:alt',p.title,true),meta('twitter:image',image),meta('twitter:image:alt',p.title));
 return template.replace(/<title>[^<]*<\/title>/,()=>'<title>'+esc(title)+'</title>').replace(/<meta name="description" content="[^"]*">/,()=>meta('description',description)+tags.join('')).replace(/(<h1[^>]*id="article-title"[^>]*>)[^<]*(<\/h1>)/,(_,a,b)=>a+esc(p.title)+b);
}
async function gitData(env,path,method='GET',payload){
 const r=await fetch('https://api.github.com/repos/'+REPO+'/'+path,{method,headers:{'Authorization':'Bearer '+env.GITHUB_TOKEN.trim(),'User-Agent':'khandoba-cms','Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(payload?{'Content-Type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{})});
 const x=await r.json();if(!r.ok)throw Object.assign(Error(r.status===409||r.status===422?'Conflict: reload before publishing.':'GitHub request failed ('+r.status+')'),{status:r.status===409||r.status===422?409:502});return x;
}
async function publishWithSharePages(env,data,expectedSha,previous){
 const ref=await gitData(env,'git/ref/heads/main'),head=ref.object.sha;
 const commit=await gitData(env,'git/commits/'+head);
 const tree=await gitData(env,'git/trees/'+commit.tree.sha);
 const folder=tree.tree.find(x=>x.path==='data'&&x.type==='tree');
 if(!folder)throw Error('Content directory unavailable');
 const dataTree=await gitData(env,'git/trees/'+folder.sha);
 if(dataTree.tree.find(x=>x.path==='content.json')?.sha!==expectedSha)throw Object.assign(Error('Another update was published. Reload.'),{status:409});
 const file=await gitData(env,'contents/article.html?ref='+head),template=unbase64(file.content);
 const newIds=new Set(data.posts.map(p=>p.id)),existing=new Set(tree.tree.map(x=>x.path));
 const entries=[{path:'data/content.json',mode:'100644',type:'blob',content:JSON.stringify(data)}];
 for(const p of data.posts){const path='lekh-'+p.id+'.html',old=previous.posts.find(x=>x.id===p.id);if(!existing.has(path)||!old||JSON.stringify(p)!==JSON.stringify(old)||JSON.stringify(data.photos)!==JSON.stringify(previous.photos))entries.push({path,mode:'100644',type:'blob',content:sharePage(template,p,data.photos)});}
 for(const p of previous.posts){const path='lekh-'+p.id+'.html';if(!newIds.has(p.id)&&existing.has(path))entries.push({path,mode:'100644',type:'blob',sha:null});}
 const nextTree=await gitData(env,'git/trees','POST',{base_tree:commit.tree.sha,tree:entries});
 const next=await gitData(env,'git/commits','POST',{message:'Publish temple content and article share previews',tree:nextTree.sha,parents:[head]});
 await gitData(env,'git/refs/heads/main','PATCH',{sha:next.sha,force:false});
 const published=await gitData(env,'contents/data/content.json?ref='+next.sha);return published.sha;
}

export default{async fetch(req,env){const url=new URL(req.url),origin=req.headers.get('Origin'),allowed=ORIGINS.has(origin),cors=allowed?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type','Vary':'Origin'}:{'Vary':'Origin'};const out=(d,status=200)=>Response.json(d,{status,headers:{...cors,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
if(req.method==='OPTIONS')return new Response(null,{status:allowed?204:403,headers:cors});if(url.pathname==='/health')return out({ready:!!env.GITHUB_TOKEN&&String(env.ADMIN_PASSWORD||'').length>=12,service:'khandoba-cms',password_change:true});
if(!allowed)return out({error:'Origin not allowed'},403);
if(!env.GITHUB_TOKEN||String(env.ADMIN_PASSWORD||'').length<12)return out({error:'Worker setup incomplete'},503);
try{if(url.pathname==='/login'&&req.method==='POST'){if(env.LOGIN_LIMIT){const r=await env.LOGIN_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'});if(!r.success)return out({error:'Try again later'},429)}const raw=await req.text();if(raw.length>3000)return out({error:'Invalid login'},400);const d=JSON.parse(raw),{c,sha}=await credential(env);if(d.username!=='admin'||!await passwordOK(env,c,d.password))return out({error:'Username or password is incorrect'},401);const s=(Date.now()+8*3600000)+'.'+crypto.randomUUID();return out({token:s+'.'+await sign(env,s,sha)})}
const auth=req.headers.get('Authorization')||'';if(!auth.startsWith('Bearer '))return out({error:'Login required'},401);
const account=await credential(env);if(!await valid(env,auth.slice(7),account.sha))return out({error:'Login required'},401);
if(url.pathname==='/password'&&req.method==='POST'){
if(env.LOGIN_LIMIT){const r=await env.LOGIN_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'});if(!r.success)return out({error:'Try again later'},429)}
const raw=await req.text();if(raw.length>3000)return out({error:'Invalid password request'},400);const d=JSON.parse(raw);
if(typeof d.next!=='string'||d.next.length<8||d.next.length>128||d.next.trim()!==d.next||/^(.)\1+$/.test(d.next)||/^(?:password|admin|khandoba|1234567890)/i.test(d.next))return out({error:'Choose a unique password of 8–128 characters. Avoid common words or sequences.'},400);
if(!await passwordOK(env,account.c,d.current))return out({error:'Current password is incorrect'},400);
if(await equal(d.current,d.next))return out({error:'Choose a different password'},400);
const salt=hex(crypto.getRandomValues(new Uint8Array(16)));const record={version:1,mode:'managed',salt,verifier:await verifier(env,d.next,salt)};
await github(env,'auth/password.json','PUT',{branch:'main',sha:account.sha,message:'Update admin password verifier',content:base64(JSON.stringify(record))});return out({changed:true});
}
if(url.pathname==='/content'&&req.method==='GET'){const f=await github(env,'data/content.json');return out({data:JSON.parse(unbase64(f.content)),sha:f.sha})}
if(url.pathname==='/content'&&req.method==='POST'){const raw=await req.text();if(raw.length>850000)return out({error:'Content too large'},413);const {data,sha}=JSON.parse(raw);if(!/^[a-f0-9]{40}$/.test(sha))return out({error:'Reload before publishing'},400);check(data);const old=await github(env,'data/content.json');if(old.sha!==sha)return out({error:'Another update was published. Reload.'},409);const previous=JSON.parse(unbase64(old.content));if(data.fields.length!==previous.fields.length)throw Error('Invalid fields');data.fields=previous.fields.map((f,i)=>({...f,value:data.fields[i].value}));data.version=(previous.version||1)+1;data.updated=new Date().toISOString();const content=base64(JSON.stringify(data));if(content.length>950000)return out({error:'Content file too large'},413);const publishedSha=await publishWithSharePages(env,data,sha,previous);return out({sha:publishedSha,version:data.version,updated:data.updated})}
if(url.pathname==='/upload'&&req.method==='POST'){const raw=await req.text();if(raw.length>900000)return out({error:'Photo too large'},413);const {content,ext}=JSON.parse(raw);if(typeof content!=='string'||content.length>850000||!/^[A-Za-z0-9+/=]+$/.test(content)||!['jpg','png','webp'].includes(ext))return out({error:'Invalid image'},400);const bytes=atob(content.slice(0,24));if(!(ext==='jpg'&&bytes.charCodeAt(0)===255&&bytes.charCodeAt(1)===216||ext==='png'&&bytes.charCodeAt(0)===137&&bytes.slice(1,4)==='PNG'||ext==='webp'&&bytes.slice(0,4)==='RIFF'&&bytes.slice(8,12)==='WEBP'))return out({error:'Invalid image type'},400);const path='assets/uploads/'+crypto.randomUUID()+'.'+ext;await github(env,path,'PUT',{branch:'main',message:'Upload temple photo',content});return out({url:'https://raw.githubusercontent.com/'+REPO+'/main/'+ROOT+path})}
return out({error:'Not found'},404)}catch(e){return out({error:e.status?e.message:'Request failed: '+String(e.message||'Invalid data').slice(0,150)},e.status||400)}}};
