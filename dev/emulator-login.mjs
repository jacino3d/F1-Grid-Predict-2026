import {signInWithCustomToken} from 'firebase/auth';
export function appendEmulatorLogin(content,auth,error){
  const box=document.createElement('div');box.innerHTML='<p>Contas sintéticas do emulador. Nenhuma identidade real vinculada.</p>'+['john','renan','ronaldo'].map(n=>`<button class="action" data-login="dev-${n}">Entrar como ${n}</button>`).join('')+'<p><a href="?demo=1">Abrir demonstração sem persistência</a></p>';
  content.querySelector('.card').append(box);
  box.querySelectorAll('[data-login]').forEach(b=>b.onclick=async()=>{try{const r=await fetch('/api/emulator-login',{method:'POST',body:JSON.stringify({uid:b.dataset.login})});await signInWithCustomToken(auth,(await r.json()).token);}catch(e){error(e);}});
}
