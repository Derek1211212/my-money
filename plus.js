// Budgets, goals, recurring payments, transfers, PIN, reminders and export
function plus(){
  data.budgets=data.budgets||{};data.goals=data.goals||[];data.recurring=data.recurring||[];
  const now=new Date(), thisMonth=dayKey(now).slice(0,7);
  const month=data.log.filter(e=>dayKey(new Date(e.date)).startsWith(thisMonth));
  const spent=x=>total(month.filter(e=>e.type==='expense'&&(!x||e.exp===x)));
  $('budgetBars').innerHTML=EXPENSES.filter(x=>data.budgets[x]).map(x=>{
    const s=spent(x), b=data.budgets[x], cls=s>b?'over':s>=b*.8?'near':'';
    return row(x,fmt(s)+' / '+fmt(b),s,b,s>b?'Over by '+fmt(s-b):fmt(b-s)+' left').replace('class="chart"',`class="chart ${cls}"`);
  }).join('')||'<li>Set a limit below to start.</li>';
  const income=total(month.filter(e=>e.type==='income')), out=spent();
  $('flow').innerHTML=stat('Income',fmt(income))+stat('Spending',fmt(out))+stat('Income less spending',fmt(income-out));
  $('goals').innerHTML=data.goals.map((g,i)=>{
    const have=data.accounts[g.acc].bal, left=Math.max(0,g.target-have), d=new Date(g.date+'T12:00');
    const months=Math.max(1,(d.getFullYear()-now.getFullYear())*12+d.getMonth()-now.getMonth());
    const note=!left?'Reached':g.date<dayKey(now)?'Date passed, '+fmt(left)+' to go':fmt(Math.ceil(left/months))+' a month needed';
    return row(esc(g.name),fmt(have)+' / '+fmt(g.target),have,g.target,note+`. <button class="alt" data-goal="${i}">Remove</button>`);
  }).join('')||'<li>No goals yet.</li>';
  $('recur').innerHTML=data.recurring.map((r,i)=>`<li><span>${esc(r.name)} ${fmt(r.amt)}<small>${r.last?'Last paid '+r.last:'Not paid yet'}</small></span><span><button data-pay="${i}">Pay</button> <button class="alt" data-drop="${i}">Remove</button></span></li>`).join('')||'<li>No recurring payments yet.</li>';
  const old=!data.backupAt||Date.now()-data.backupAt>14*864e5;
  $('remind').hidden=!(old&&data.log.length);
  $('remind').textContent='Backup due: go to Settings and tap Download backup.';
}
const opts=()=>data.accounts.map((a,i)=>`<option value="${i}">${a.name}</option>`).join('');
for(const id of ['mFrom','mTo','gAcc','rAcc'])$(id).innerHTML=opts();
$('rExp').innerHTML=$('exp').innerHTML;
$('budgets').innerHTML=EXPENSES.map((x,i)=>`<label>${x} limit (GH₵)<input id="u${i}" type="number" inputmode="decimal" value="${(data.budgets?.[x]||0)/100||''}"></label>`).join('');
$('saveBudgets').onclick=()=>{EXPENSES.forEach((x,i)=>data.budgets[x]=Math.max(0,toP($('u'+i).value)||0));save();toast('Budgets saved')};
$('addGoal').onclick=()=>{
  const name=$('gName').value.trim(), target=toP($('gAmt').value), date=$('gDate').value;
  if(!name||!(target>0)||!date)return toast('Enter a name, target and date');
  data.goals.push({name,target,date,acc:+$('gAcc').value});$('gName').value=$('gAmt').value='';save();
};
$('goals').onclick=e=>{const i=e.target.dataset.goal;if(i!==undefined){data.goals.splice(i,1);save()}};
$('addRecur').onclick=()=>{
  const name=$('rName').value.trim(), amt=toP($('rAmt').value);
  if(!name||!(amt>0))return toast('Enter a name and amount');
  data.recurring.push({name,amt,exp:$('rExp').value,acc:+$('rAcc').value});$('rName').value=$('rAmt').value='';save();
};
$('recur').onclick=e=>{
  const {pay,drop}=e.target.dataset;
  if(drop!==undefined){data.recurring.splice(drop,1);save()}
  if(pay===undefined)return;
  const r=data.recurring[pay];openExpense();
  $('exp').value=r.exp;$('from').value=r.acc;$('amt').value=r.amt/100;$('note').value=r.name;
  paying=r;
};
let paying=null;
$('save').addEventListener('click',()=>{if(paying&&!$('expDlg').open){paying.last=dayKey(new Date());paying=null;save()}});
$('expDlg').addEventListener('close',()=>setTimeout(()=>paying=null));
$('move').onclick=()=>{$('moveDlg').querySelector('.msg').textContent='';$('moveDlg').showModal()};
$('mClose').onclick=()=>$('moveDlg').close();
$('mSave').onclick=()=>{
  const src=+$('mFrom').value, acc=+$('mTo').value, amt=toP($('mAmt').value), fee=toP($('mFee').value)||0;
  if(src===acc)return toast('Choose two different accounts');
  if(!(amt>0)||fee<0)return toast('Enter a valid amount');
  if(amt+fee>data.accounts[src].bal)return toast('Not enough in '+data.accounts[src].name);
  data.accounts[src].bal-=amt+fee;data.accounts[acc].bal+=amt;
  entry({type:'transfer',src,acc,amt});
  if(fee)data.log.unshift({id:Date.now()+1,date:new Date().toISOString(),type:'expense',exp:'Other expenditure',acc:src,amt:fee,note:'Transfer fee'});
  $('mAmt').value=$('mFee').value='';$('moveDlg').close();save();setupForm();toast('Transfer saved');
};
const hash=async p=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('myMoney'+p)))).join(',');
function lock(){if(!data.pin)return;document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('pinTry').value='';$('lock').hidden=false}
$('pinTry').oninput=async e=>{
  const v=e.target.value;if(v.length<4)return;
  if(await hash(v)===data.pin)$('lock').hidden=true;else{e.target.value='';toast('Wrong PIN')}
};
$('savePin').onclick=async()=>{
  const v=$('pinNew').value;
  if(v&&!/^\d{4}$/.test(v))return toast('Use exactly 4 digits');
  data.pin=v?await hash(v):undefined;$('pinNew').value='';save();toast(v?'PIN set':'PIN removed');
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)lock()});
$('csv').onclick=()=>{
  const cell=v=>{v=String(v??'');if(/^[=+@-]/.test(v)&&isNaN(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
  const name=i=>data.accounts[i]?.name||'';
  const rows=[['Date','Type','Item or source','From','To','Amount GHS','Note'],
    ...data.log.filter(e=>e.ok!==false).map(e=>[dayKey(new Date(e.date)),e.type,e.type==='expense'?e.exp:e.type==='income'?e.src:'',
      e.type==='expense'?name(e.acc):e.type==='transfer'?name(e.src):e.type==='auto'?SOURCE:'',e.type==='expense'?'':name(e.acc),(e.amt/100).toFixed(2),e.note]),
    [],['Account','Balance GHS'],...data.accounts.map(a=>[a.name,(a.bal/100).toFixed(2)])];
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv'}));
  link.download='my-money-'+dayKey(new Date())+'.csv';link.click();
};
render();lock();
