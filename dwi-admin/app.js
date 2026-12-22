{
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inr=new Intl.NumberFormat('en-IN',{maximumFractionDigits:0});
const rs=n=>(n<0?'−':'')+'₹'+inr.format(Math.abs(Math.round(n||0)));
const short=n=>{const a=Math.abs(n||0),s=n<0?'−':'';return a>=1e7?s+'₹'+(a/1e7).toFixed(2)+' Cr':a>=1e5?s+'₹'+(a/1e5).toFixed(1)+' L':s+'₹'+inr.format(Math.round(a))};
const pc=x=>Math.round((x||0)*100)+'%';
const pct=(a,b)=>b?Math.round(a/b*100)+'%':'—';
const w=(a,b)=>b?Math.min(100,Math.max(0,a/b*100)).toFixed(1)+'%':'0%';
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ymd(new Date());
const pd=s=>{if(!s)return null;const[y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d)};
const days=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const fdate=s=>s?pd(s).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'2-digit'}):'—';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const num=v=>{const n=parseFloat(String(v??'').replace(/[,₹\s]/g,''));return isFinite(n)?n:0};

const COLS=['projects','entries','stages','extras','files','vendors'];
const S={};COLS.forEach(c=>S[c]=new Map());
const list=c=>[...S[c].values()];
const SB_URL='https://gerynnknijqzchbhyvsa.supabase.co',SB_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlcnlubmtuaWpxemNoYmh5dnNhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc3NTY4NjYsImV4cCI6MjExMzMzMjg2Nn0.ascPFE6_qoAnV5B46gbLoHW0FFf_h3oOrEcRvxiYAjQ',ADMIN_EMAIL='arun.allvar@gmail.com',BUCKET='dw-files';
let sb=null,unlocked=false,recovery=false;
let db=null,dl=null,got=new Set(),fresh=new Set(),tmr=null,warn='';
const ui={tab:'overview',pf:'open',q:'',ff:'All',mf:{type:'all',proj:'all',per:'fy'}};

const STATUS=['Enquiry','Quoted','Active','On hold','Completed','Lost'];
const OPEN=['Active','On hold'];
const PTYPE=['Apartment','Villa','Independent house','Office','Commercial','Other'];
const SRC=['Instagram','Referral','Website','Google','Walk-in','Other'];
const OUTCAT=['Material','Carpenter / labour','Electrical','Plumbing','Painting','Furniture & hardware','Lighting','Civil work','Transport','Food & site','Office overhead','Other'];
const INCAT=['Advance','Milestone payment','Final payment','Additional work','Other income'];
const MODES=['UPI','Bank','Cash','Cheque'];
const FCAT=['Design','2D drawing','3D view','Quotation','Bill','Site photo','Handover','Other'];
const STD=['Site measurement','Design & 3D approval','Material selection','Civil & renovation','Electrical & plumbing','Carpentry & modular','Painting & finishing','Lighting & accessories','Cleaning & snag fix','Handover'];
const SCHED=[['Booking advance',50],['Execution / material',40],['Handover',10],['',0]];

/* ---------- calculations ---------- */
const vname=id=>id&&S.vendors.get(id)?S.vendors.get(id).name:'';
const pname=id=>id&&S.projects.get(id)?S.projects.get(id).name:'Office / no project';
function calc(p){
  const T=today();
  const ex=list('extras').filter(x=>x.projectId===p.id&&x.approved);
  const exSell=ex.reduce((a,x)=>a+num(x.amount),0),exCost=ex.reduce((a,x)=>a+num(x.cost),0);
  const en=list('entries').filter(e=>e.projectId===p.id);
  const rec=en.filter(e=>e.type==='in').reduce((a,e)=>a+num(e.amount),0);
  const outs=en.filter(e=>e.type==='out');
  const spent=outs.reduce((a,e)=>a+num(e.amount),0);
  const payable=outs.filter(e=>e.status==='due').reduce((a,e)=>a+num(e.amount),0);
  const contract=num(p.contract),revised=contract+exSell,est=num(p.budget)+exCost;
  const done=p.status==='Completed';
  const fcost=done?spent:Math.max(est,spent);
  const profit=revised-fcost,margin=revised?profit/revised:0;
  const st=list('stages').filter(s=>s.projectId===p.id);
  const prog=st.length?st.filter(s=>s.done).length/st.length:(done?1:0);
  let tpct=null;
  if(p.start&&p.due){const tot=days(p.start,p.due);tpct=tot>0?Math.min(1,Math.max(0,days(p.start,T)/tot)):1}
  const dleft=p.due?days(T,p.due):null;
  let ds='No handover date';
  if(done)ds=p.completedOn&&p.due&&p.completedOn>p.due?'Delivered late':'Delivered';
  else if(OPEN.includes(p.status)&&p.due){ds=dleft<0?'Late':(tpct!=null&&st.length&&prog<tpct-0.15)?'At risk':'On track'}
  else if(!OPEN.includes(p.status))ds=p.status;
  let left=rec;
  const sched=(p.schedule||[]).filter(m=>m.label||num(m.pct)).map(m=>{const amt=contract*num(m.pct)/100,g=Math.min(left,amt);left-=g;const bal=amt-g;return{...m,amt,got:g,bal,over:bal>0.5&&m.due&&m.due<T}});
  if(exSell){const g=Math.min(left,exSell);left-=g;sched.push({label:'Additional work',amt:exSell,got:g,bal:exSell-g,due:'',over:false})}
  const bycat={};outs.forEach(e=>{bycat[e.category||'Other']=(bycat[e.category||'Other']||0)+num(e.amount)});
  return{contract,revised,exSell,rec,due:revised-rec,odue:sched.filter(m=>m.over).reduce((a,m)=>a+m.bal,0),spent,payable,est,fcost,profit,margin,prog,tpct,ds,dleft,sched,over:est>0&&spent>est,nst:st.length,bycat};
}
const dsCls=d=>({'On track':'good','Delivered':'good','At risk':'warn','Late':'bad','Delivered late':'warn'}[d]||'');
const stCls=s=>({Active:'good','On hold':'warn',Completed:'',Lost:'bad'}[s]||'warn');
function alerts(){
  const T=today(),A=[];
  list('projects').forEach(p=>{
    if(!OPEN.includes(p.status)&&p.status!=='Completed')return;
    const c=calc(p);
    if(c.ds==='Late')A.push({lv:3,p,t:`Handover ${-c.dleft} day${c.dleft==-1?'':'s'} late`});
    else if(c.ds==='At risk')A.push({lv:2,p,t:`Behind schedule: ${pc(c.prog)} of work done, ${pc(c.tpct)} of time used`});
    else if(OPEN.includes(p.status)&&c.dleft!=null&&c.dleft<=7)A.push({lv:1,p,t:`Handover in ${c.dleft} day${c.dleft==1?'':'s'}`});
    if(c.over)A.push({lv:3,p,t:`Over budget by ${rs(c.spent-c.est)}`});
    c.sched.filter(m=>m.over).forEach(m=>A.push({lv:2,p,t:`${m.label} payment overdue: ${rs(m.bal)} to collect`}));
    if(p.status==='Completed'&&c.due>0.5)A.push({lv:2,p,t:`Delivered, but ${rs(c.due)} still to collect`});
  });
  list('entries').filter(e=>e.type==='out'&&e.status==='due'&&e.dueDate&&days(T,e.dueDate)<=7).forEach(e=>{const d=days(T,e.dueDate);A.push({lv:d<0?3:1,p:S.projects.get(e.projectId),t:`Pay ${vname(e.vendorId)||e.category} ${rs(e.amount)}, ${d<0?'overdue since '+fdate(e.dueDate):'due '+fdate(e.dueDate)}`})});
  return A.sort((a,b)=>b.lv-a.lv);
}
const fy=()=>{const d=new Date(),y=d.getMonth()>=3?d.getFullYear():d.getFullYear()-1;return[y+'-04-01',(y+1)+'-03-31',`FY ${y}–${String(y+1).slice(2)}`]};

