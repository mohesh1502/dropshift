import { next } from './dropshift.mjs'

// A server must validate Twilio's handshake before instantiating one session per call.
// This adapter has no network listener, credentials, or ability to write a delivery.
export function conversation(readAccount) {
  let started=false, closed=false, state={}
  return message=>{
    if(closed || !message) return null
    if(message.type==='setup' && !started) {
      started=true
      return null
    }
    if(!started) return null
    if(message.type==='interrupt') {state={};return null}
    if(message.type!=='prompt' || message.last!==true || typeof message.voicePrompt!=='string')return null
    const transcript=message.voicePrompt.trim().replace(/[.!?]+$/,'').replace(/\b6\b/g,'six')
    state=next(state,transcript,readAccount())
    if(state.action==='request')closed=true
    return {turn:state, outbound:{type:'text',token:state.reply,last:true}}
  }
}

