const KEY='myMoney';
const EXPENSES=['Mom','Household','Personal','Transport','Airtime / Bundle','Other expenditure'];
const NAMES=['Long term investment','Retirement money','GT Bank','First Bank Ghana','First Atlantic Bank','Mobile Money','Mobile money savings','Achieve app savings','Cash'];
const LOCKED=['Long term investment','Retirement money','Achieve app savings'];
const $=id=>document.getElementById(id);

// Money is stored in pesewas (whole numbers) to avoid rounding errors
let data=JSON.parse(localStorage.getItem(KEY)||'null')||{
  accounts:NAMES.map(n=>({name:n,bal:0,liquid:!LOCKED.includes(n)})),log:[]};
let hide=localStorage.getItem('myMoneyHide')==='1';
const fmt=p=>hide?'GH₵ ••••':'GH₵ '+(p/100).toLocaleString('en-GH',{minimumFractionDigits:2,maximumFractionDigits:2});
const toP=v=>Math.round(parseFloat(v)*100);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const sum=list=>list.reduce((t,x)=>t+x,0);
function toast(m){const box=document.querySelector('dialog[open] .msg');if(box){box.textContent=m;return}$('toast').textContent=m;clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').textContent='',2500)}
function save(){localStorage.setItem(KEY,JSON.stringify(data));render()}
function entry(e){data.log.unshift({id:Date.now(),date:new Date().toISOString(),...e})}

function render(){
  const total=sum(data.accounts.map(a=>a.bal));
  const liq=sum(data.accounts.filter(a=>a.liquid).map(a=>a.bal));
  const pct=total>0?Math.max(0,Math.min(100,Math.round(liq/total*100))):0;
  $('total').textContent=fmt(total);$('liquid').textContent=fmt(liq);
  $('locked').textContent=fmt(total-liq);$('pct').textContent=pct+'%';
  $('ring').style.setProperty('--p',pct+'%');
  $('accounts').innerHTML=data.accounts.map((a,i)=>`<li data-i="${i}" tabindex="0"><span>${a.name}<small>${a.liquid?'Liquid':'Locked'}</small></span><b>${fmt(a.bal)}</b></li>`).join('');
  const keep=$('from').value;
  $('from').innerHTML=data.accounts.map((a,i)=>`<option value="${i}">${a.name} (${fmt(a.bal)})</option>`).join('');
  if(keep)$('from').value=keep;
  if(typeof plus==='function')plus();
  const now=new Date(), mine=data.log.filter(e=>{const d=new Date(e.date);return e.type==='expense'&&d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear()});
  $('month').innerHTML=EXPENSES.map(x=>`<li><span>${x}</span><b>${fmt(sum(mine.filter(e=>e.exp===x).map(e=>e.amt)))}</b></li>`).join('')+`<li><b>Total</b><b>${fmt(sum(mine.map(e=>e.amt)))}</b></li>`;
  $('log').innerHTML=data.log.map(e=>{
    const day=new Date(e.date).toLocaleDateString('en-GB');
    const del=`<button class="alt" data-undo="${e.id}">Delete</button>`;
    if(e.type==='income')return `<li><span>${e.src} ${fmt(e.amt)}<small>Into ${data.accounts[e.acc].name}, ${day}</small></span>${del}</li>`;
    if(e.type==='transfer')return `<li><span>Transfer ${fmt(e.amt)}<small>${data.accounts[e.src].name} to ${data.accounts[e.acc].name}, ${day}</small></span>${del}</li>`;
    if(e.type==='auto')return `<li><span>${e.ok?'':'Declined: '}${fmt(e.amt)} to ${data.accounts[e.acc].name}<small>Standing order, ${day}${e.ok?'':', not enough in Mobile Money'}</small></span></li>`;
    return e.type==='expense'
      ?`<li><span>Dr ${e.exp} ${fmt(e.amt)}<small>Cr ${data.accounts[e.acc].name}, ${day} ${esc(e.note)}</small></span><span><button class="alt" data-edit="${e.id}">Edit</button> <button class="alt" data-undo="${e.id}">Delete</button></span></li>`
      :`<li><span>${data.accounts[e.acc].name}<small>Balance ${e.amt<0?'reduced':'increased'} by ${fmt(Math.abs(e.amt))}, ${day}</small></span></li>`;
  }).join('')||'<li>No entries yet. Record an expense on Home.</li>';
  document.body.classList.toggle('private',hide);
  $('eye').textContent=hide?'🙈':'👁';
  $('eye').setAttribute('aria-label',hide?'Show balances':'Hide balances');
  insights();
}
// A horizontal bar row: label, value and length relative to max
const row=(label,value,v,max,note='')=>`<li class="chart"><span>${label}</span><b>${value}</b><div class="bar"><i style="width:${max?v/max*100:0}%"></i></div>${note?`<small>${note}</small>`:''}</li>`;
const stat=(label,value)=>`<li><span>${label}</span><b>${value}</b></li>`;
const total=list=>sum(list.map(e=>e.amt));

function insights(){
  const now=new Date(), all=data.log.filter(e=>e.type==='expense');
  const monthStart=back=>new Date(now.getFullYear(),now.getMonth()-back,1);
  const between=(a,b)=>all.filter(e=>{const d=new Date(e.date);return d>=a&&d<b});

  // Which item takes the most
  const n=+$('period').value;
  const list=n?between(monthStart(n-1),monthStart(-1)):all, spent=total(list);
  const items=EXPENSES.map(x=>[x,total(list.filter(e=>e.exp===x))]).sort((a,b)=>b[1]-a[1]);
  const pc=v=>spent?Math.round(v/spent*100):0;
  $('top').textContent=spent?`${items[0][0]} takes the most: ${pc(items[0][1])}% of your spending.`:'No expenses in this period yet.';
  $('share').innerHTML=items.map(([x,v])=>row(x,fmt(v),v,items[0][1],pc(v)+'% of spending')).join('');

  // Six month trend
  const months=[5,4,3,2,1,0].map(b=>[monthStart(b).toLocaleDateString('en-GB',{month:'short',year:'numeric'}),total(between(monthStart(b),monthStart(b-1)))]);
  const max=Math.max(...months.map(m=>m[1]));
  $('trend').innerHTML=months.map(([m,v])=>row(m,fmt(v),v,max)).join('');

  // Habits
  const thisM=total(between(monthStart(0),monthStart(-1)));
  const lastSame=total(between(monthStart(1),new Date(now.getFullYear(),now.getMonth()-1,Math.min(now.getDate(),new Date(now.getFullYear(),now.getMonth(),0).getDate())+1)));
  const daysInMonth=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
  const recent=all.filter(e=>now-new Date(e.date)<90*864e5);
  const days=recent.length?Math.ceil((now-new Date(recent[recent.length-1].date))/864e5):0;
  const daily=days>=7?total(recent)/days:0;
  const liq=sum(data.accounts.filter(a=>a.liquid).map(a=>a.bal));
  const big=list.reduce((m,e)=>!m||e.amt>m.amt?e:m,null);
  const need='Needs a week of entries';
  $('stats').innerHTML=
    stat('Against same days last month',lastSame?`${thisM>=lastSame?'Up':'Down'} ${Math.round(Math.abs(thisM-lastSame)/lastSame*100)}%`:'No data for last month')+
    stat('Average spend per day',daily?fmt(Math.round(daily)):need)+
    stat('Likely total this month',daily?fmt(Math.round(thisM+daily*(daysInMonth-now.getDate()))):need)+
    stat('Liquid money would last',daily?`About ${Math.floor(liq/daily)} days`:need)+
    stat('Biggest expense in period',big?`${big.exp}, ${fmt(big.amt)}`:'None yet');
}

// Daily standing orders from Mobile Money
const SOURCE='Mobile Money';
const dayKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function prepareOrders(){
  data.orders=data.orders||[{to:'Achieve app savings',amt:500,on:true},{to:'Mobile money savings',amt:200,on:true}];
  // First deduction is the day after this feature is first opened
  data.lastRun=data.lastRun||dayKey(new Date());
}
// Applies every day not yet processed, including days the app was closed
function runOrders(){
  prepareOrders();
  const today=dayKey(new Date()), from=data.accounts.findIndex(a=>a.name===SOURCE);
  let done=0,declined=0;
  const d=new Date(data.lastRun+'T12:00');
  while(dayKey(d)<today){
    d.setDate(d.getDate()+1);
    for(const o of data.orders){
      const to=data.accounts.findIndex(a=>a.name===o.to);
      if(!o.on||!(o.amt>0)||from<0||to<0)continue;
      const ok=data.accounts[from].bal>=o.amt;
      if(ok){data.accounts[from].bal-=o.amt;data.accounts[to].bal+=o.amt;done++}else declined++;
      data.log.unshift({id:d.getTime()+to,date:d.toISOString(),type:'auto',acc:to,amt:o.amt,ok});
    }
    data.lastRun=dayKey(d);
  }
  save();setupForm();
  if(done||declined)toast(`Standing orders: ${done} paid, ${declined} declined`);
}
function ordersForm(){
  $('orders').innerHTML=data.orders.map((o,i)=>`<label>Daily to ${o.to} (GH₵)<input type="number" step="0.01" min="0" inputmode="decimal" id="o${i}" value="${o.amt/100}"></label><label><input type="checkbox" id="on${i}" ${o.on?'checked':''}>Active</label>`).join('');
}

function setupForm(){
  $('setup').innerHTML=data.accounts.map((a,i)=>`<label>${a.name}<input type="number" step="0.01" inputmode="decimal" id="b${i}" value="${a.bal/100}"></label><label><input type="checkbox" id="l${i}" ${a.liquid?'checked':''}>Liquid</label>`).join('');
}

$('period').onchange=insights;
$('eye').onclick=()=>{hide=!hide;localStorage.setItem('myMoneyHide',hide?'1':'0');render()};
function openExpense(x){
  editId=x?x.id:0;$('expDlg').querySelector('.msg').textContent='';
  $('date').value=dayKey(x?new Date(x.date):new Date());
  $('amt').value=x?x.amt/100:'';$('note').value=x?x.note:'';
  if(x){$('exp').value=x.exp;$('from').value=x.acc}
  $('expDlg').showModal();
}
$('open').onclick=()=>openExpense();
$('expClose').onclick=()=>$('expDlg').close();
document.body.dataset.tab='home';
$('exp').innerHTML=EXPENSES.map(x=>`<option>${x}</option>`).join('');
let editId=0;
function reverse(x){
  if(x.type==='expense')data.accounts[x.acc].bal+=x.amt;
  else{data.accounts[x.acc].bal-=x.amt;if(x.type==='transfer')data.accounts[x.src].bal+=x.amt}
}
const sortLog=()=>data.log.sort((a,b)=>b.date.localeCompare(a.date));
$('save').onclick=()=>{
  const amt=toP($('amt').value), i=+$('from').value, a=data.accounts[i], day=$('date').value;
  const old=data.log.find(l=>l.id===editId);
  if(!(amt>0))return toast('Enter an amount above zero');
  if(!day||day>dayKey(new Date()))return toast('Choose today or an earlier date');
  if(amt>a.bal+(old&&old.acc===i?old.amt:0))return toast('Not enough in '+a.name);
  if(old){reverse(old);data.log=data.log.filter(l=>l!==old)}
  a.bal-=amt;
  entry({type:'expense',exp:$('exp').value,acc:i,amt,note:$('note').value.trim(),date:new Date(day+'T12:00').toISOString()});
  sortLog();$('amt').value=$('note').value='';editId=0;
  $('expDlg').close();save();toast('Expense saved');
};
let sel=0;
$('accounts').onclick=e=>{
  const li=e.target.closest('li');if(!li)return;
  sel=+li.dataset.i;$('dlg').querySelector('.msg').textContent='';$('dName').textContent=data.accounts[sel].name;$('dAmt').value='';$('dlg').showModal();
};
$('accounts').onkeydown=e=>{if(e.key==='Enter')e.target.click()};
function change(isSet){
  const v=toP($('dAmt').value), a=data.accounts[sel];
  if(isNaN(v)||v<0||(!isSet&&v===0))return toast('Enter a valid amount');
  const diff=isSet?v-a.bal:v;
  a.bal+=diff;entry(isSet?{type:'balance',acc:sel,amt:diff}:{type:'income',src:$('src').value,acc:sel,amt:diff});
  $('dlg').close();save();setupForm();toast('Balance updated');
}
$('dAdd').onclick=()=>change(false);
$('dSet').onclick=()=>change(true);
$('dClose').onclick=()=>$('dlg').close();
$('log').onclick=e=>{
  const ed=data.log.find(l=>l.id===+e.target.dataset.edit);
  if(ed){openExpense(ed);return}
  const id=+e.target.dataset.undo;if(!id)return;
  // two taps to delete
  if(e.target.textContent==='Delete'){e.target.textContent='Tap again';return}
  const x=data.log.find(l=>l.id===id);
  reverse(x);
  data.log=data.log.filter(l=>l.id!==id);
  save();setupForm();toast('Entry deleted and balances restored');
};
$('saveSetup').onclick=()=>{
  data.accounts.forEach((a,i)=>{a.bal=toP($('b'+i).value)||0;a.liquid=$('l'+i).checked});
  save();toast('Balances saved');
};
$('backup').onclick=()=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify({...data,pin:undefined})],{type:'application/json'}));
  link.download='money-backup-'+new Date().toISOString().slice(0,10)+'.json';
  link.click();
  data.backupAt=Date.now();save();
};
$('restore').onchange=async e=>{
  try{
    const d=JSON.parse(await e.target.files[0].text());
    if(!Array.isArray(d.accounts)||!Array.isArray(d.log))throw 0;
    d.pin=data.pin;data=d;prepareOrders();ordersForm();runOrders();toast('Backup restored');
  }catch{toast('That file is not a valid backup')}
};
document.querySelector('nav').onclick=e=>{
  const t=e.target.dataset.tab;if(!t)return;
  document.querySelectorAll('section').forEach(s=>s.hidden=s.id!==t);
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b===e.target));
  if(t==='settings')setupForm();
  document.body.dataset.tab=t;scrollTo(0,0);
};
$('saveOrders').onclick=()=>{
  data.orders.forEach((o,i)=>{o.amt=toP($('o'+i).value)||0;o.on=$('on'+i).checked});
  save();toast('Standing orders saved');
};
prepareOrders();ordersForm();runOrders();
// Check again when you return to the app, or if it stays open past midnight
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&dayKey(new Date())>data.lastRun)runOrders()});
setInterval(()=>{if(dayKey(new Date())>data.lastRun)runOrders()},60000);
navigator.storage?.persist?.();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