/* ---------- views ---------- */
function vDash(){
  const P=list('projects');
  if(!P.length)return`<div class="hero"><h1>Every project, its profit and its handover date in one place</h1><p>Add a project to begin. Then log client receipts and expenses as they happen; the dashboard works out the rest.</p><div class="acts" style="margin-top:18px"><button class="add" data-act="newProject">+ New project</button></div></div>
  <section class="empty"><h2>How it works</h2><p class="muted">1. Create the project with contract value, estimated cost and handover date.<br>2. Add work stages and tick them off: that drives on-time tracking.<br>3. Record every receipt and expense, with a bill photo if you have one.<br>4. Keep drawings, 3D views and PDFs under the project's Files tab.<br>5. Vendors are optional: add them when you want to see what you owe each one.</p></section>`;
  const W=P.filter(p=>OPEN.includes(p.status)||p.status==='Completed').map(p=>[p,calc(p)]);
  const sum=f=>W.reduce((a,[,c])=>a+f(c),0);
  const val=sum(c=>c.revised),rec=sum(c=>c.rec),spent=sum(c=>c.spent),coll=sum(c=>Math.max(0,c.due)),est=sum(c=>c.est);
  const E=list('entries'),tin=E.filter(e=>e.type==='in').reduce((a,e)=>a+num(e.amount),0),billed=E.filter(e=>e.type==='out').reduce((a,e)=>a+num(e.amount),0),pay=E.filter(e=>e.type==='out'&&e.status==='due').reduce((a,e)=>a+num(e.amount),0),paid=billed-pay,cash=tin-paid;
  const open=W.filter(([p])=>OPEN.includes(p.status)).sort((a,b)=>(a[0].due||'9')<(b[0].due||'9')?-1:1);
  const late=open.filter(([,c])=>c.ds==='Late').length,risk=open.filter(([,c])=>c.ds==='At risk').length;
  const [fs,fe,fl]=fy();
  const doneFy=P.filter(p=>p.status==='Completed'&&(p.completedOn||'')>=fs&&(p.completedOn||'')<=fe).map(calc);
  const realised=doneFy.reduce((a,c)=>a+c.profit,0),dval=doneFy.reduce((a,c)=>a+c.revised,0);
  const A=alerts().slice(0,6);
  const stat=(l,v,sub,bw,cls)=>`<div class="stat"><span>${l}</span><b>${short(v)}</b><i class="mb"><i class="${cls}" style="width:${bw}"></i></i><small>${sub}</small></div>`;
  const dt=new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'});
  return`<section class="dash"><div class="dh"><div><span class="note">${dt}</span><h1>Dashboard</h1></div><span class="pill ${late?'bad':risk?'warn':'good'}">${open.length} open · ${late?late+' late':risk?risk+' at risk':'all on time'}</span></div>
  <div class="cashcard"><span>Cash in hand</span><b data-count="${cash}">${short(cash)}</b><small>Received ${short(tin)} − paid ${short(paid)}${tin?` · ${pct(paid,tin)} of receipts spent`:''}</small></div>
  <div class="stats">${stat('Collected',rec,`${pct(rec,val)} of ${short(val)} contract value`,w(rec,val),'p')}${stat('To collect',coll,`${pct(coll,val)} of contract value pending`,w(coll,val),'w')}${stat('Expenses',spent,`${pct(spent,val)} of contract value · ${pct(spent,est)} of budget`,w(spent,est||val),est&&spent>est?'n':'')}${stat('To pay vendors',pay,`${pct(pay,billed)} of bills unpaid`,w(pay,billed),'w')}</div>
  ${A.length?`<h2>Needs attention</h2>${A.map(a=>`<a class="alert" href="${a.p?'#p-'+esc(a.p.id):'#money'}"><span class="dot l${a.lv}"></span><span><b>${esc(a.p?a.p.name:'Vendor bill')}</b><br><span class="muted">${esc(a.t)}</span></span></a>`).join('')}`:''}
  <h2>Open projects</h2>
  ${open.length?open.map(([p,c])=>`<a class="prow" href="#p-${esc(p.id)}"><div class="pt"><b>${esc(p.name)}</b><span class="pill ${dsCls(c.ds)}">${esc(c.ds)}</span></div>
  <div class="owe"><span>Customer outstanding</span><b>${short(Math.max(0,c.due))}</b><small>${pct(Math.max(0,c.due),c.revised)} of contract${c.odue>0.5?` · <em>${short(c.odue)} overdue</em>`:''}</small></div>
  <div class="pm"><span>Paid <b>${pct(c.rec,c.revised)}</b> · ${short(c.rec)} of ${short(c.revised)}</span><i class="mb"><i class="p" style="width:${w(c.rec,c.revised)}"></i></i></div>
  <div class="pm"><span>Spent <b>${pct(c.spent,c.est)}</b> of budget · ${short(c.spent)}</span><i class="mb"><i class="${c.over?'n':''}" style="width:${w(c.spent,c.est)}"></i></i></div>
  <div class="pm"><span>Work <b>${pc(c.prog)}</b> · ${c.dleft==null?'no handover date':c.dleft<0?`${-c.dleft} days late`:`${c.dleft} days left`}</span><i class="mb"><i class="d" style="width:${pc(c.prog)}"></i></i></div></a>`).join(''):'<p class="muted">No open projects.</p>'}
  <h2>Completed, ${fl}</h2><div class="stat"><span>${doneFy.length} project${doneFy.length==1?'':'s'} delivered</span><b>${short(realised)} profit</b><small>${dval?pct(realised,dval)+' of '+short(dval)+' billed':'Profit shows once you mark a project Completed.'}</small></div></section>`;
}

function vProjects(){
  const F={open:p=>OPEN.includes(p.status),pipe:p=>p.status==='Enquiry'||p.status==='Quoted',done:p=>p.status==='Completed',lost:p=>p.status==='Lost',all:()=>true};
  const q=ui.q.toLowerCase();
  const P=list('projects').filter(F[ui.pf]).filter(p=>!q||[p.name,p.client,p.code,p.site,p.phone].join(' ').toLowerCase().includes(q)).sort((a,b)=>(b.code||'').localeCompare(a.code||''));
  const chip=(k,l)=>`<button data-act="pf" data-v="${k}" class="${ui.pf===k?'on':''}">${l}</button>`;
  return`<section><div class="sh"><h2>Projects</h2><span class="sp"></span><button class="pri" data-act="newProject">+ New project</button></div>
  <div class="sh"><div class="chips">${chip('open','Open')}${chip('pipe','Enquiry & quoted')}${chip('done','Completed')}${chip('lost','Lost')}${chip('all','All')}</div><span class="sp"></span><input id="pq" type="search" placeholder="Search name, client, code" value="${esc(ui.q)}" style="max-width:280px"></div>
  ${P.length?P.map(p=>{const c=calc(p);return`<a class="pcard" href="#p-${esc(p.id)}"><h3>${esc(p.name)}</h3><span class="pill ${stCls(p.status)}">${esc(p.status)}</span>
  <div class="meta"><span>${esc(p.code||'')}</span>${p.client?`<span>${esc(p.client)}</span>`:''}<span>Value ${short(c.revised)}</span><span>Paid ${pct(c.rec,c.revised)}</span><span>Spent ${pct(c.spent,c.est)} of budget</span>${p.status==='Completed'?`<span style="color:var(${c.profit<0?'--bad':'--good'});font-weight:600">Profit ${short(c.profit)}</span>`:''}${OPEN.includes(p.status)?`<span class="pill ${dsCls(c.ds)}">${esc(c.ds)}</span>`:''}</div></a>`}).join(''):`<p class="muted">No projects here${q?' match that search':''}.</p>`}</section>`;
}

