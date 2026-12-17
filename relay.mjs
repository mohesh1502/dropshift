import { next } from './dropshift.mjs'

// Tiny nearest-neighbour model over synthetic phrases. Only proposes a slot.
// ConversationRelay transcripts stay in this process. No model can confirm a request.
const training = [
  ['Thursday after six', [
    'Thursday after six', 'Thursday evening', 'Thursday night', 'the evening slot',
    'after six in the evening', 'the earlier option', 'the first one'
  ]],
  ['Friday morning', [
    'Friday morning', 'Friday before lunch', 'Friday before noon', 'the morning slot',
    'before noon in the morning', 'the later option', 'the second one'
  ]]
]
const words = text => new Set(text.toLowerCase().match(/[a-z]+|\d+/g) || [])
const examples = training.flatMap(([slot,phrases])=>phrases.map(text=>({slot,tokens:words(text)})))
const vocabulary = new Set(examples.flatMap(x=>[...x.tokens]))
const weights = new Map([...vocabulary].map(token=>[
  token, (1+Math.log((examples.length+1)/(1+examples.filter(x=>x.tokens.has(token)).length)))**2
]))
const sum = terms => [...terms].reduce((s,t)=>s+(weights.get(t)||0),0)

const filler=words('please can could would may i we you me take like pick choose prefer do make get have book move to for on in at is it that my delivery parcel available works work best better thanks thank a an sounds good great want will be with go give us')
function proposedSlot(input,slots) {
  const tokens=words(input)
  // Unknown numbers, corrections, conflicting days and unrecognised constraints
  // fall back to clarification. Never rewrite a yes, stop or address instruction.
  if(['first','second','earlier','later'].some(t=>tokens.has(t)) &&
      (slots.length!==training.length || training.some(([slot],i)=>slots[i]!==slot)))return
  if(!tokens.size || [...tokens].some(t=>!vocabulary.has(t)&&!filler.has(t)))return
  if(![...tokens].some(t=>!['the','one','option','slot','in','after','before'].includes(t)&&vocabulary.has(t)))return
  const norm=sum(tokens)
  const ranked=training.map(([slot])=>{
    const score=Math.max(...examples.filter(x=>x.slot===slot).map(x=>{
      const overlap=[...x.tokens].filter(t=>tokens.has(t))
      return sum(overlap)/Math.sqrt(norm*sum(x.tokens))
    }))
    return {slot,score}
  }).sort((a,b)=>b.score-a.score)
  const [best,other]=ranked
  if(best.score<0.65 || best.score-other.score<0.25)return
  // Every distinguishing word must agree with the top class.
  if([...tokens].some(t=>vocabulary.has(t)&&!examples.some(x=>x.slot===best.slot&&x.tokens.has(t))))return
  return best.slot
}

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
    const account=readAccount()
    state=next(state,transcript,account)
    if(state.action==='clarify'){
      const proposal=proposedSlot(transcript,account.slots)
      if(proposal && account.slots.includes(proposal))state=next({},proposal,account)
    }
    if(state.action==='request')closed=true
    return {turn:state, outbound:{type:'text',token:state.reply,last:true}}
  }
}

