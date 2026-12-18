const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const test=require('node:test');
const store='rallyclub.bookings.v1';
function setup(initial=[],approve=true,signedIn=true){
  let nodes={};
  const data=new Map([[store,JSON.stringify(initial)]]),session=new Map();
  if(signedIn)session.set('rallyclub.demo','1');
  const get=id=>nodes[id]??={showModal(){this.open=true},close(){this.open=false},focus(){},querySelector(){return {focus(){}}}};
  const click=(group,dataset)=>get(group).onclick?.({target:{closest:()=>({dataset})}});
  class FixedDate extends Date {constructor(...args){super(...(args.length?args:[2026,11,14,12]))}}
  const reload=()=>{
    nodes={};
    vm.runInNewContext(fs.readFileSync('app.js','utf8'),{Date:FixedDate,document:{getElementById:get},crypto:require('node:crypto').webcrypto,localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},sessionStorage:{getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)},window:{addEventListener(){},confirm:()=>approve}});
  };
  reload();
  return {get,click,reload,records:()=>JSON.parse(data.get(store)),replace:records=>data.set(store,JSON.stringify(records))};
}
const booking={date:'2026-12-15',court:0,hour:9,id:'RC-00000001'};
const other={...booking,hour:11,id:'RC-00000002'};

test('signing in from the booking summary keeps the selected time without booking it yet',()=>{
  const {get,click,records}=setup([],true,false);
  click('slots',{hour:'9'});
  get('confirm').onclick();
  assert.deepEqual(records(),[]);
  assert.match(get('openBookings').textContent,/My bookings/);
  assert.match(get('slots').innerHTML,/data-hour="9" aria-pressed="true"/);
  get('confirm').onclick();
  assert.equal(records()[0].hour,9);
});

test('demo sign-in survives reload; signing out hides bookings without deleting them',()=>{
  const {get,click,reload,records}=setup([booking],true,false);
  get('openBookings').onclick();
  reload();
  get('openBookings').onclick();
  assert.match(get('dialogBody').innerHTML,/RC-00000001/);
  click('dialogBody',{account:'sign-out'});
  reload();
  assert.match(get('openBookings').textContent,/Demo sign in/);
  click('dialogBody',{cancel:booking.id});
  assert.deepEqual(records(),[booking]);
});

test('books multiple selected times in one confirmation, with the correct total',()=>{
  const {get,click,records}=setup();
  assert.match(get('courts').innerHTML,/Court 03/);
  click('slots',{hour:'8'});
  click('slots',{hour:'9'});
  click('slots',{hour:'11'});
  click('slots',{hour:'8'});
  assert.match(get('summary').innerHTML,/120 minutes/);
  assert.equal(get('price').textContent,'$40.00');
  get('confirm').onclick();
  assert.equal(get('dialogTitle').textContent,'Booking confirmed!');
  assert.deepEqual(records().map(r=>r.hour),[9,11]);
  for(const r of records()){
    assert.match(get('slots').innerHTML,new RegExp(`data-hour="${r.hour}"[^>]+disabled`));
    assert.ok(get('dialogBody').innerHTML.includes(r.id));
  }
  assert.equal(get('confirm').disabled,true);
});

test('clears the selection when the court changes',()=>{
  const {get,click}=setup();
  click('slots',{hour:'9'});
  click('courts',{court:'1'});
  assert.equal(get('confirm').disabled,true);
});

test('groups consecutive slots into one reservation even when selected out of order',()=>{
  const {get,click,records}=setup();
  for(const hour of ['12','10','8','9'])click('slots',{hour});
  assert.match(get('summary').innerHTML,/8:00 AM – 11:00 AM/);
  assert.equal(get('price').textContent,'$80.00');
  get('confirm').onclick();
  assert.equal(records().length,2);
  assert.match(get('dialogBody').innerHTML,/8:00 AM – 11:00 AM · \$60\.00/);
  assert.match(get('dialogBody').innerHTML,/12:00 PM – 1:00 PM · \$20\.00/);
});

test('cancels an entire saved block without affecting a separate reservation',()=>{
  const block={...booking,hour:8,endHour:11};
  const {get,click,records}=setup([block,other]);
  get('openBookings').onclick();
  for(const hour of [8,9,10])assert.match(get('slots').innerHTML,new RegExp(`data-hour="${hour}"[^>]+disabled`));
  assert.match(get('dialogBody').innerHTML,/8:00 AM – 11:00 AM/);
  click('dialogBody',{cancel:block.id});
  assert.deepEqual(records(),[other]);
  for(const hour of [8,9,10])assert.doesNotMatch(get('slots').innerHTML,new RegExp(`data-hour="${hour}"[^>]+disabled`));
  assert.match(get('slots').innerHTML,/data-hour="11"[^>]+disabled/);
});

test('keeps an existing Court 01 7 PM reservation separate from a new 5–7 PM block',()=>{
  const {get,click,records}=setup();
  click('slots',{hour:'19'});
  get('confirm').onclick();
  const [sevenPM]=records();
  assert.equal(sevenPM.hour,19);
  assert.match(get('slots').innerHTML,/data-hour="19"[^>]+disabled/);

  click('slots',{hour:'17'});
  click('slots',{hour:'18'});
  get('confirm').onclick();
  const [original,block]=records();
  assert.equal(records().length,2);
  assert.deepEqual(original,sevenPM);
  assert.equal(block.hour,17);
  assert.equal(block.endHour,19);
  assert.doesNotMatch(get('dialogBody').innerHTML,new RegExp(sevenPM.id));
  get('openBookings').onclick();
  assert.match(get('dialogBody').innerHTML,/5:00 PM – 7:00 PM · \$40\.00/);
  assert.match(get('dialogBody').innerHTML,/7:00 PM – 8:00 PM · \$20\.00/);

  click('dialogBody',{cancel:block.id});
  assert.deepEqual(records(),[sevenPM]);
  assert.match(get('slots').innerHTML,/data-hour="19"[^>]+disabled/);
});

test('does not partially book when a selected slot becomes unavailable',()=>{
  const {get,click,records,replace}=setup();
  click('slots',{hour:'9'});
  click('slots',{hour:'11'});
  replace([booking]);
  get('confirm').onclick();
  assert.deepEqual(records(),[booking]);
  assert.ok(get('error').textContent);
});

test('cancels only the chosen reservation and frees its time',()=>{
  const {get,click,records}=setup([booking,other]);
  get('openBookings').onclick();
  assert.ok(get('dialogBody').innerHTML.includes(booking.id));
  click('dialogBody',{cancel:booking.id});
  assert.deepEqual(records(),[other]);
  assert.doesNotMatch(get('dialogBody').innerHTML,/RC-00000001/);
  assert.doesNotMatch(get('slots').innerHTML,/data-hour="9"[^>]+disabled/);
  assert.match(get('slots').innerHTML,/data-hour="11"[^>]+disabled/);
});

test('keeps the reservation when cancellation is declined',()=>{
  const {get,click,records}=setup([booking],false);
  get('openBookings').onclick();
  assert.match(get('dialogBody').innerHTML,/data-cancel="RC-00000001"/);
  click('dialogBody',{cancel:booking.id});
  assert.deepEqual(records(),[booking]);
});
