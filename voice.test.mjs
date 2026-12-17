import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {WebSocket} from 'ws'
import twilio from 'twilio'
import {voiceServer} from './voice.mjs'

test('rehearsal requires an HTTPS public endpoint and configuration',()=>{
  assert.throws(()=>voiceServer({publicOrigin:'http://example.invalid',authToken:'example'}))
  assert.throws(()=>voiceServer({publicOrigin:'https://example.invalid'}))
})

test('local TwiML and final speech turns reach a simulation only',async t=>{
  const publicOrigin='https://example.invalid',authToken=randomUUID()
  const server=voiceServer({publicOrigin,authToken})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const host='127.0.0.1:'+server.address().port
  const form={CallSid:'offline-rehearsal'}
  const send=headers=>fetch('http://'+host+'/voice',{method:'POST',body:new URLSearchParams(form),headers})
  assert.equal((await send({})).status,403)
  const response=await send({'X-Twilio-Signature':twilio.getExpectedTwilioSignature(authToken,publicOrigin+'/voice',form)})
  assert.equal(response.status,200)
  assert.match(await response.text(),/ConversationRelay.*wss:\/\/example.invalid\/relay\//)
  const ws=new WebSocket('ws://'+host+'/relay/',{headers:{
    'X-Twilio-Signature':twilio.getExpectedTwilioSignature(authToken,publicOrigin+'/relay/',{})
  }})
  t.after(()=>ws.terminate())
  await once(ws,'open')
  ws.send(JSON.stringify({type:'setup'}))
  async function speak(voicePrompt){
    const pending=once(ws,'message',{signal:AbortSignal.timeout(4000)})
    ws.send(JSON.stringify({type:'prompt',last:true,voicePrompt}))
    return JSON.parse((await pending)[0].toString())
  }
  assert.match((await speak('Could you move my delivery to Friday before noon?')).token,/Friday morning.*confirm or cancel/)
  assert.match((await speak('Confirm.')).token,/No real delivery was changed/)
  assert.equal((await speak('Confirm')).type,'end')
  ws.close()
  await once(ws,'close')
})

