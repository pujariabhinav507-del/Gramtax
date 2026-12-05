const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const inr=n=>'₹'+Number(n).toLocaleString('en-IN');
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2500)};
const table=(h,rows)=>`<table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
const tag=s=>`<span class="tag ${s}">${s}</span>`;
const sum=l=>l.reduce((s,p)=>s+p.tax,0);

async function api(url,method='GET',body){
 const r=await fetch(url,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 const d=await r.json().catch(()=>({}));
 if(r.status===401&&!$('[data-login]')){location.href='index.html';throw d}
 if(!r.ok){toast(d.error||'Something went wrong.');throw d}
 return d;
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
 const A=role==='admin';
 const head=['ID',...(A?['Owner']:[]),'Address','Type','Area','Annual tax','Status'];
 const rows=l=>l.map(p=>[p.id,...(A?[p.owner]:[]),p.addr,p.type,p.area+' sq ft',inr(p.tax),tag(p.status)]);
 const stat=(n,l)=>`<div class="card stat"><b>${n}</b><span>${l}</span></div>`;

 if(!A){
  $('#welcome').textContent='Welcome, '+me.name.split(' ')[0];
  $('#pName').value=me.name;$('#pMobile').value=me.mobile;$('#pEmail').value=me.email||'';$('#pAddr').value=me.address||'';
  let props=[];
  const setAmt=()=>{const p=props.find(x=>x.id===$('#payProp').value);$('#payAmt').value=p&&p.status!=='Paid'?p.tax:0};
  const loadNotes=async()=>{const n=await api('/api/citizen/notifications');$('#notes').innerHTML=n.map(m=>`<div class="note">${m}</div>`).join('')||'<p>No notifications yet.</p>'};
  const load=async()=>{
   props=await api('/api/citizen/properties');const rec=await api('/api/citizen/receipts');
   $('#dash-stats').innerHTML=stat(props.length,'Properties')+stat(inr(sum(props.filter(p=>p.status!=='Paid'))),'Total due')+stat(rec.length,'Receipts');
   $('#dash-recent').innerHTML=table(['Receipt','Date','Amount'],rec.slice(0,5).map(r=>[r.no,r.date,inr(r.amt)]));
   $('#rec-table').innerHTML=table(['Receipt no.','Date','Property','Amount','Method',''],rec.map(r=>[r.no,r.date,r.pid,inr(r.amt),r.mode,'<button class="btn ghost" onclick="window.print()">Download</button>']));
   $('#prop-table').innerHTML=table(head,rows(props));
   const cur=$('#payProp').value;
   $('#payProp').innerHTML=props.map(p=>`<option value="${p.id}">${p.id} – ${p.addr}</option>`).join('');
   if(cur)$('#payProp').value=cur;
   setAmt();
  };
  $('#payProp').onchange=setAmt;
  $('#payForm').onsubmit=async e=>{e.preventDefault();
   try{await api('/api/citizen/pay','POST',{property_id:$('#payProp').value,method:$('#payMode').value});toast('Payment successful. Receipt added.');load();loadNotes()}catch{}};
  $('#profForm').onsubmit=async e=>{e.preventDefault();
   try{await api('/api/citizen/profile','PUT',{name:$('#pName').value,email:$('#pEmail').value,address:$('#pAddr').value});toast('Profile saved.')}catch{}};
  await load();loadNotes();
 } else {
  const load=async()=>{
   const props=await api('/api/admin/properties'),pays=await api('/api/admin/payments'),rates=await api('/api/admin/rates'),cits=await api('/api/admin/citizens');
   const tot=sum(props),col=sum(props.filter(p=>p.status==='Paid')),dues=props.filter(p=>p.status!=='Paid');
   $('#ov-stats').innerHTML=stat(props.length,'Properties')+stat(cits.length,'Citizens')+stat(inr(col),'Collected')+stat(inr(tot-col),'Outstanding')+stat((tot?Math.round(col/tot*100):0)+'%','Collection rate');
   $('#prop-table').innerHTML=table(head,rows(props));
   const o=$('#pOwner').value,t=$('#pType').value;
   $('#pOwner').innerHTML=cits.map(c=>`<option value="${c.id}">${c.name} (${c.mobile})</option>`).join('');
   $('#pType').innerHTML=rates.map(r=>`<option>${r.type}</option>`).join('');
   if(o)$('#pOwner').value=o;if(t)$('#pType').value=t;
   $('#rate-table').innerHTML=table(['Property type','Rate (₹ per sq ft per year)'],rates.map(r=>[r.type,`<input type="number" min="0" value="${r.rate}" data-type="${r.type}">`]));
   $('#pay-table').innerHTML=table(['Receipt','Date','Property','Owner','Amount','Method'],pays.map(r=>[r.no,r.date,r.pid,r.owner,inr(r.amt),r.mode]));
   $('#rem-table').innerHTML=dues.length?table(['Owner','Property','Amount due',''],dues.map(p=>[p.owner,p.id,inr(p.tax),`<button class="btn ghost" data-id="${p.id}">Send</button>`])):'<p>No dues. Every owner has paid.</p>';
   const types=[...new Set(props.map(p=>p.type))];
   $('#report').innerHTML='<h3>Tax collected by property type</h3><br>'+types.map(t=>{const v=sum(props.filter(p=>p.type===t&&p.status==='Paid'));
    return `<div>${t}: ${inr(v)}</div><div class="bar" style="width:${Math.max(tot?v/tot*200:0,2)}%"></div>`}).join('')+'<button class="btn ghost" onclick="window.print()">Print report</button>';
  };
  $('#citForm').onsubmit=async e=>{e.preventDefault();
   try{await api('/api/admin/citizens','POST',{name:$('#cName').value,mobile:$('#cMobile').value,email:$('#cEmail').value,address:$('#cAddr').value,password:$('#cPass').value});
    toast('Citizen added. They can log in with their mobile number.');e.target.reset();load()}catch{}};
  $('#propForm').onsubmit=async e=>{e.preventDefault();
   try{const d=await api('/api/admin/properties','POST',{owner_id:$('#pOwner').value,address:$('#pAddr').value,type:$('#pType').value,area:$('#pArea').value});
    toast('Property '+d.id+' added.');$('#pAddr').value='';$('#pArea').value='';load()}catch{}};
  $('#saveRates').onclick=async()=>{try{await api('/api/admin/rates','PUT',$$('#rate-table input').map(i=>({type:i.dataset.type,rate:+i.value})));toast('Tax rates saved.');load()}catch{}};
  $('#rem-table').onclick=async e=>{const b=e.target.closest('[data-id]');if(!b)return;
   try{await api('/api/admin/reminders','POST',{property_id:b.dataset.id});toast('Reminder sent.')}catch{}};
  $('#sendAll').onclick=async()=>{try{const d=await api('/api/admin/reminders','POST',{});toast(`Reminders sent to ${d.sent} owners.`)}catch{}};
  await load();
 }
}