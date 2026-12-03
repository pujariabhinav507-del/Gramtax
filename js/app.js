const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const inr=n=>'₹'+Number(n).toLocaleString('en-IN');
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2500)};
const table=(h,rows)=>`<table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
const tag=s=>`<span class="tag ${s}">${s}</span>`;

// ---- Demo data (replace with API calls later) ----
const props=[
 {id:'P-101',owner:'Ramesh Patil',addr:'Ward 3, Main Road',type:'Residential',area:1200,tax:2400,status:'Due'},
 {id:'P-102',owner:'Ramesh Patil',addr:'Ward 3, Market Lane',type:'Commercial',area:400,tax:3200,status:'Paid'},
 {id:'P-205',owner:'Sunita Kamble',addr:'Ward 5, Temple Street',type:'Residential',area:900,tax:1800,status:'Due'},
 {id:'P-310',owner:'Ajay Naik',addr:'Ward 2, School Road',type:'Residential',area:1500,tax:3000,status:'Paid'},
 {id:'P-411',owner:'Mahadev Shetty',addr:'Ward 7, Bus Stand',type:'Commercial',area:600,tax:4800,status:'Pending'}];
let receipts=[{no:'RC-2026-0412',date:'12 Apr 2026',pid:'P-102',amt:3200,mode:'UPI'},{no:'RC-2025-0891',date:'18 Mar 2025',pid:'P-101',amt:2300,mode:'Net banking'}];
let rates=[{type:'Residential',rate:2},{type:'Commercial',rate:8},{type:'Industrial',rate:12}];
const notes=['Your tax for P-101 is due by 31 Dec 2026.','Receipt RC-2026-0412 is ready to download.','Panchayat office is closed on 26 January.'];

// ---- Login pages ----
const lf=$('[data-login]');
if(lf)lf.onsubmit=e=>{e.preventDefault();
 if(lf.dataset.login==='admin'&&!($('#u').value==='admin'&&$('#p').value==='admin123'))return toast('Wrong username or password.');
 location.href=lf.dataset.dest};

// ---- Dashboards ----
const main=$('main[data-role]');
if(main){
 const role=main.dataset.role;
 $$('.side [data-tab]').forEach(b=>b.onclick=()=>{$$('.side [data-tab]').forEach(x=>x.classList.toggle('on',x===b));$$('.tab').forEach(t=>t.classList.toggle('on',t.id===b.dataset.tab))});
 $('#logout').onclick=()=>location.href='index.html';
 const mine=props.filter(p=>p.owner==='Ramesh Patil');
 const propRows=l=>l.map(p=>[p.id,...(role==='admin'?[p.owner]:[]),p.addr,p.type,p.area+' sq ft',inr(p.tax),tag(p.status)]);
 const propHead=['ID',...(role==='admin'?['Owner']:[]),'Address','Type','Area','Annual tax','Status'];
 $('#prop-table').innerHTML=table(propHead,propRows(role==='admin'?props:mine));
 const stat=(n,l)=>`<div class="card stat"><b>${n}</b><span>${l}</span></div>`;

 if(role==='citizen'){
  const due=mine.filter(p=>p.status==='Due');
  $('#dash-stats').innerHTML=stat(mine.length,'Properties')+stat(inr(due.reduce((s,p)=>s+p.tax,0)),'Total due')+stat(receipts.length,'Receipts');
  const recent=()=>$('#dash-recent').innerHTML=table(['Receipt','Date','Amount'],receipts.map(r=>[r.no,r.date,inr(r.amt)]));
  const recTable=()=>$('#rec-table').innerHTML=table(['Receipt no.','Date','Property','Amount','Method',''],receipts.map(r=>[r.no,r.date,r.pid,inr(r.amt),r.mode,'<button class="btn ghost" onclick="window.print()">Download</button>']));
  recent();recTable();
  $('#payProp').innerHTML=mine.map(p=>`<option value="${p.id}">${p.id} – ${p.addr}</option>`).join('');
  const setAmt=()=>{const p=mine.find(x=>x.id===$('#payProp').value);$('#payAmt').value=p.status==='Paid'?0:p.tax};
  $('#payProp').onchange=setAmt;setAmt();
  $('#payForm').onsubmit=e=>{e.preventDefault();const p=mine.find(x=>x.id===$('#payProp').value);
   if(p.status==='Paid')return toast('This property has no dues.');
   p.status='Paid';receipts.unshift({no:'RC-2026-'+(500+receipts.length),date:new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}),pid:p.id,amt:p.tax,mode:$('#payMode').value});
   recent();recTable();setAmt();$('#prop-table').innerHTML=table(propHead,propRows(mine));toast('Payment successful. Receipt added.')};
  $('#notes').innerHTML=notes.map(n=>`<div class="note">${n}</div>`).join('');
  $('#profForm').onsubmit=e=>{e.preventDefault();toast('Profile saved.')};
 } else {
  const col=props.filter(p=>p.status==='Paid').reduce((s,p)=>s+p.tax,0), tot=props.reduce((s,p)=>s+p.tax,0);
  $('#ov-stats').innerHTML=stat(props.length,'Properties')+stat(inr(col),'Collected')+stat(inr(tot-col),'Outstanding')+stat(Math.round(col/tot*100)+'%','Collection rate');
  $('#rate-table').innerHTML=table(['Property type','Rate (₹ per 100 sq ft)'],rates.map((r,i)=>[r.type,`<input type="number" min="0" value="${r.rate}" data-i="${i}">`]));
  $('#saveRates').onclick=()=>{$$('#rate-table input').forEach(i=>rates[i.dataset.i].rate=+i.value);toast('Tax rates saved.')};
  $('#pay-table').innerHTML=table(['Receipt','Date','Property','Amount','Method'],receipts.map(r=>[r.no,r.date,r.pid,inr(r.amt),r.mode]));
  const dues=props.filter(p=>p.status!=='Paid');
  $('#rem-table').innerHTML=table(['Owner','Property','Amount due',''],dues.map(p=>[p.owner,p.id,inr(p.tax),`<button class="btn ghost" onclick="toast('Reminder sent to ${p.owner}.')">Send</button>`]));
  $('#sendAll').onclick=()=>toast(`Reminders sent to ${dues.length} owners.`);
  const types=[...new Set(props.map(p=>p.type))];
  $('#report').innerHTML='<h3>Tax collected by property type</h3><br>'+types.map(t=>{const v=props.filter(p=>p.type===t&&p.status==='Paid').reduce((s,p)=>s+p.tax,0);
   return `<div>${t}: ${inr(v)}</div><div class="bar" style="width:${Math.max(v/tot*100*2,2)}%"></div>`}).join('')+'<button class="btn ghost" onclick="window.print()">Print report</button>';
 }
}