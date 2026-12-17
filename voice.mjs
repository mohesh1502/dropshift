// Single-parcel rehearsal. No real parcel backend, phone storage or outbound calls.
import {createServer} from 'node:http'
import {pathToFileURL} from 'node:url'
import twilio from 'twilio'
import {WebSocketServer} from 'ws'
import {conversation} from './relay.mjs'

const greeting='Welcome to DropShift. This is a delivery simulation. Choose Thursday after six or Friday morning.'
export function voiceServer({publicOrigin,authToken}){
  const url=new URL(publicOrigin)
  if(url.protocol!=='https:' || publicOrigin!==url.origin || !authToken)
    throw new Error('Set PUBLIC_ORIGIN to an HTTPS origin without a trailing slash and supply the Twilio auth token.')
  const relay='wss://'+url.host+'/relay/'
  const valid=(req,target,params={})=>{
    const sig=req.headers['x-twilio-signature']
    if(!sig)return false
    try{return twilio.validateRequest(authToken,sig,target,params)}
    catch{return false}
  }
  const server=createServer(async (req,res)=>{
    const finish=(code,message='')=>{res.writeHead(code,{'Content-Type':'text/xml; charset=utf-8','Cache-Control':'no-store'});res.end(message)}
    if(req.url!=='/voice'||req.method!=='POST')return finish(404)
    if(!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers['content-type']||''))return finish(415)
    try{
      const chunks=[]
      let bytes=0
      for await(const chunk of req){bytes+=chunk.length;if(bytes>16384)return finish(413);chunks.push(chunk)}
      const form=new URLSearchParams(Buffer.concat(chunks).toString('utf8'))
      const params=Object.fromEntries(form)
      if(Object.keys(params).length!==form.size||!valid(req,publicOrigin+'/voice',params))return finish(403)
      const response=new twilio.twiml.VoiceResponse()
      response.connect().conversationRelay({url:relay,welcomeGreeting:greeting,language:'en-US'})
      return finish(200,response.toString())
    }catch{return finish(400)}
  })
  const wss=new WebSocketServer({noServer:true,maxPayload:32768,perMessageDeflate:false})
  server.on('upgrade',(req,socket,head)=>{
    if(req.method!=='GET'||req.url!=='/relay/'||
       !(valid(req,publicOrigin+'/relay/')||valid(req,relay))){
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    wss.handleUpgrade(req,socket,head,ws=>{
      const readFixture=()=>({verified:true,parcel:'EXAMPLE-032',slots:['Thursday after six','Friday morning']})
      const handle=conversation(readFixture)
      const timer=setTimeout(()=>ws.close(1000,'Demo time limit'),120000)
      let finished=false
      ws.on('close',()=>clearTimeout(timer))
      ws.on('error',()=>ws.terminate())
      ws.on('message',(message,binary)=>{
        if(binary)return ws.close(1003)
        try{
          const event=JSON.parse(message.toString())
          if(finished){
            if(event.type==='prompt' && event.last)ws.send(JSON.stringify({type:'end'}))
            return
          }
          const result=handle(event)
          if(!result)return
          const out=result.outbound
          if(result.turn.action==='request'){
            out.token='Demo request recorded for '+result.turn.slot+'. No real delivery was changed. Goodbye.'
            finished=true
          }
          ws.send(JSON.stringify(out))
        }catch{ws.close(1007)}
      })
    })
  })
  return server
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const srv=voiceServer({publicOrigin:process.env.PUBLIC_ORIGIN,authToken:process.env.TWILIO_AUTH_TOKEN})
  srv.listen(Number(process.env.PORT||8080),process.env.BIND_ADDRESS||'127.0.0.1')
}

