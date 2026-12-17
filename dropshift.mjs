// Synthetic demo only. Verification must come from the trusted service, never the caller's transcript.
export function next(state, input, account) {
  const empty = {pending:null}
  if (!account.verified || !account.parcel || state.parcel && state.parcel!==account.parcel)
    return {...empty, reply:'Please verify the delivery in your account first.',action:'handoff'}
  const text=input.trim().toLowerCase()
  if (/address|gate|leave it|redirect|different location/.test(text))
    return {...empty, reply:'I can only change the time. For other changes, use your account.',action:'handoff'}
  if (/^(cancel|no|stop)$/.test(text))
    return {...empty, reply:'No changes made.',action:'cancel'}
  if (!Array.isArray(account.slots)||!account.slots.length)
    return {...empty,reply:'I cannot see available delivery times. Please try again later.',action:'unavailable'}
  if (/^(yes|confirm)$/.test(text) && state.pending && state.parcel===account.parcel) {
    if (!account.slots.includes(state.pending))
      return {...empty,reply:'That time is no longer available. Please choose another.',action:'stale'}
    return {...empty,reply:'I will request that time now.',action:'request',slot:state.pending,parcel:state.parcel}
  }
  const matches=account.slots.filter(s=>s.toLowerCase()===text)
  if(matches.length!==1)
    return {...empty,reply:'Please choose one of these times. '+account.slots.join(' or '),action:'clarify'}
  return {pending:matches[0],parcel:account.parcel,reply:'Change delivery to '+matches[0]+'? Say confirm or cancel.',action:'confirm'}
}
