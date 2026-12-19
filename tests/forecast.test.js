import test from 'node:test';
import assert from 'node:assert/strict';
import {forecast, mile} from '../docs/forecast.js';
import {withSeasons} from '../docs/garage.js';

const measure = (odometer,value,options={}) => ({kind:'tires',operation:'measure',setName:'Summer',
  odometer,odometerUnit:'km',readings:Array.from({length:4},()=>Array(8).fill(value)),...options});
const swap = (km,value,setName,extra={}) => measure(km,value,{operation:'swap',setName,
  incomingSet:setName==='Summer'?'Winter':'Summer',...extra});
function outlook(records,set='Summer') {
  return forecast(withSeasons(records.map((r,id)=>({...r,id,date:'2024-0'+(id+1)})).reverse()),set);
}
function close(actual,expected) {
  assert.ok(Math.abs(actual-expected)<0.00001,actual+' should be near '+expected);
}

test('edge minimum limits the set, with driving since the sample deducted',()=>{
  const second = measure(12000,6.5,{operation:'rotate'});
  second.readings[1][3]=5;
  const f = outlook([measure(2000,7),second,{kind:'odometer',odometer:14000}]);
  assert.equal(f.first.side,'Outer');
  assert.equal(f.first.tire,'B');
  assert.ok(f.limited);
  close(f.remaining,7000);
  assert.ok(f.trends.find(t=>t.tire==='B' && t.side==='Mean').remaining>f.remaining);
  const reached = outlook([measure(2000,7),second,{kind:'odometer',odometer:22000}]);
  assert.equal(reached.observed,false);
  assert.equal(reached.remaining,0);
});

test('season boundaries exclude winter, storage and later odometers on the other set',()=>{
  for (const [start,end] of [[20000,25000],[null,25000],[20000,null],[null,null]]) {
    const f = outlook([swap(10000,7,'Summer'),swap(start,null,'Winter'),
      {kind:'maintenance',odometer:22000},swap(end,6,'Summer',{seasonDistance:5000}),
      {kind:'odometer',odometer:50000}]);
    close(f.remaining,14000);
    assert.equal(f.reported,start===null || end===null);
    assert.equal(f.date,'2024-04');
  }
});

test('unknown movement, unknown season distance and reversals break mileage continuity',()=>{
  for (const r of [{kind:'gap',historyType:'tires'},{kind:'tire-change'},measure(200,null,{setName:'Winter'}),
    {kind:'odometer',odometer:50},measure(null,6.9)]) {
    assert.equal(outlook([measure(100,7),r,measure(5000,6)]).remaining,null);
  }
  assert.equal(outlook([swap(10000,7,'Summer'),swap(null,null,'Winter'),swap(24000,6,'Summer')]).remaining,null);
  assert.equal(outlook([measure(8000,7),measure(8000,6)]).remaining,null);
});

test('the latest three distinct distances govern the slope and use common units',()=>{
  const mixed = outlook([measure(0,12),measure(1000*mile,7),measure(2000,6,{odometerUnit:'mi'}),measure(3000*mile,5)]);
  assert.equal(mixed.limited,false);
  close(mixed.remaining,1800*mile);
  assert.equal(mixed.first.recent.length,3);
});

test('partial spots, zero and earlier lows override the trend at each seasonal target',()=>{
  for (const [setName,target] of [['Summer',3.2],['New Winter',4]]) {
    for (const reading of [0,1.6,target]) {
      const row = measure(0,null,{setName});
      row.readings[3][4]=reading;
      const f = outlook([row,measure(500,7,{setName}),measure(1000,6,{setName})],setName);
      assert.equal(f.target,target);
      assert.equal(f.remaining,0);
      assert.equal(f.low.value,reading);
      assert.equal(f.observed,true);
    }
  }
});

test('no set estimate for flat, rising, missing or newly unfinished edges',()=>{
  assert.equal(outlook([]).remaining,null);
  for (const reading of [null,6,7]) {
    const row = measure(5000,5);
    row.readings[0]=Array(8).fill(reading);
    assert.equal(outlook([measure(0,6),row]).remaining,null);
  }
  const partial = measure(7000,null);
  partial.readings[1][0]=3.3;
  assert.equal(outlook([measure(0,6),measure(5000,5),partial]).remaining,null);
});
