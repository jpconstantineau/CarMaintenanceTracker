import test from 'node:test';
import assert from 'node:assert/strict';
import {saveSession,saveVehicle,createCollection} from '../docs/history.js';
import {serialize, deserialize} from '../docs/storage.js';
import {stats, ordered, tireUsage, latestReadings, economy} from '../docs/garage.js';

const car = saveVehicle(createCollection(),{name:'Example',odometerUnit:'km'});
const defaults = {vehicleId:car.vehicleId,date:'2026-04-20',odometerUnit:'km'};
const install = {kind:'tires',operation:'install',setName:'Summer',before:'ABCD',after:'ABCD',
  readings:Array.from({length:4},()=>Array(8).fill(null))};

test('a version 5 backup upgrades without losing existing IDs',()=>{
  const old = {...car.collection,schemaVersion:5};
  assert.deepEqual(deserialize(JSON.stringify(old)),car.collection);
});

test('invalid sessions fail before saving',()=>{
  for(const changes of [{after:'ABCC'},{setName:' '},{operation:'rotate'},{operation:'measure'},
    {readings:[[1]]},{readings:[Array(8).fill(-1),...install.readings.slice(1)]}]) {
    assert.throws(()=>saveSession(car.collection,defaults,[{...install,...changes}]));
  }
  assert.equal(car.collection.records.length,0);
});

test('partial edges preserve a measured zero, exclude blanks and survive rotations and backups',()=>{
  const readings = structuredClone(install.readings);
  readings[2]=[0,null,4,2,6,2,6,1];
  const {collection} = saveSession(car.collection,defaults,[{...install,readings},
    {...install,date:'2026-05-01',operation:'rotate',after:'CDAB'}]);
  const records = ordered(deserialize(serialize(collection)).records);
  const actual = latestReadings(records,'Summer')[2];
  assert.deepEqual(actual, readings[2]);
  assert.deepEqual(stats(actual),{count:7,inner:4,outer:null,average:null,min:0});
});

test('seasonal distances exclude storage and respect historical backfill and unknown readings',()=>{
  const records = ordered([
    {...install,date:'2026-09-09',odometer:10000},
    {...install,date:'2026-01-20',odometer:1000},
    {...install,operation:'remove',date:'2026-04-03',odometer:3000,after:'DCAB'},
    {...install,setName:'Winter',date:'2026-04-04',odometer:3200},
    {...install,date:'2026-10-01',odometer:10100,operation:'rotate',after:'DCAB'},
    {kind:'odometer',date:'2026-12-10',odometer:10200}
  ].map(r=>({...defaults,...r})));
  assert.equal(tireUsage(records,'Summer','km').distance,2200);
  assert.equal(tireUsage(records,'Winter','km').distance,6800);
  records[2].odometer = null;
  assert.equal(tireUsage(records,'Summer','km').distance,2100);
  assert.equal(tireUsage(records,'Winter','km').distance,null);
});

test('fuel totals use weighted distance, include partial fills and break on missing data',()=>{
  const full = {kind:'fueling',fuelUnit:'L',odometerUnit:'km',tankStatus:'full'};
  const entries = [[100,12],[null,15,'partial'],[600,25],[800,20]].map(([odometer,fuelAmount,status])=>
    ({...full,odometer,fuelAmount,tankStatus:status || 'full'})).reverse();
  assert.equal(economy(entries).average,6000/700);
  entries[2].fuelAmount = null;
  assert.equal(economy(entries).average,10);
  entries[1].tankStatus = 'unknown';
  assert.equal(economy(entries).average,null);
});
import {changesSides,rotationPlan,season,withSeasons} from '../docs/garage.js';

test('summer rear cross follows the paper sequence, directional winters stay on the same side',()=>{
  const sequence = ['ABCD','DCAB','BADC','CDBA','ABCD'];
  for (let i=1; i<sequence.length; i++) {
    assert.equal(rotationPlan('Summer', sequence[i-1]),sequence[i]);
    assert.equal(changesSides(sequence[i-1],rotationPlan('Winter',sequence[i-1])),false);
  }
  const cross = {...install,operation:'rotate',setName:'Winter',after:'DCAB',remount:false};
  assert.throws(()=>saveSession(car.collection,defaults,[cross]),/remount/);
  const {collection} = saveSession(car.collection,defaults,[{...cross,remount:true}]);
  assert.deepEqual(deserialize(serialize(collection)),collection);
});

test('swap distances close at the next swap and never bridge a missing reading or another set',()=>{
  const first = {...install,operation:'swap',incomingSet:'Winter',odometerUnit:'km',odometer:100};
  const last = {...first,setName:'Winter',incomingSet:'Summer',odometer:5000};
  const mid = {...install,operation:'rotate',odometer:1300};
  assert.equal(withSeasons([last,mid,first])[0].season.distance,4900);
  assert.equal(season([{...first,odometer:null},first], last).distance,null);
  assert.equal(season([{...first,odometer:null}], {...last,seasonDistance:4400}).distance,4400);
  assert.equal(season([first], {...last,setName:'Summer'}).distance,null);
  assert.equal(season([first], {...last,odometer:90}).conflict,true);
  assert.equal(season([{kind:'gap',historyType:'tires'},first],last).distance,null);
});