function vProject(id){
  const p=S.projects.get(id);
  if(!p)return`<section><p class="muted">This project isn't here. It may have been deleted.</p><a class="btn" href="#projects">Back to projects</a></section>`;
  const c=calc(p),t=ui.tab;
  const tab=(k,l)=>`<button data-act="tab" data-v="${k}" class="${t===k?'on':''}">${l}</button>`;
  const nf=list('files').filter(f=>f.projectId===id).length,nx=list('extras').filter(x=>x.projectId===id).length;
  let body='';
  if(t==='overview'){
    const cats=Object.entries(c.bycat).sort((a,b)=>b[1]-a[1]),cm=Math.max(1,...cats.map(x=>x[1]));
    body=`<div class="cols"><section><div class="sh"><h2>Delivery</h2><span class="sp"></span><span class="pill ${dsCls(c.ds)}">${esc(c.ds)}</span></div>
    <div class="row" style="border:0"><span>Work done <b>${pc(c.prog)}</b>${c.tpct!=null?` · time used <b>${pc(c.tpct)}</b>`:''}</span><span class="muted">${c.dleft==null?'':c.dleft<0?`${-c.dleft} days late`:`${c.dleft} days left`}</span><span class="bar"><i style="width:${pc(c.prog)}"></i>${c.tpct!=null?`<em style="left:${pc(c.tpct)}"></em>`:''}</span></div>
    <p class="note">Start ${fdate(p.start)} · Handover ${fdate(p.due)}${p.completedOn?` · Delivered ${fdate(p.completedOn)}`:''}${c.nst?'':' · Add stages in the Schedule tab to track progress.'}</p>
    <div class="sh" style="margin-top:24px"><h2>Client payments</h2></div>
    ${c.sched.length?`<table class="stack"><thead><tr><th>Milestone</th><th class="r">Amount</th><th class="r">Received</th><th class="r">Balance</th></tr></thead><tbody>${c.sched.map(m=>`<tr><td>${esc(m.label)} ${m.pct?`<span class="muted">${num(m.pct)}%</span>`:''}${m.due?`<br><span class="pill ${m.over?'bad':m.bal<0.5?'good':''}">${m.bal<0.5?'Paid':m.over?'Overdue '+fdate(m.due):'Due '+fdate(m.due)}</span>`:m.bal<0.5?'<br><span class="pill good">Paid</span>':''}</td><td class="r">${rs(m.amt)}</td><td class="r">${rs(m.got)} <span class="muted">${pct(m.got,m.amt)}</span></td><td class="r">${rs(m.bal)}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">No payment schedule. Edit the project to add one.</p>'}
    </section><section><div class="sh"><h2>Cost against budget</h2></div>
    <div class="row" style="border:0"><span>Spent <b>${rs(c.spent)}</b> of ${c.est?rs(c.est):'no budget set'}</span><span class="${c.over?'pill bad':'muted'}">${c.est?pc(c.spent/c.est):''}</span><span class="bar"><i class="${c.over?'n':''}" style="width:${c.est?pc(Math.min(1,c.spent/c.est)):'0%'}"></i></span></div>
    ${cats.length?`<div style="margin-top:12px">${cats.map(([k,v])=>`<div class="row"><span>${esc(k)}</span><span>${rs(v)} <span class="muted">${pct(v,c.spent)}</span></span><span class="bar"><i style="width:${v/cm*100}%"></i></span></div>`).join('')}</div>`:'<p class="muted">No expenses recorded yet.</p>'}
    ${p.notes?`<div class="sh" style="margin-top:24px"><h2>Notes</h2></div><p style="white-space:pre-wrap">${esc(p.notes)}</p>`:''}</section></div>`;
  }else if(t==='money'){
    const E=list('entries').filter(e=>e.projectId===id).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    body=`<section><div class="sh"><h2>Money</h2><span class="sp"></span><button class="btn" data-act="addEntry" data-v="in">+ Receipt</button><button class="pri" data-act="addEntry" data-v="out">+ Expense</button></div>${entryTable(E,false)}</section>`;
  }else if(t==='schedule'){
    const st=list('stages').filter(s=>s.projectId===id).sort((a,b)=>(a.ord??0)-(b.ord??0)||(a.plan||'').localeCompare(b.plan||''));
    body=`<section><div class="sh"><h2>Work stages</h2><span class="sp"></span><span class="note">${st.filter(s=>s.done).length} of ${st.length} done</span></div>
    ${st.map(s=>{const late=!s.done&&s.plan&&s.plan<today();return`<div class="stage"><input type="checkbox" data-act="tick" data-v="${esc(s.id)}" ${s.done?'checked':''} aria-label="Mark ${esc(s.title)} done"><span><span class="${s.done?'done':''}">${esc(s.title)}</span><br><span class="note">${s.done?'Done '+fdate(s.doneOn):s.plan?(late?'<span style="color:var(--bad)">Planned '+fdate(s.plan)+', overdue</span>':'Planned '+fdate(s.plan)):'No date'}</span></span><button class="ghost" data-act="editStage" data-v="${esc(s.id)}">Edit</button></div>`}).join('')}
    ${st.length?'':'<p class="muted">No stages yet. Add the standard turnkey stages, or your own.</p><button class="btn" data-act="stdStages">Add 10 standard stages</button>'}
    <div class="inline"><input id="st-title" placeholder="New stage, e.g. Kitchen installation"><input id="st-date" type="date" aria-label="Planned date"><button class="pri" data-act="addStage">Add stage</button></div></section>`;
  }else if(t==='files'){
    const fl=list('files').filter(f=>f.projectId===id&&(ui.ff==='All'||f.cat===ui.ff)).sort((a,b)=>(b.at||'').localeCompare(a.at||''));
    const used=['All',...FCAT.filter(k=>list('files').some(f=>f.projectId===id&&f.cat===k))];
    body=`<section><div class="sh"><h2>Design & project files</h2><span class="sp"></span>${assets?`<select id="up-cat" style="width:auto" aria-label="File type">${FCAT.map(k=>`<option>${k}</option>`).join('')}</select><label class="pri" style="cursor:pointer">Upload images or PDFs<input type="file" id="up" multiple accept="image/*,application/pdf" hidden></label>`:'<span class="note">Sign in to upload.</span>'}</div>
    <p class="note" style="margin-top:-4px">Files are kept in your private Dream-Wood storage. Tap a file to open it full size.</p>
    ${used.length>2?`<div class="chips" style="margin-bottom:14px">${used.map(k=>`<button data-act="ff" data-v="${esc(k)}" class="${ui.ff===k?'on':''}">${esc(k)}</button>`).join('')}</div>`:''}
    ${fl.length?`<div class="files">${fl.map(f=>{const img=(f.type||'').startsWith('image/');const u=furl(f.assetId);return`<div class="file"><a class="th" href="${u?esc(u):'#'}" target="_blank" rel="noopener">${!u?'<span class="note">Loading…</span>':img?`<img src="${esc(u)}" alt="${esc(f.name)}" loading="lazy">`:'<span class="pdf">PDF</span>'}</a><div><b title="${esc(f.name)}">${esc(f.name)}</b><span class="muted">${esc(f.cat)} · ${fdate(f.at)}</span><button data-act="delFile" data-v="${esc(f.id)}">Delete</button></div></div>`}).join('')}</div>`:'<p class="muted">No files yet. Upload floor plans, 3D views, quotations, bills and site photos. Tap a file to open it full size.</p>'}</section>`;
  }else{
    const X=list('extras').filter(x=>x.projectId===id).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    body=`<section><div class="sh"><h2>Additional work</h2><span class="sp"></span><button class="pri" data-act="addExtra">+ Additional work</button></div>
    <p class="note">Only approved items add to the contract value and the cost budget.</p>
    ${X.length?`<table class="stack"><thead><tr><th>Item</th><th>Status</th><th class="r">Price</th><th class="r">Est. cost</th></tr></thead><tbody>${X.map(x=>`<tr data-act="editExtra" data-v="${esc(x.id)}"><td>${esc(x.title)}<br><span class="note">${fdate(x.date)}</span></td><td><span class="pill ${x.approved?'good':'warn'}">${x.approved?'Approved':'Waiting approval'}</span></td><td class="r">${rs(x.amount)}</td><td class="r">${rs(x.cost)}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">No extra work recorded. Log every client request here before doing it, with its price.</p>'}</section>`;
  }
  return`<div class="phead"><a class="back" href="#projects">← Projects</a><h1>${esc(p.name)}</h1><p>${[p.code,p.client,p.phone,p.site,p.ptype,p.area?p.area+' sq ft':''].filter(Boolean).map(esc).join(' · ')}</p>
  <div class="kpis"><div><span>Contract${c.exSell?' + extras':''}</span><b>${short(c.revised)}</b><small>${c.exSell?'incl. '+short(c.exSell)+' extra work':'Approved value'}</small></div><div><span>Received · ${pct(c.rec,c.revised)}</span><b>${short(c.rec)}</b><small>${pct(c.rec,c.revised)} of contract received</small></div><div class="kout"><span>Customer outstanding</span><b>${short(Math.max(0,c.due))}</b><small>${pct(Math.max(0,c.due),c.revised)} of contract${c.odue>0.5?' · '+short(c.odue)+' overdue':' still to collect'}</small></div><div><span>Spent · ${pct(c.spent,c.est)} of budget</span><b>${short(c.spent)}</b><small>${pct(c.spent,c.revised)} of contract · ${short(c.payable)} unpaid</small></div>${p.status==='Completed'?`<div><span>Profit</span><b style="color:${c.profit<0?'#ff8f7d':'var(--brass)'}">${short(c.profit)}</b><small>Final, project completed</small></div>`:`<div><span>Budget left</span><b style="color:${c.est-c.spent<0?'#ff8f7d':'#fff'}">${c.est?short(c.est-c.spent):'—'}</b><small>${c.est?pct(c.est-c.spent,c.est)+' of '+short(c.est)+' budget left':'No budget set'}</small></div>`}</div>
  <div class="acts"><select id="pstatus" aria-label="Status">${STATUS.map(s=>`<option${s===p.status?' selected':''}>${s}</option>`).join('')}</select><button class="ghost" data-act="editProject">Edit project</button><button class="ghost" data-act="addEntry" data-v="out">+ Expense</button><button class="ghost" data-act="addEntry" data-v="in">+ Receipt</button></div></div>
  <div class="tabs">${tab('overview','Overview')}${tab('money','Money')}${tab('schedule','Schedule')}${tab('files','Files'+(nf?` (${nf})`:''))}${tab('extras','Extra work'+(nx?` (${nx})`:''))}</div>${body}`;
}

function entryTable(E,showProj){
  if(!E.length)return'<p class="muted">No entries yet.</p>';
  return`<div><table class="stack"><thead><tr><th>Date</th><th>Item</th>${showProj?'<th>Project</th>':''}<th class="r">Amount</th></tr></thead><tbody>${E.map(e=>`<tr data-act="editEntry" data-v="${esc(e.id)}"><td>${fdate(e.date)}</td><td>${esc(e.category||'')}${e.vendorId?' · '+esc(vname(e.vendorId)):''}${e.note?`<br><span class="note">${esc(e.note)}</span>`:''}${e.type==='out'&&e.status==='due'?` <span class="pill warn">To pay${e.dueDate?' by '+fdate(e.dueDate):''}</span>`:''}${e.billId?' <span class="pill">Bill</span>':''}</td>${showProj?`<td>${esc(pname(e.projectId))}</td>`:''}<td class="r" style="color:var(${e.type==='in'?'--good':'--ink'});font-weight:600">${e.type==='in'?'+':'−'}${rs(e.amount)}</td></tr>`).join('')}</tbody></table></div>`;
}

function inPeriod(d){const T=today(),m=ui.mf.per;if(m==='all')return true;if(m==='month')return(d||'').slice(0,7)===T.slice(0,7);if(m==='last'){const x=new Date();const l=new Date(x.getFullYear(),x.getMonth()-1,1);return(d||'').slice(0,7)===ymd(l).slice(0,7)}const[a,b]=fy();return d>=a&&d<=b}
function moneyRows(){return list('entries').filter(e=>(ui.mf.type==='all'||e.type===ui.mf.type)&&(ui.mf.proj==='all'||(ui.mf.proj==='none'?!e.projectId:e.projectId===ui.mf.proj))&&inPeriod(e.date)).sort((a,b)=>(b.date||'').localeCompare(a.date||''))}
function vMoney(){
  const E=moneyRows();
  const tin=E.filter(e=>e.type==='in').reduce((a,e)=>a+num(e.amount),0),tout=E.filter(e=>e.type==='out').reduce((a,e)=>a+num(e.amount),0);
  const gin=E.filter(e=>e.type==='in').reduce((a,e)=>a+num(e.gst),0),gout=E.filter(e=>e.type==='out').reduce((a,e)=>a+num(e.gst),0);
  const due=list('entries').filter(e=>e.type==='out'&&e.status==='due').sort((a,b)=>(a.dueDate||'9').localeCompare(b.dueDate||'9'));
  const P=list('projects').filter(p=>p.status!=='Lost').sort((a,b)=>a.name.localeCompare(b.name));
  const sel=(id,v,o)=>`<select id="${id}">${o.map(([k,l])=>`<option value="${esc(k)}"${k===v?' selected':''}>${esc(l)}</option>`).join('')}</select>`;
  return`<section><div class="sh"><h2>Money</h2><span class="sp"></span><button class="btn" data-act="addEntry" data-v="in">+ Receipt</button><button class="pri" data-act="addEntry" data-v="out">+ Expense</button></div>
  ${due.length?`<div class="sh" style="margin-top:8px"><h2 style="font-size:20px">Unpaid bills · ${rs(due.reduce((a,e)=>a+num(e.amount),0))}</h2></div><table class="stack"><thead><tr><th>Due</th><th>Bill</th><th class="r">Amount</th><th></th></tr></thead><tbody>${due.map(e=>{const late=e.dueDate&&e.dueDate<today();return`<tr><td style="color:var(${late?'--bad':'--ink'})">${e.dueDate?fdate(e.dueDate):'No date'}</td><td>${esc(vname(e.vendorId)||e.category)}<br><span class="note">${esc(pname(e.projectId))}</span></td><td class="r">${rs(e.amount)}</td><td class="r"><button class="btn" data-act="markPaid" data-v="${esc(e.id)}">Mark paid</button></td></tr>`}).join('')}</tbody></table><div style="height:24px"></div>`:''}
  <div class="filters">${sel('mf-per',ui.mf.per,[['fy','This financial year'],['month','This month'],['last','Last month'],['all','All time']])}${sel('mf-type',ui.mf.type,[['all','Receipts and expenses'],['in','Receipts only'],['out','Expenses only']])}${sel('mf-proj',ui.mf.proj,[['all','All projects'],['none','Office / no project'],...P.map(p=>[p.id,p.name])])}<button class="btn" data-act="csv">Export CSV</button></div>
  <div class="tot"><div><span>Money in</span><b style="color:var(--good)">${short(tin)}</b><small class="note">${pct(tin,tin+tout)} of all movement</small></div><div><span>Money out</span><b>${short(tout)}</b><small class="note">${pct(tout,tin)} of money in</small></div><div><span>Net cash</span><b>${short(tin-tout)}</b><small class="note">${pct(tin-tout,tin)} of money in kept</small></div><div><span>GST on sales − GST on bills</span><b>${short(gin-gout)}</b></div></div>
  ${entryTable(E,true)}
  <p class="note" style="margin-top:20px">GST figures are what you typed on each entry. Share the CSV with your CA for returns. <button class="ghost" data-act="backup" style="margin-inline-start:6px">Download full backup</button></p></section>`;
}

function vVendors(){
  const V=list('vendors').sort((a,b)=>a.name.localeCompare(b.name));
  const E=list('entries').filter(e=>e.type==='out');
  return`<section><div class="sh"><h2>Vendors</h2><span class="sp"></span><button class="pri" data-act="addVendor">+ Vendor</button></div>
  <p class="note">Optional. Pick a vendor on an expense to see what you've billed, paid and still owe them.</p>
  ${V.length?V.map(v=>{const x=E.filter(e=>e.vendorId===v.id),b=x.reduce((a,e)=>a+num(e.amount),0),d=x.filter(e=>e.status==='due').reduce((a,e)=>a+num(e.amount),0),np=new Set(x.map(e=>e.projectId).filter(Boolean)).size;return`<div class="vcard" data-act="editVendor" data-v="${esc(v.id)}"><span><b>${esc(v.name)}</b> <span class="pill">${esc(v.cat||'')}</span><br><span class="note">${[v.phone,v.gstin].filter(Boolean).map(esc).join(' · ')}</span></span><span style="text-align:end">${d?`<b style="color:var(--bad)">${rs(d)} to pay</b>`:'<span class="pill good">Settled</span>'}<br><span class="note">${rs(b)} billed · ${pct(b-d,b)} paid · ${np} project${np==1?'':'s'}</span></span></div>`}).join(''):'<p class="muted" style="margin-top:16px">No vendors yet.</p>'}</section>`;
}

/* ---------- render ---------- */
let rq=0,lastKey='';
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function countUp(){if(reduce)return;document.querySelectorAll('[data-count]').forEach(el=>{const to=+el.dataset.count,t0=performance.now(),d=750;const step=t=>{const k=Math.min(1,(t-t0)/d),e=1-Math.pow(1-k,3);el.textContent=short(to*e);if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)})}
const TH=['auto','light','dark'];let theme='auto';try{theme=localStorage.getItem('dw-theme')||'auto'}catch(e){}
const THI={auto:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',light:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',dark:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>'};
function applyTheme(){const r=document.documentElement;if(theme==='auto')delete r.dataset.theme;else r.dataset.theme=theme;const dark=theme==='dark'||(theme==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);const m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',dark?'#2a1e15':'#3a2a1e');const b=$('#themeBtn');if(b){b.innerHTML=THI[theme];b.setAttribute('aria-label','Theme: '+theme+'. Tap to change')}}
applyTheme();
function render(){
  rq=0;
  const h=location.hash.slice(1)||'dashboard';
  document.querySelectorAll('#nav a,#bnav a').forEach(a=>a.classList.toggle('on',a.getAttribute('href').slice(1)===(h.startsWith('p-')?'projects':h)));
  if(!unlocked){$('#lock').hidden=false;$('#view').innerHTML='';return}
  $('#lock').hidden=true;
  if(!db){return}
  if(!got.has('projects'))return;
  const ae=document.activeElement,fid=ae&&ae.id&&$('#view').contains(ae)?ae.id:null,sel=fid&&ae.selectionStart!=null?[ae.selectionStart,ae.selectionEnd]:null,val=fid?ae.value:null;
  let html=h.startsWith('p-')?vProject(h.slice(2)):({projects:vProjects,money:vMoney,vendors:vVendors}[h]||vDash)();
  if(warn)html=`<p class="note" style="background:var(--soft);padding:10px 14px;border-radius:10px;margin-top:12px">${esc(warn)}</p>`+html;
  const v=$('#view');v.innerHTML=html;
  const key=h+'|'+(h.startsWith('p-')?ui.tab:'');
  if(key!==lastKey){lastKey=key;v.classList.remove('anim');void v.offsetWidth;v.classList.add('anim');clearTimeout(render.t);render.t=setTimeout(()=>v.classList.remove('anim'),900);countUp()}
  if(fid){const el=document.getElementById(fid);if(el){if(val!=null&&el.type!=='file')el.value=val;el.focus();if(sel)try{el.setSelectionRange(...sel)}catch(e){}}}
}
const later=()=>{if(!rq)rq=requestAnimationFrame(render)};
function toast(t,ms=2600){const el=$('#toast');el.textContent=t;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),ms)}

/* ---------- data ---------- */
async function put(c,id,o){if(!sb)throw new Error('Not connected');const d={...o};delete d.id;const {error}=await sb.from('dw_docs').upsert({col:c,id,data:d,updated_at:new Date().toISOString()});if(error)throw error;S[c].set(id,{...d,id});later()}
async function del(c,id){const {error}=await sb.from('dw_docs').delete().eq('col',c).eq('id',id);if(error)throw error;S[c].delete(id);later()}
const urls={},pend=new Set();let ut=0;
function furl(p){const u=urls[p];if(u&&u.exp>Date.now())return u.url;pend.add(p);clearTimeout(ut);ut=setTimeout(fetchUrls,0);return''}
async function fetchUrls(){const ps=[...pend];pend.clear();if(!ps.length||!sb)return;const {data}=await sb.storage.from(BUCKET).createSignedUrls(ps,3600);(data||[]).forEach(d=>{if(d.signedUrl)urls[d.path]={url:d.signedUrl,exp:Date.now()+3500e3}});later()}
const fileStore={async upload(f){const path=`${curProj()||'office'}/${uid()}-${String(f.name||'file').replace(/[^\w.\-]+/g,'_')}`;const {error}=await sb.storage.from(BUCKET).upload(path,f,{contentType:f.type||undefined});if(error)throw error;return{id:path,sizeBytes:f.size,contentType:f.type}},async delete(p){const {error}=await sb.storage.from(BUCKET).remove([p]);if(error)throw error}};
const errMsg=e=>e&&e.code==='quota_exceeded'?'Storage is full: '+e.message:(e&&e.message)||'Could not save';

/* ---------- forms ---------- */
let F=null;
function field(f,v){
  const id='f-'+f.k,val=v??f.d??'';
  if(f.t==='check')return`<label class="chk ${f.w||''}"><input type="checkbox" id="${id}"${val?' checked':''}> ${esc(f.l)}</label>`;
  let i;
  if(f.t==='select')i=`<select id="${id}">${f.o.map(o=>{const[ov,ol]=Array.isArray(o)?o:[o,o];return`<option value="${esc(ov)}"${String(ov)===String(val)?' selected':''}>${esc(ol)}</option>`}).join('')}</select>`;
  else if(f.t==='area')i=`<textarea id="${id}" rows="3">${esc(val)}</textarea>`;
  else if(f.t==='file')i=`<input type="file" id="${id}" accept="image/*,application/pdf">`;
  else i=`<input id="${id}" type="${f.t==='number'?'text':f.t||'text'}"${f.t==='number'?' inputmode="decimal"':''} value="${esc(val)}"${f.req?' required':''}${f.ph?` placeholder="${esc(f.ph)}"`:''}>`;
  return`<label class="${f.w||''}"><span>${esc(f.l)}</span>${i}</label>`;
}
{const st=[];let ign=0;const sm=HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal=function(){sm.call(this);st.push(this);try{history.pushState({dlg:st.length},'')}catch(e){}
  this.addEventListener('close',()=>{const i=st.indexOf(this);if(i>-1){st.splice(i,1);if(history.state&&history.state.dlg){ign++;history.back()}}},{once:true})};
addEventListener('popstate',()=>{if(ign){ign--;return}const d=st.pop();if(d&&d.open)d.close()})}
function openForm(o){
  F=o;const d=o.data||{};
  $('#dlg').innerHTML=`<form id="frm"><div class="fhead"><h2>${esc(o.title)}</h2><button type="button" class="fx" id="fx" aria-label="Close">×</button></div><div class="grid">${o.fields.map(f=>f.sec?`<h3>${esc(f.sec)}</h3>`:field(f,d[f.k])).join('')}</div><div class="acts">${o.del?'<button type="button" class="ghost danger" id="fdel">Delete</button>':''}<span class="sp"></span><button type="button" class="ghost" id="fcancel">Cancel</button><button class="pri" id="fsave">Save</button></div></form>`;
  $('#dlg').showModal();
}
function readForm(){const v={};F.fields.forEach(f=>{if(f.sec)return;const el=document.getElementById('f-'+f.k);if(!el)return;v[f.k]=f.t==='check'?el.checked:f.t==='file'?el.files[0]||null:f.t==='number'?(el.value.trim()===''?'':num(el.value)):el.value.trim()});return v}
$('#dlg').addEventListener('submit',async e=>{e.preventDefault();const b=$('#fsave');b.disabled=true;b.textContent='Saving…';try{await F.save(readForm());$('#dlg').close();toast('Saved')}catch(x){toast(errMsg(x),5000);b.disabled=false;b.textContent='Save'}});
$('#dlg').addEventListener('click',async e=>{if(e.target.id==='fcancel'||e.target.id==='fx')$('#dlg').close();if(e.target.id==='fdel'&&await ask(F.delMsg||'Delete this for good?')){try{await F.del();$('#dlg').close();toast('Deleted')}catch(x){toast(errMsg(x),5000)}}});
function ask(msg,ok='Delete'){return new Promise(r=>{const c=$('#cfm');c.innerHTML=`<div><p style="margin:0 0 6px;font-size:17px">${esc(msg)}</p><div class="acts" style="margin-top:16px"><span class="sp"></span><button class="ghost" data-a="0">Cancel</button><button class="pri danger" data-a="1">${esc(ok)}</button></div></div>`;c.onclick=e=>{const a=e.target.closest('[data-a]');if(a){c.close();r(a.dataset.a==='1')}};c.oncancel=()=>r(false);c.showModal()})}

const assets={upload:f=>fileStore.upload(f),delete:p=>fileStore.delete(p)};
const curProj=()=>{const h=location.hash.slice(1);return h.startsWith('p-')?h.slice(2):''};
function projForm(p){
  const n=!p;p=p||{status:'Active',start:today(),schedule:SCHED.map(([label,pct])=>({label,pct,due:''}))};
  const d={...p};(p.schedule||[]).slice(0,4).forEach((m,i)=>{d['s'+i+'l']=m.label;d['s'+i+'p']=m.pct||'';d['s'+i+'d']=m.due});
  const fs=[{k:'name',l:'Project name',req:true,w:'full',ph:'e.g. Kumar residence, 3BHK'},{k:'client',l:'Client name'},{k:'phone',l:'Client phone',t:'tel'},{k:'site',l:'Site address',w:'full'},{k:'ptype',l:'Property type',t:'select',o:PTYPE},{k:'area',l:'Area (sq ft)',t:'number'},{k:'status',l:'Status',t:'select',o:STATUS},{k:'source',l:'Lead source',t:'select',o:SRC},
    {sec:'Money'},{k:'contract',l:'Contract value ₹',t:'number'},{k:'budget',l:'Estimated cost ₹ (your budget)',t:'number'},
    {sec:'Timeline'},{k:'start',l:'Start date',t:'date'},{k:'due',l:'Promised handover date',t:'date'},
    {sec:'Client payment schedule (% of contract)'}];
  for(let i=0;i<4;i++)fs.push({k:'s'+i+'l',l:'Milestone '+(i+1),ph:i==3?'Optional':''},{k:'s'+i+'p',l:'Share %',t:'number',ph:'%'},{k:'s'+i+'d',l:'Milestone '+(i+1)+' due date (optional)',t:'date',w:'full'});
  fs.push({k:'notes',l:'Notes',t:'area',w:'full'});
  openForm({title:n?'New project':'Edit project',data:d,fields:fs,
    del:n?null:async()=>{const id=p.id;for(const c of['entries','stages','extras','files'])for(const x of list(c).filter(x=>x.projectId===id)){if(c==='files'&&assets)try{await assets.delete(x.assetId)}catch(e){}await del(c,x.id)}await del('projects',id);location.hash='#projects'},
    delMsg:'Delete this project with all its money entries, stages, extra work and files? This cannot be undone.',
    save:async v=>{
      const sch=[0,1,2,3].map(i=>({label:v['s'+i+'l'],pct:num(v['s'+i+'p']),due:v['s'+i+'d']})).filter(m=>m.label||m.pct);
      const tp=sch.reduce((a,m)=>a+m.pct,0);if(sch.length&&Math.abs(tp-100)>0.01&&!await ask(`Payment milestones add up to ${tp}%, not 100%. Save anyway?`,'Save'))throw new Error('Not saved');
      const o={name:v.name,client:v.client,phone:v.phone,site:v.site,ptype:v.ptype,area:v.area,status:v.status,source:v.source,contract:v.contract,budget:v.budget,start:v.start,due:v.due,schedule:sch,notes:v.notes};
      if(n){const y=(v.start||today()).slice(0,4),k=list('projects').filter(x=>(x.code||'').startsWith('DW-'+y)).length+1;o.code=`DW-${y}-${String(k).padStart(3,'0')}`;o.created=today();if(o.status==='Completed')o.completedOn=today();const id=uid();await put('projects',id,o);ui.tab='overview';location.hash='#p-'+id}
      else{o.code=p.code;o.created=p.created;o.completedOn=o.status==='Completed'?(p.completedOn||today()):'';await put('projects',p.id,o)}
    }});
}
function entryForm(type,e){
  const n=!e;e=e||{type,date:today(),projectId:curProj(),status:'paid',mode:'UPI',category:type==='in'?'Milestone payment':'Material'};type=e.type;
  const P=list('projects').filter(p=>p.status!=='Lost'||p.id===e.projectId).sort((a,b)=>a.name.localeCompare(b.name));
  const fs=[{k:'amount',l:'Amount ₹ (incl. GST)',t:'number',req:true},{k:'date',l:'Date',t:'date',req:true},
    {k:'projectId',l:'Project',t:'select',w:'full',o:[['',type==='in'?'No project':'Office / no project'],...P.map(p=>[p.id,p.name])]},
    {k:'category',l:'Category',t:'select',o:type==='in'?INCAT:OUTCAT},{k:'mode',l:'Paid by',t:'select',o:MODES}];
  if(type==='out')fs.push({k:'vendorId',l:'Vendor (optional)',t:'select',o:[['','No vendor'],...list('vendors').sort((a,b)=>a.name.localeCompare(b.name)).map(v=>[v.id,v.name])]},{k:'status',l:'Payment',t:'select',o:[['paid','Paid'],['due','Bill received, not paid yet']]},{k:'dueDate',l:'Pay by (if unpaid)',t:'date'});
  fs.push({k:'gst',l:'GST in this amount ₹ (optional)',t:'number'},{k:'note',l:'Note',ph:type==='in'?'e.g. 2nd milestone':'e.g. 18 sheets BWP ply'},{k:'bill',l:e.billId?'Replace bill photo or PDF':'Bill photo or PDF (optional)',t:'file',w:'full'});
  openForm({title:(n?'New ':'Edit ')+(type==='in'?'receipt':'expense'),data:e,fields:fs,
    del:n?null:async()=>{if(e.billId){if(assets)try{await assets.delete(e.billId)}catch(x){}for(const f of list('files').filter(f=>f.assetId===e.billId))await del('files',f.id)}await del('entries',e.id)},
    save:async v=>{if(!(v.amount>0))throw new Error('Enter an amount');
      const o={type,amount:v.amount,date:v.date,projectId:v.projectId,category:v.category,mode:v.mode,gst:v.gst,note:v.note,billId:e.billId||''};
      if(type==='out'){o.vendorId=v.vendorId;o.status=v.status;o.dueDate=v.status==='due'?v.dueDate:''}
      if(v.bill){if(!assets)throw new Error('Uploading needs editor access');toast('Uploading bill…',60000);const r=await assets.upload(v.bill);o.billId=r.id;
        const rec={id:uid(),projectId:v.projectId||'',assetId:r.id,name:v.bill.name,type:v.bill.type,size:r.sizeBytes,cat:'Bill',at:today()};await put('files',rec.id,rec);}
      await put('entries',n?uid():e.id,o)}});
}
function vendorForm(v){const n=!v;openForm({title:n?'New vendor':'Edit vendor',data:v||{},fields:[{k:'name',l:'Vendor name',req:true,w:'full'},{k:'cat',l:'Supplies',t:'select',o:OUTCAT.filter(c=>c!=='Office overhead')},{k:'phone',l:'Phone',t:'tel'},{k:'gstin',l:'GSTIN'},{k:'terms',l:'Payment terms',ph:'e.g. 50% advance'},{k:'notes',l:'Notes',t:'area',w:'full'}],
  del:n?null:async()=>{if(list('entries').some(e=>e.vendorId===v.id))throw new Error('This vendor is on expenses. Remove it from them first.');await del('vendors',v.id)},
  save:async x=>put('vendors',n?uid():v.id,{name:x.name,cat:x.cat,phone:x.phone,gstin:x.gstin,terms:x.terms,notes:x.notes})})}
function extraForm(x){const n=!x,pid=curProj();openForm({title:n?'Additional work':'Edit additional work',data:x||{date:today()},fields:[{k:'title',l:'What the client asked for',req:true,w:'full',ph:'e.g. Curtains for living and bedrooms'},{k:'amount',l:'Price to client ₹',t:'number'},{k:'cost',l:'Your estimated cost ₹',t:'number'},{k:'date',l:'Date requested',t:'date'},{k:'approved',l:'Client approved',t:'check'},{k:'note',l:'Note',t:'area',w:'full'}],
  del:n?null:()=>del('extras',x.id),save:v=>put('extras',n?uid():x.id,{projectId:n?pid:x.projectId,title:v.title,amount:v.amount,cost:v.cost,date:v.date,approved:v.approved,note:v.note})})}
function stageForm(s){openForm({title:'Edit stage',data:s,fields:[{k:'title',l:'Stage',req:true,w:'full'},{k:'plan',l:'Planned finish',t:'date'},{k:'doneOn',l:'Finished on',t:'date'},{k:'done',l:'Done',t:'check'},{k:'ord',l:'Order (1 = first)',t:'number'}],
  del:()=>del('stages',s.id),save:v=>put('stages',s.id,{projectId:s.projectId,title:v.title,plan:v.plan,done:v.done,doneOn:v.done?(v.doneOn||today()):'',ord:v.ord===''?s.ord:v.ord})})}

function csv(rows){return rows.map(r=>r.map(x=>{const s=String(x??'');return/[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}).join(',')).join('\n')}
async function save(name,data){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:name.endsWith('.csv')?'text/csv':'application/json'}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}

/* ---------- events ---------- */
const A={
  quick(){const q=$('#qk');q.innerHTML=`<div><h2 style="font-size:22px;margin-bottom:14px">Add</h2><div class="qk"><button data-q="out">Expense or bill<span>Material, labour, transport, anything you spend</span></button><button data-q="in">Client receipt<span>Advance, milestone or final payment</span></button><button data-q="p">New project<span>Enquiry, quote or confirmed job</span></button></div><div class="acts" style="margin-top:14px"><span class="sp"></span><button class="ghost" data-q="x">Close</button></div></div>`;q.onclick=e=>{const b=e.target.closest('[data-q]');if(!b)return;q.close();const k=b.dataset.q;if(k==='p')projForm();else if(k!=='x')entryForm(k)};q.showModal()},
  newProject(){projForm()},
  editProject(){projForm(S.projects.get(curProj()))},
  addEntry(v){entryForm(v)},
  editEntry(id){const e=S.entries.get(id);if(e)entryForm(e.type,e)},
  async markPaid(id){const e=S.entries.get(id);try{await put('entries',id,{...e,status:'paid',paidOn:today()});toast('Marked paid')}catch(x){toast(errMsg(x),5000)}},
  tab(v){ui.tab=v;render()},
  pf(v){ui.pf=v;render()},
  ff(v){ui.ff=v;render()},
  async tick(id,el){const s=S.stages.get(id);try{await put('stages',id,{...s,done:el.checked,doneOn:el.checked?today():''})}catch(x){toast(errMsg(x),5000)}},
  editStage(id){stageForm(S.stages.get(id))},
  async addStage(){const t=$('#st-title').value.trim();if(!t){$('#st-title').focus();return}const pid=curProj(),k=list('stages').filter(s=>s.projectId===pid).length;try{await put('stages',uid(),{projectId:pid,title:t,plan:$('#st-date').value,done:false,doneOn:'',ord:k+1});$('#st-title').value='';$('#st-date').value=''}catch(x){toast(errMsg(x),5000)}},
  async stdStages(){const pid=curProj();try{for(let i=0;i<STD.length;i++)await put('stages',uid(),{projectId:pid,title:STD[i],plan:'',done:false,doneOn:'',ord:i+1});toast('Stages added. Tap Edit to set planned dates.')}catch(x){toast(errMsg(x),5000)}},
  async delFile(id){const f=S.files.get(id);if(!await ask(`Delete ${f.name} from the app?`))return;try{if(assets)await assets.delete(f.assetId);await del('files',id);const b=list('entries').find(e=>e.billId===f.assetId);if(b)await put('entries',b.id,{...b,billId:''});toast('Deleted')}catch(x){toast(errMsg(x),5000)}},
  addExtra(){extraForm()},
  editExtra(id){extraForm(S.extras.get(id))},
  addVendor(){vendorForm()},
  editVendor(id){vendorForm(S.vendors.get(id))},
  csv(){const r=[['Date','Type','Project code','Project','Category','Vendor','Paid by','Status','Pay by','Amount','GST','Note']];moneyRows().forEach(e=>{const p=S.projects.get(e.projectId);r.push([e.date,e.type==='in'?'Receipt':'Expense',p?p.code:'',pname(e.projectId),e.category,vname(e.vendorId),e.mode,e.type==='out'?(e.status==='due'?'Unpaid':'Paid'):'',e.dueDate||'',e.amount,e.gst||'',e.note||''])});save(`dream-woods-money-${today()}.csv`,csv(r))},
  async lock(){document.querySelectorAll('dialog[open]').forEach(d=>d.close());unlocked=false;if(pinGet()&&sb){showForm('pform');render()}else{render();try{await sb.auth.signOut()}catch(e){}}},
  pin(first){openForm({title:first?'Set a quick-unlock PIN':'Change PIN',data:{},fields:[{sec:first?'Use a 4-digit PIN to open the tracker on this device. Your password is still needed on new devices.':'Enter a new 4-digit PIN for this device.'},{k:'p1',l:'4-digit PIN',t:'password'},{k:'p2',l:'Type it again',t:'password'}],
    del:pinGet()?()=>{localStorage.removeItem('dw-pin')}:null,delMsg:'Turn off the PIN on this device? You will sign in with your password instead.',
    save:async v=>{if(!/^\d{4}$/.test(v.p1))throw new Error('Use exactly 4 digits');if(v.p1!==v.p2)throw new Error("The two PINs don't match");const salt=uid()+uid();localStorage.setItem('dw-pin',JSON.stringify({s:salt,h:await sha(salt+v.p1)}))}})},
  pw(){openForm({title:'Change password',data:{},fields:[{sec:'New password for user name dwi, on every device. At least 4 characters.'},{k:'p1',l:'New password',t:'password'},{k:'p2',l:'Type it again',t:'password'}],
    save:async v=>{if((v.p1||'').length<4)throw new Error('Use at least 4 characters');if(v.p1!==v.p2)throw new Error("The two passwords don't match");const {error}=await sb.auth.updateUser({password:PW(v.p1)});if(error)throw new Error(error.message);toast('Password changed')}})},
  theme(){theme=TH[(TH.indexOf(theme)+1)%3];try{localStorage.setItem('dw-theme',theme)}catch(e){}applyTheme();toast({auto:'Theme: automatic (follows your phone)',light:'Theme: light',dark:'Theme: dark'}[theme])},
  async install(){if(!instEv){toast('On iPhone: Share › Add to Home Screen',4000);return}instEv.prompt();await instEv.userChoice;instEv=null;$('#instBtn').hidden=true},
  backup(){const o={exported:today()};COLS.forEach(c=>o[c]=list(c));save(`dream-woods-backup-${today()}.json`,JSON.stringify(o,null,1))}
};
document.addEventListener('click',e=>{const t=e.target.closest('[data-act]');if(!t||t.tagName==='INPUT')return;e.preventDefault();A[t.dataset.act]&&A[t.dataset.act](t.dataset.v,t)});
document.addEventListener('change',async e=>{const t=e.target;
  if(t.dataset&&t.dataset.act==='tick')return A.tick(t.dataset.v,t);
  if(t.id==='pstatus'){const p=S.projects.get(curProj());try{await put('projects',p.id,{...p,status:t.value,completedOn:t.value==='Completed'?(p.completedOn||today()):''});toast('Status: '+t.value)}catch(x){toast(errMsg(x),5000)}}
  if(t.id&&t.id.startsWith('mf-')){ui.mf[t.id.slice(3)]=t.value;render()}
  if(t.id==='up'&&t.files.length){const fs=[...t.files],cat=$('#up-cat').value,pid=curProj();let i=0;try{for(const f of fs){i++;toast(`Uploading ${i} of ${fs.length}…`,60000);const r=await assets.upload(f);const rec={id:uid(),projectId:pid,assetId:r.id,name:f.name,type:f.type||r.contentType,size:r.sizeBytes,cat,at:today()};await put('files',rec.id,rec);}toast(fs.length+' file'+(fs.length>1?'s':'')+' saved')}catch(x){toast((x&&x.message)||'Upload failed',6000)}t.value=''}
});
document.addEventListener('input',e=>{if(e.target.id==='pq'){ui.q=e.target.value;render()}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.target.id==='st-title'||e.target.id==='st-date')){e.preventDefault();A.addStage()}});
let lastP='';addEventListener('hashchange',()=>{const p=curProj();if(p&&p!==lastP){ui.tab='overview';ui.ff='All'}lastP=p;scrollTo(0,0);render()});

/* ---------- sign-in (Supabase) ---------- */
const PW=p=>p.length<6?'dwi-'+p+'-pw':p; // Supabase needs 6+ characters; a short PIN-style password is padded the same way everywhere
$('#lform').addEventListener('submit',async e=>{e.preventDefault();if(!sb){$('#lerr').textContent='Still loading. Try again in a moment.';return}
  const u=$('#lg-user').value.trim(),email=['DWI','DWI ADMIN'].includes(u.toUpperCase())?ADMIN_EMAIL:u,b=$('#lform .add');b.disabled=true;b.textContent='Signing in…';
  const {error}=await sb.auth.signInWithPassword({email,password:PW($('#lg-pass').value)});b.disabled=false;b.textContent='Open tracker';$('#lg-pass').value='';
  if(error){$('#lerr').textContent=/invalid/i.test(error.message)?'Wrong user name or password.':error.message;return}$('#lerr').textContent='';enter();if(!pinGet())setTimeout(()=>A.pin(true),900)});
$('#forgot').addEventListener('click',async()=>{if(!sb)return;const u=$('#lg-user').value.trim(),email=!u||['DWI','DWI ADMIN'].includes(u.toUpperCase())?ADMIN_EMAIL:u;
  const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/'});$('#lerr').textContent=error?error.message:'A link to set your password has been sent to your email. Open it on this device.'});
function showRecovery(){recovery=true;showForm('rform');$('#lock').hidden=false}
$('#rform').addEventListener('submit',async e=>{e.preventDefault();const a=$('#np1').value,b=$('#np2').value;
  if(a.length<4){$('#rerr').textContent='Use at least 4 characters.';return}if(a!==b){$('#rerr').textContent="The two passwords don't match.";return}
  const {error}=await sb.auth.updateUser({password:PW(a)});$('#np1').value='';$('#np2').value='';if(error){$('#rerr').textContent=error.message;return}
  recovery=false;showForm('lform');history.replaceState(null,'',location.pathname+'#dashboard');toast('Password saved');enter()});
let idle;const poke=()=>{clearTimeout(idle);idle=setTimeout(()=>{if(unlocked)A.lock()},30*60000)};['pointerdown','keydown'].forEach(x=>addEventListener(x,poke,true));poke();
async function loadAll(){warn='';let from=0,all=[];for(;;){const {data,error}=await sb.from('dw_docs').select('col,id,data').range(from,from+999);if(error){warn='Could not load your data: '+error.message;break}all=all.concat(data);if(data.length<1000)break;from+=1000}
  if(!warn||all.length){COLS.forEach(c=>S[c]=new Map());all.forEach(r=>S[r.col]&&S[r.col].set(r.id,{...r.data,id:r.id}))}COLS.forEach(c=>got.add(c));later()}
async function enter(){if(recovery)return;unlocked=true;db=true;warn='';render();await loadAll()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&unlocked&&!$('#dlg').open)loadAll()});

/* ---------- quick-unlock PIN (this device only) ---------- */
function pinGet(){try{return JSON.parse(localStorage.getItem('dw-pin')||'null')}catch(e){return null}}
const sha=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(x=>x.toString(16).padStart(2,'0')).join('');
function showForm(f){['lform','rform','pform'].forEach(id=>{const el=$('#'+id);if(el)el.hidden=id!==f});if(f==='pform')setTimeout(()=>$('#pin').focus(),80)}
let ptries=0;
$('#pform').addEventListener('submit',async e=>{e.preventDefault();const P=pinGet(),v=$('#pin').value;$('#pin').value='';
  if(P&&await sha(P.s+v)===P.h){ptries=0;$('#perr').textContent='';enter();return}
  ptries++;if(ptries>=5){ptries=0;$('#perr').textContent='';try{await sb.auth.signOut()}catch(x){}showForm('lform');$('#lerr').textContent='Too many wrong PINs. Sign in with your password.'}else $('#perr').textContent=`Wrong PIN. ${5-ptries} tries left.`});
$('#pin').addEventListener('input',e=>{const t=e.target;t.value=t.value.replace(/\D/g,'').slice(0,4);if(t.value.length===4)$('#pform').requestSubmit()});
$('#usepw').addEventListener('click',async()=>{try{await sb.auth.signOut()}catch(x){}showForm('lform')});

/* ---------- install as app ---------- */
let instEv=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEv=e;$('#instBtn').hidden=false});
addEventListener('appinstalled',()=>{$('#instBtn').hidden=true;toast('Installed. Open Dream-Wood from your home screen.')});
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));

/* ---------- start ---------- */
render();
(async()=>{
  if(!window.supabase){$('#lerr').textContent='Could not load. Check your internet and reload the page.';return}
  sb=supabase.createClient(SB_URL,SB_KEY);
  sb.auth.onAuthStateChange(ev=>{if(ev==='PASSWORD_RECOVERY')showRecovery();if(ev==='SIGNED_OUT'){unlocked=false;showForm('lform');db=null;COLS.forEach(c=>S[c]=new Map());got.clear();render()}});
  if(/type=recovery/.test(location.hash))showRecovery();
  const {data}=await sb.auth.getSession();if(data.session&&!recovery){if(pinGet()){showForm('pform');render()}else enter()}
})();
}
