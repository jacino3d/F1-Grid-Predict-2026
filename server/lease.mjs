import {randomUUID} from 'node:crypto';
export async function withLease(db,key,work,{now=()=>Date.now(),durationMs=25*60000}={}){
  const ref=db.doc(`automation/${key}`),token=randomUUID();
  const acquired=await db.runTransaction(async tx=>{const old=(await tx.get(ref)).data();if(old?.expiresAt>now())return false;tx.set(ref,{token,expiresAt:now()+durationMs,status:'running',startedAt:now()},{merge:true});return true;});
  if(!acquired)return {skipped:'another-run-holds-lease'};
  let failure;
  try{return await work();}catch(error){failure=error.message;throw error;}
  finally{await db.runTransaction(async tx=>{const old=(await tx.get(ref)).data();if(old?.token!==token)return;tx.set(ref,{expiresAt:0,status:failure?'error':'ok',finishedAt:now(),nextExpectedAt:now()+30*60000,...(failure?{error:failure}:{lastSuccess:now(),error:null})},{merge:true});});}
}
