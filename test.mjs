import {next} from './dropshift.mjs'
import {conversation} from './relay.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
const a={verified:true,parcel:'DEMO',slots:['Thursday after six','Friday morning']}
const ask=next({},'Thursday after six',a)
test('a slot and separate confirmation are mandatory',()=>{
  assert.equal(ask.action,'confirm')
  assert.equal(next({},'confirm',a).action,'clarify')
  assert.equal(next(ask,'confirm',a).slot,a.slots[0])
  assert.equal(next(ask,'cancel',a).action,'cancel')
})
test('recheck permission, parcel and availability on confirmation',()=>{
  for(const change of [{verified:false},{parcel:'other'},{slots:[]},{slots:['Friday morning']}]){
    assert.notEqual(next(ask,'yes',{...a,...change}).action,'request')
  }
})
test('interruptions and mixed requests clear the pending time',()=>{
  for(const text of ['Thursday after six, side gate','Friday','yes and redirect']){
    assert.equal(next(ask,text,a).pending,null)
  }
})
test('ignore partial speech and duplicate confirmations',()=>{
  const call=conversation(()=>a)
  const final=voicePrompt=>call({type:'prompt',voicePrompt,last:true})
  assert.equal(final('yes'),null)
  call({type:'setup'})
  assert.equal(call({type:'prompt',voicePrompt:'Friday morning',last:false}),null)
  assert.equal(final('yes').turn.action,'clarify')
  assert.equal(final('Thursday after 6.').turn.pending,a.slots[0])
  call({type:'interrupt'})
  assert.equal(final('yes').turn.action,'clarify')
  final('Friday morning.')
  assert.equal(final('confirm!').turn.slot,a.slots[1])
  assert.equal(final('yes'),null)
})
test('calls keep separate state and read fresh availability',()=>{
  let current=a
  const call=()=>{const c=conversation(()=>current);c({type:'setup'});return voicePrompt=>c({type:'prompt',voicePrompt,last:true})}
  const first=call(),second=call()
  first('Thursday after six')
  assert.equal(second('yes').turn.action,'clarify')
  current={...a,slots:['Friday morning']}
  assert.equal(first('yes').turn.action,'stale')
})
