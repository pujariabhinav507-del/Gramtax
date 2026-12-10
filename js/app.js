const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const inr=n=>'₹'+Number(n).toLocaleString('en-IN');
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2500)};
const table=(h,rows)=>`<table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
const tag=s=>`<span class="tag ${s}">${s}</span>`;
const sum=l=>l.reduce((s,p)=>s+p.tax,0);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function api(url,method='GET',body){
 const r=await fetch(url,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 const d=await r.json().catch(()=>({}));
 if(r.status===401&&!$('[data-login]')){location.href='index.html';throw d}
 if(!r.ok){toast(d.error||'Something went wrong.');throw d}
 return d;
}

// ---- Receipt (view, print, save as PDF) ----
function words(n){
 const a=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'],
 b=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
 const two=x=>x<20?a[x]:b[Math.floor(x/10)]+(x%10?' '+a[x%10]:'');
 const three=x=>(x>99?a[Math.floor(x/100)]+' Hundred'+(x%100?' ':''):'')+(x%100?two(x%100):'');
 n=Math.round(Number(n)||0);let o='';
 const cr=Math.floor(n/1e7),lk=Math.floor(n/1e5)%100,th=Math.floor(n/1e3)%100,rest=n%1000;
 if(cr)o+=three(cr)+' Crore ';if(lk)o+=two(lk)+' Lakh ';if(th)o+=two(th)+' Thousand ';if(rest)o+=three(rest);
 return (o.trim()||'Zero')+' Rupees Only';
}

function ensureRcp(){
 if($('#rcpModal'))return;
 const st=document.createElement('style');
 st.textContent=`#rcpModal{position:fixed;inset:0;background:rgba(0,0,0,.65);display:none;z-index:1200;overflow:auto;padding:20px}
