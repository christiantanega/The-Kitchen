const $ = id => document.getElementById(id);
const courts = [
  ['Court 01','Outdoor','Hard court',20,'#254c39','#47895d'],
  ['Court 02','Outdoor','Hard court',20,'#1e3b58','#3e75ac'],
  ['Court 03','Indoor','Cushioned',25,'#3b3053','#8062a1']
];
const start = new Date();
start.setHours(0,0,0,0);
const hours = Array.from({length:15},(_,i)=>i+7);
let day = 1, week = 0, court = 0;
const selected = new Set();
const dateAt = offset => {const d=new Date(start);d.setDate(d.getDate()+offset);return d};
const fmt = (d,options) => d.toLocaleDateString('en-US',options);
const key = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const time = h => `${h%12||12}:00 ${h<12?'AM':'PM'}`;
const endOf = r => r.endHour ?? r.hour+1;
const timeRange = r => `${time(r.hour)} – ${time(endOf(r))}`;
const store = 'rallyclub.bookings.v1';
const demoSession = 'rallyclub.demo';
// shortcut: local demo only, use server-side sessions and booking ownership for real accounts.
let signedIn=false;
try{signedIn=sessionStorage.getItem(demoSession)==='1'}catch{}
function setDemoSession(active){
  signedIn=active;
  try{
    if(active)sessionStorage.setItem(demoSession,'1');
    else sessionStorage.removeItem(demoSession);
  }catch{}
}
function records(){
  const list=JSON.parse(localStorage.getItem(store)||'[]');
  if(!Array.isArray(list)) throw Error('Invalid bookings');
  return list.filter(r=>r && courts[r.court] && Number.isInteger(r.court) && hours.includes(r.hour) && (r.endHour===undefined || (Number.isInteger(r.endHour) && r.endHour>r.hour && hours.includes(r.endHour-1))) && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && /^RC-[A-F0-9]{8}$/.test(r.id));
}
let saved=[];
function refresh(error='error'){try{saved=records();return true}catch{$(error).textContent='Bookings could not be loaded. Check browser storage and try again.';return false}}
function available(h){
  const d=dateAt(day);d.setHours(h);
  return d>new Date() && (h+d.getDate()+court*2)%7!==0 && !saved.some(r=>r.date===key(d)&&r.court===court&&r.hour<=h&&h<endOf(r));
}
function selectedBlocks(){
  const blocks=[];
  for(const hour of hours){
    if(!selected.has(hour))continue;
    const last=blocks[blocks.length-1];
    if(last?.endHour===hour)last.endHour++;
    else blocks.push({hour,endHour:hour+1});
  }
  return blocks;
}
function art(c){
  return `<svg aria-hidden="true" viewBox="0 0 240 100">
    <g transform="matrix(1.12 -.30 .8 .59 23 46)">
      <rect width="123" height="71" y="6" fill="#090e12"/>
      <rect width="123" height="71" y="3" fill="${c[4]}"/>
      <rect width="123" height="71" fill="${c[5]}"/>
      <path d="M43 7h37v57H43z" fill="#ffffff30"/>
      <path d="M8 7h107v57H8zM43 7v57M80 7v57M8 35h35m37 0h35" fill="none" stroke="#fff" stroke-width="1.4"/>
    </g>
    <path d="m92 28 56 41v-11L92 17z" fill="#091217d9"/>
    <path d="m92 17 56 41" stroke="#fff" stroke-width="1.7"/>
    <path d="M92 30V15m56 56V56" stroke="#0a1013" stroke-width="3"/>
  </svg>`;
}
function render(){
  const open=hours.filter(available);
  for(const h of selected)if(!open.includes(h))selected.delete(h);
  const count=selected.size;
  const d=dateAt(day), c=courts[court];
  $('month').textContent=fmt(dateAt(week*7),{month:'short',year:'numeric'});
  $('prev').disabled=week===0;$('next').disabled=week===7;
  $('days').innerHTML=Array.from({length:7},(_,i)=>{const n=week*7+i, date=dateAt(n);return `<button data-day="${n}" aria-label="${date.toDateString()}" aria-pressed="${day===n}">${fmt(date,{weekday:'short'})}<strong>${date.getDate()}</strong></button>`}).join('');
  $('courts').innerHTML=courts.map((c,i)=>`<button class="court" data-court="${i}" aria-pressed="${i===court}" style="--bg:${c[4]}">
    <span class="mini">${art(c)}</span><span class="radio" aria-hidden="true"></span>
    <span class="courtinfo"><strong>${c[0]}</strong><span class="rate">$${c[3]}/hr</span>
    <span class="kind">${c[1]} · ${c[2]}</span></span>
  </button>`).join('');
  $('slots').innerHTML=hours.map(h=>`<button data-hour="${h}" aria-pressed="${selected.has(h)}" ${open.includes(h)?'':'disabled'}>${time(h)}</button>`).join('');
  $('summary').innerHTML=[['Court',c[0]],['Date',fmt(d,{weekday:'short',month:'short',day:'numeric'})],['Times',selectedBlocks().map(timeRange).join(', ')||(open.length?'None selected':'No times available')],['Duration',`${count*60} minutes`]].map(([k,v])=>`<div class="row"><span>${k}</span><strong>${v}</strong></div>`).join('');
  $('price').textContent=`$${c[3]*count}.00`;$('confirm').disabled=!count;
  $('openBookings').textContent=signedIn?'My bookings':'Demo sign in';
  $('confirmLabel').textContent=signedIn?'Confirm booking':'Sign in to book';
  $('accountNote').textContent=signedIn?'Demo account · No payment required.':'Demo account only. No password needed.';
}
function pick(group,field,change){$(group).onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;$('error').textContent='';change(Number(b.dataset[field]));render();$(group).querySelector(`[data-${field}="${b.dataset[field]}"]`).focus()}}
pick('days','day',n=>{if(day!==n)selected.clear();day=n});
pick('courts','court',n=>{if(court!==n)selected.clear();court=n});
pick('slots','hour',n=>{if(selected.has(n))selected.delete(n);else if(available(n))selected.add(n)});
function move(n){week+=n;day=week*7;selected.clear();$('error').textContent='';render()}
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
function receipt(r,canCancel=false){
  const c=courts[r.court], date=fmt(new Date(r.date+'T12:00:00'),{month:'long',day:'numeric',year:'numeric'});
  const range=timeRange(r);
  return `<div class="receipt"><small>${r.id}</small><p><strong>${c[0]} · ${c[1]}</strong></p><p>${date}</p><p>${range} · $${c[3]*(endOf(r)-r.hour)}.00</p>${canCancel?`<button class="cancel" data-cancel="${r.id}" aria-label="Cancel reservation for ${c[0]}, ${date}, ${range}">Cancel reservation</button>`:''}</div>`;
}
function show(title,html){$('dialogMessage').textContent='';$('dialogTitle').textContent=title;$('dialogBody').innerHTML=html;$('modal').showModal()}
$('confirm').onclick=()=>{
  $('error').textContent='';
  if(!selected.size)return;
  if(!signedIn){setDemoSession(true);render();return}
  if(!refresh())return;
  if([...selected].some(h=>!available(h))){render();$('error').textContent='A selected time is no longer available. Review your times before confirming.';return}
  const date=key(dateAt(day));
  const bookings=selectedBlocks().map(block=>({date,court,...block,id:'RC-'+Array.from(crypto.getRandomValues(new Uint8Array(4)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase()}));
  const next=[...saved,...bookings];
  try{localStorage.setItem(store,JSON.stringify(next))}catch{$('error').textContent='Unable to save this booking. Check browser storage and try again.';return}
  saved=next;selected.clear();render();show('Booking confirmed!',`<p>Your court is reserved. See you out there.</p>${bookings.map(r=>receipt(r)).join('')}`);
};
function bookingList(){
  const account='<div class="receipt"><p><strong>Demo Player</strong> · Sample account</p><button class="cancel" data-account="sign-out">Sign out</button></div>';
  return account+(saved.length?[...saved].reverse().map(r=>receipt(r,true)).join(''):'<p>No bookings yet. Choose a court and time to reserve your first session.</p>');
}
$('openBookings').onclick=()=>{
  if(!signedIn){setDemoSession(true);render();return}
  if(refresh()){render();show('My bookings',bookingList())}
};
$('dialogBody').onclick=e=>{
  if(!signedIn)return;
  const action=e.target.closest('button')?.dataset;
  if(action?.account==='sign-out'){
    setDemoSession(false);selected.clear();render();$('modal').close();$('openBookings').focus();return;
  }
  const id=action?.cancel;
  if(!id||!window.confirm(`Cancel reservation ${id}?`))return;
  if(!refresh('dialogMessage'))return;
  const matches=saved.filter(r=>r.id===id);
  if(matches.length>1){$('dialogMessage').textContent='This reservation could not be identified. No bookings were changed.';return}
  if(matches.length){
    const next=saved.filter(r=>r.id!==id);
    try{localStorage.setItem(store,JSON.stringify(next))}catch{$('dialogMessage').textContent='Unable to cancel this reservation. Check browser storage and try again.';return}
    saved=next;
  }
  $('close').focus();
  $('dialogBody').innerHTML=bookingList();
  $('dialogMessage').textContent=matches.length?'Reservation canceled.':'This reservation is no longer in My bookings.';
  render();
};
$('close').onclick=()=>$('modal').close();
window.addEventListener('storage',()=>{refresh();render()});
refresh();render();
