const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const R=process.argv[2],OUT=process.argv[3];
const T={'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
const s=http.createServer((q,r)=>{let p=path.join(R,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream'});r.end(d)})}).listen(0,async()=>{
const B='http://127.0.0.1:'+s.address().port+'/app/ippan/?pv=room';const b=await chromium.launch();
const np=async u=>{const p=await(await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3})).newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(B+u);await p.waitForTimeout(3500);return p};
const ck=(p,re,n=0)=>p.evaluate(([r,n])=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.offsetParent&&!e.disabled&&new RegExp(r).test(e.innerText.trim()))[n];if(e){e.click();return e.innerText.trim().slice(0,30)}},[re,n]);
const btns=p=>p.evaluate(()=>[...document.querySelectorAll('button,a')].filter(e=>e.offsetParent).map(e=>e.innerText.trim().replace(/\s+/g,' ').slice(0,18)).join(' | ').slice(0,900));
const sh=(p,n,f)=>p.screenshot({path:OUT+'/'+n+'.png',fullPage:!!f});
const ANS='bacdbacbda';await Promise.all([(async()=>{const p=await np('&c=wsho-goi&u=0&prog=zero');await ck(p,'^画面で解く');await p.waitForTimeout(900);for(let i=0;i<10;i++){let a=ANS[i];if([3,6,8].includes(i))a=a==='b'?'c':'b';await ck(p,'^'+a+'\\s');await p.waitForTimeout(200);await ck(p,'^丸つけ');await p.waitForTimeout(400);await ck(p,'次の問題|結果を見る');await p.waitForTimeout(500)}await p.waitForTimeout(900);await sh(p,'end7');console.log(await p.evaluate(()=>document.body.innerText.match(/\d+\s*問できた/)))})(),]);if(0)await Promise.all([
(async()=>{const p=await np('&c=wsho');await sh(p,'home');await sh(p,'homeF',1);console.log('home',await btns(p))})(),
(async()=>{const p=await np('&c=mhou');await sh(p,'homeM');})(),
(async()=>{const p=await np('&c=wsho-goi&u=0&prog=zero');await sh(p,'unit');console.log('unit',await btns(p));await ck(p,'^画面で解く');await p.waitForTimeout(900);await sh(p,'q0');await ck(p,'^a\\s');await p.waitForTimeout(500);await sh(p,'q1');await ck(p,'^丸つけ');await p.waitForTimeout(900);await sh(p,'q2');await sh(p,'q2F',1);
 for(let i=0;i<12;i++){const c=await ck(p,'次の問題|結果を見る');if(!c)break;await p.waitForTimeout(500);if(/結果/.test(c)){await p.waitForTimeout(900);await sh(p,'end');await sh(p,'endF',1);console.log('end',await btns(p));break}await ck(p,'^[b]\\s');await p.waitForTimeout(200);await ck(p,'^丸つけ');await p.waitForTimeout(400)}})(),
(async()=>{const p=await np('&c=wsho-goi&u=0&prog=zero');await ck(p,'^紙で解く');await p.waitForTimeout(800);await sh(p,'paper')})(),
(async()=>{const p=await np('&c=wsho-goi');await sh(p,'book');await sh(p,'bookF',1);console.log('book',await btns(p))})()]);
await b.close();s.close()});