#rcpModal.on{display:block}
.rcp-actions{max-width:640px;margin:0 auto 14px;display:flex;gap:10px;justify-content:flex-end}
.rcp-actions .btn{width:auto;margin:0}
.rcp{max-width:640px;margin:0 auto;background:#fff;color:#12261c;border-radius:18px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.45);font-family:'DM Sans',system-ui,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.rcp-head{background:linear-gradient(135deg,#0f5c3f,#06301f);color:#fff;padding:26px 30px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}
.rcp-head h3{font:800 1.9rem 'Fraunces',Georgia,serif;margin:0}
.rcp-head small{opacity:.8;display:block;margin-top:2px}
.rcp-no{text-align:right;font-size:.85rem;opacity:.95}
.rcp-no b{display:block;font-size:1.05rem;color:#ffd27a}
.rcp-body{padding:28px 30px 20px;position:relative}
.rcp-title{text-transform:uppercase;letter-spacing:2px;font-size:.78rem;color:#56665c;font-weight:700;margin-bottom:16px}
.rcp-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px 24px}
.rcp-grid span{display:block;font-size:.74rem;text-transform:uppercase;letter-spacing:.8px;color:#6b7a70}
.rcp-grid b{font-size:1rem}
.rcp-amt{margin:28px 0 6px;background:#e4f0e6;border-radius:14px;padding:18px 22px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.rcp-amt small{display:block;font-size:.74rem;text-transform:uppercase;letter-spacing:.8px;color:#56665c}
.rcp-amt strong{font:800 2.3rem 'Fraunces',Georgia,serif;color:#0f5c3f}
.rcp-words{font-size:.88rem;color:#56665c;font-style:italic;margin-top:4px}
.rcp-stamp{position:absolute;right:30px;top:8px;border:4px solid #1a8458;color:#1a8458;border-radius:10px;padding:0 16px;font:800 1.6rem 'Fraunces',Georgia,serif;letter-spacing:3px;transform:rotate(-10deg);opacity:.85}
.rcp-foot{border-top:2px dashed #d5ccb8;margin:0 30px;padding:16px 0 22px;font-size:.8rem;color:#6b7a70;text-align:center}
@media(max-width:520px){.rcp-grid{grid-template-columns:1fr}.rcp-stamp{top:-4px;font-size:1.2rem}}
@media print{body.print-rcp>*:not(#rcpModal){display:none!important}body.print-rcp{background:#fff!important}body.print-rcp #rcpModal{position:static;background:none;padding:0;overflow:visible;display:block}.rcp-actions{display:none!important}.rcp{box-shadow:none;border:1px solid #ddd;max-width:100%}@page{margin:14mm}}`;
 document.head.appendChild(st);
 const m=document.createElement('div');m.id='rcpModal';
 m.innerHTML='<div class="rcp-actions"><button class="btn" id="rcpPrint" type="button">Print / Save as PDF</button><button class="btn alt" id="rcpClose" type="button">Close</button></div><div class="rcp" id="rcpPaper"></div>';
 document.body.appendChild(m);
 const close=()=>m.classList.remove('on');
 $('#rcpClose').onclick=close;
 m.onclick=e=>{if(e.target===m)close()};
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 window.addEventListener('afterprint',()=>document.body.classList.remove('print-rcp'));
 $('#rcpPrint').onclick=()=>{document.body.classList.add('print-rcp');window.print();setTimeout(()=>document.body.classList.remove('print-rcp'),1500)};
}

function openReceipt(r,p,owner){
 if(!r)return;
 ensureRcp();p=p||{};
 $('#rcpPaper').innerHTML=`<div class="rcp-head"><div><h3>GramTax</h3><small>Gram Panchayat · House Tax Receipt</small></div><div class="rcp-no">Receipt no.<b>${esc(r.no)}</b>${esc(r.date)}</div></div>
<div class="rcp-body"><div class="rcp-stamp">PAID</div><div class="rcp-title">Payment details</div><div class="rcp-grid">
<div><span>Paid by</span><b>${esc(owner)}</b></div><div><span>Payment method</span><b>${esc(r.mode)}</b></div>
<div><span>Property ID</span><b>${esc(r.pid)}</b></div><div><span>Property type</span><b>${esc(p.type||'—')}</b></div>
<div><span>Address</span><b>${esc(p.addr||'—')}</b></div><div><span>Area</span><b>${p.area?esc(p.area)+' sq ft':'—'}</b></div></div>
<div class="rcp-amt"><div><small>Amount paid</small><div class="rcp-words">${words(r.amt)}</div></div><strong>${inr(r.amt)}</strong></div></div>
<div class="rcp-foot">This is a computer-generated receipt and does not need a signature.<br>Thank you for paying your house tax on time.</div>`;
 $('#rcpModal').classList.add('on');
}

// ---- Satellite map (Leaflet + Esri imagery, no API key needed) ----
const DEFAULT_CENTER=[15.8497,74.4977]; // where the map opens when a property has no location yet
let ALL=[],RECS=[],reload=()=>{},IS_ADMIN=false,map=null,marker=null;

function ensureModal(){
 if($('#mapModal'))return;
 const st=document.createElement('style');
 st.textContent='#mapModal{position:fixed;inset:0;background:rgba(0,0,0,.55);display:none;place-items:center;z-index:1000;padding:16px}#mapModal.on{display:grid}#mapModal .box{background:#fff;border-radius:10px;width:min(820px,100%);padding:16px}#mapBox{height:min(480px,60vh);border-radius:8px;margin:12px 0}.mbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.mbar .grow{flex:1}.mbar a.btn,.mbar button{width:auto;margin:0}';
 document.head.appendChild(st);
 const m=document.createElement('div');m.id='mapModal';
 m.innerHTML='<div class="box"><div class="mbar"><h3 class="grow" id="mapTitle"></h3><button class="btn ghost" id="mapClose" type="button">Close</button></div><div id="mapBox"></div><div class="mbar"><span class="grow hint" id="mapNote"></span><a class="btn ghost" id="mapG" target="_blank" rel="noopener">Open in Google Maps</a><button class="btn" id="mapSave" type="button">Save location</button></div></div>';
 document.body.appendChild(m);
 const close=()=>m.classList.remove('on');
 $('#mapClose').onclick=close;
 m.onclick=e=>{if(e.target===m)close()};
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
}

function openMap(p){
 ensureModal();
 $('#mapModal').classList.add('on');
 $('#mapTitle').textContent=p.id+' – '+p.addr;
 const has=p.lat!=null&&p.lng!=null;
 let pick=has?{lat:p.lat,lng:p.lng}:null;
 if(!map){
  map=L.map('mapBox',{maxZoom:19});
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:18,maxZoom:19,attribution:'Imagery © Esri'}).addTo(map);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:18,maxZoom:19}).addTo(map);
 }
 map.setView(has?[p.lat,p.lng]:DEFAULT_CENTER,has?18:13);
 setTimeout(()=>map.invalidateSize(),60);
 if(marker){marker.remove();marker=null}
 if(has)marker=L.marker([p.lat,p.lng]).addTo(map);
 const gLink=()=>{const g=$('#mapG');if(pick){g.href=`https://www.google.com/maps/@?api=1&map_action=map&center=${pick.lat},${pick.lng}&zoom=19&basemap=satellite`;g.style.display=''}else g.style.display='none'};
 gLink();
 $('#mapSave').style.display=IS_ADMIN?'':'none';
 $('#mapNote').textContent=IS_ADMIN?'Click the map to place the marker, then save.':(has?'':'Location not set yet.');
 map.off('click');
 if(IS_ADMIN)map.on('click',e=>{pick={lat:e.latlng.lat,lng:e.latlng.lng};marker?marker.setLatLng(e.latlng):marker=L.marker(e.latlng).addTo(map);gLink()});
 $('#mapSave').onclick=async()=>{
  if(!pick)return toast('Click the map to place the marker first.');
  try{await api(`/api/admin/properties/${p.id}/location`,'PUT',pick);toast('Location saved.');$('#mapModal').classList.remove('on');reload()}catch{}};
}

// ---- Login pages ----
const lf=$('[data-login]');
if(lf)lf.onsubmit=async e=>{e.preventDefault();
 try{const d=await api('/api/login','POST',{role:lf.dataset.login,id:$('#u').value,password:$('#p').value});
  location.href=d.role==='admin'?'admin.html':'citizen.html'}catch{}};

// ---- Dashboards ----
const main=$('main[data-role]');
if(main)init(main.dataset.role);

async function init(role){
 const me=await api('/api/me');
 if(me.role!==role)return location.href='index.html';
 $$('.side [data-tab]').forEach(b=>b.onclick=()=>{$$('.side [data-tab]').forEach(x=>x.classList.toggle('on',x===b));$$('.tab').forEach(t=>t.classList.toggle('on',t.id===b.dataset.tab))});
 $('#logout').onclick=async()=>{await api('/api/logout','POST');location.href='index.html'};
 const A=role==='admin';IS_ADMIN=A;
 const head=['ID',...(A?['Owner']:[]),'Address','Type','Area','Annual tax','Status','Location'];
 const loc=p=>(A||p.lat!=null)?`<button class="btn ghost" data-map="${p.id}">${p.lat!=null?'Map':'Set location'}</button>`:'Not set';
 const rows=l=>l.map(p=>[p.id,...(A?[p.owner]:[]),p.addr,p.type,p.area+' sq ft',inr(p.tax),tag(p.status),loc(p)]);
 const stat=(n,l)=>`<div class="card stat"><b>${n}</b><span>${l}</span></div>`;
 const rcpBtn=r=>`<button class="btn ghost" data-rcp="${r.no}">View / Print</button>`;
 $('#prop-table').onclick=e=>{const b=e.target.closest('[data-map]');if(!b)return;const p=ALL.find(x=>x.id===b.dataset.map);if(p)openMap(p)};

 if(!A){
  $('#welcome').textContent='Welcome, '+me.name.split(' ')[0];
  $('#pName').value=me.name;$('#pMobile').value=me.mobile;$('#pEmail').value=me.email||'';$('#pAddr').value=me.address||'';
  let props=[];
  const setAmt=()=>{const p=props.find(x=>x.id===$('#payProp').value);$('#payAmt').value=p&&p.status!=='Paid'?p.tax:0};
  const loadNotes=async()=>{const n=await api('/api/citizen/notifications');$('#notes').innerHTML=n.map(m=>`<div class="note">${m}</div>`).join('')||'<p>No notifications yet.</p>'};
  const load=async()=>{
   props=await api('/api/citizen/properties');ALL=props;const rec=await api('/api/citizen/receipts');RECS=rec;
   $('#dash-stats').innerHTML=stat(props.length,'Properties')+stat(inr(sum(props.filter(p=>p.status!=='Paid'))),'Total due')+stat(rec.length,'Receipts');
   $('#dash-recent').innerHTML=table(['Receipt','Date','Amount'],rec.slice(0,5).map(r=>[r.no,r.date,inr(r.amt)]));
   $('#rec-table').innerHTML=table(['Receipt no.','Date','Property','Amount','Method',''],rec.map(r=>[r.no,r.date,r.pid,inr(r.amt),r.mode,rcpBtn(r)]));
   $('#prop-table').innerHTML=table(head,rows(props));
   const cur=$('#payProp').value;
   $('#payProp').innerHTML=props.map(p=>`<option value="${p.id}">${p.id} – ${p.addr}</option>`).join('');
   if(cur)$('#payProp').value=cur;
   setAmt();
  };
  reload=load;
  $('#rec-table').onclick=e=>{const b=e.target.closest('[data-rcp]');if(!b)return;const r=RECS.find(x=>x.no===b.dataset.rcp);if(r)openReceipt(r,ALL.find(x=>x.id===r.pid),me.name)};
  $('#payProp').onchange=setAmt;
  $('#payForm').onsubmit=async e=>{e.preventDefault();
   try{await api('/api/citizen/pay','POST',{property_id:$('#payProp').value,method:$('#payMode').value});toast('Payment successful. Receipt added.');load();loadNotes()}catch{}};
  $('#profForm').onsubmit=async e=>{e.preventDefault();
   try{await api('/api/citizen/profile','PUT',{name:$('#pName').value,email:$('#pEmail').value,address:$('#pAddr').value});toast('Profile saved.')}catch{}};
  await load();loadNotes();
 } else {
  const load=async()=>{
   const props=await api('/api/admin/properties'),pays=await api('/api/admin/payments'),rates=await api('/api/admin/rates'),cits=await api('/api/admin/citizens');
   ALL=props;RECS=pays;
   const tot=sum(props),col=sum(props.filter(p=>p.status==='Paid')),dues=props.filter(p=>p.status!=='Paid');
   $('#ov-stats').innerHTML=stat(props.length,'Properties')+stat(cits.length,'Citizens')+stat(inr(col),'Collected')+stat(inr(tot-col),'Outstanding')+stat((tot?Math.round(col/tot*100):0)+'%','Collection rate');
   $('#prop-table').innerHTML=table(head,rows(props));
   const o=$('#pOwner').value,t=$('#pType').value;
   $('#pOwner').innerHTML=cits.map(c=>`<option value="${c.id}">${c.name} (${c.mobile})</option>`).join('');
   $('#pType').innerHTML=rates.map(r=>`<option>${r.type}</option>`).join('');
   if(o)$('#pOwner').value=o;if(t)$('#pType').value=t;
   $('#rate-table').innerHTML=table(['Property type','Rate (₹ per sq ft per year)'],rates.map(r=>[r.type,`<input type="number" min="0" value="${r.rate}" data-type="${r.type}">`]));
   $('#pay-table').innerHTML=table(['Receipt','Date','Property','Owner','Amount','Method',''],pays.map(r=>[r.no,r.date,r.pid,r.owner,inr(r.amt),r.mode,rcpBtn(r)]));
   $('#rem-table').innerHTML=dues.length?table(['Owner','Property','Amount due',''],dues.map(p=>[p.owner,p.id,inr(p.tax),`<button class="btn ghost" data-id="${p.id}">Send</button>`])):'<p>No dues. Every owner has paid.</p>';
   const types=[...new Set(props.map(p=>p.type))];
   $('#report').innerHTML='<h3>Tax collected by property type</h3><br>'+types.map(t=>{const v=sum(props.filter(p=>p.type===t&&p.status==='Paid'));
    return `<div>${t}: ${inr(v)}</div><div class="bar" style="width:${Math.max(tot?v/tot*200:0,2)}%"></div>`}).join('')+'<button class="btn ghost" onclick="window.print()">Print report</button>';
  };
  reload=load;
  $('#pay-table').onclick=e=>{const b=e.target.closest('[data-rcp]');if(!b)return;const r=RECS.find(x=>x.no===b.dataset.rcp);if(r)openReceipt(r,ALL.find(x=>x.id===r.pid),r.owner)};
  $('#citForm').onsubmit=async e=>{e.preventDefault();
   try{await api('/api/admin/citizens','POST',{name:$('#cName').value,mobile:$('#cMobile').value,email:$('#cEmail').value,address:$('#cAddr').value,password:$('#cPass').value});
    toast('Citizen added. They can log in with their mobile number.');e.target.reset();load()}catch{}};
  $('#propForm').onsubmit=async e=>{e.preventDefault();
   try{const d=await api('/api/admin/properties','POST',{owner_id:$('#pOwner').value,address:$('#pAddr').value,type:$('#pType').value,area:$('#pArea').value});
    toast('Property '+d.id+' added. Use "Set location" to place it on the map.');$('#pAddr').value='';$('#pArea').value='';load()}catch{}};
  $('#saveRates').onclick=async()=>{try{await api('/api/admin/rates','PUT',$$('#rate-table input').map(i=>({type:i.dataset.type,rate:+i.value})));toast('Tax rates saved.');load()}catch{}};
  $('#rem-table').onclick=async e=>{const b=e.target.closest('[data-id]');if(!b)return;
   try{await api('/api/admin/reminders','POST',{property_id:b.dataset.id});toast('Reminder sent.')}catch{}};
  $('#sendAll').onclick=async()=>{try{const d=await api('/api/admin/reminders','POST',{});toast(`Reminders sent to ${d.sent} owners.`)}catch{}};
  await load();
 }
}