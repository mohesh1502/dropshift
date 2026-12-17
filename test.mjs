import {next} from './dropshift.mjs'
import {conversation} from './relay.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
const a={verified:true,parcel:'DEMO',slots:['Thursday after six','Friday morning']}
function newCall(account=a) {
  const call=conversation(()=>account)
  call({type:'setup'})
  return voicePrompt=>call({type:'prompt',last:true,voicePrompt}).turn
}
test('held-out natural phrases can propose a slot but never confirm it',()=>{
  for(const [phrase,slot] of [
    ['Could I have Thursday evening please?',0],['The first one works for me.',0],
    ['Can we do Thursday after 6?',0],['I prefer the morning slot.',1],
    ['Could you move my delivery to Friday before noon?',1],['The later option sounds good.',1]
  ]){
    const speak=newCall(), turn=speak(phrase)
    assert.equal(turn.action,'confirm',phrase)
    assert.equal(turn.pending,a.slots[slot],phrase)
    assert.equal(speak('confirm').action,'request')
  }
})
test('ambiguous speech clears pending choices and inference cannot restore missing slots',()=>{
  for(const phrase of ['Thursday or Friday', 'Thursday morning', 'not Friday morning', 'yes book Friday morning',
    'Friday after six', 'Thursday evening before noon', 'Friday at 8', 'Cancel Friday morning',
    'send it to a different address on Friday', 'the slot', 'can I have the option please']){
    const speak=newCall()
    speak('Friday morning')
    assert.equal(speak(phrase).pending,null,phrase)
    assert.equal(speak('yes').action,'clarify',phrase)
  }
  assert.equal(newCall({...a,slots:[a.slots[0]]})('Friday before noon please').action,'clarify')
  assert.equal(newCall({...a,slots:[...a.slots].reverse()})('The first one please').action,'clarify')
  assert.equal(newCall({...a,verified:false})('Friday before noon please').action,'handoff')
})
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
