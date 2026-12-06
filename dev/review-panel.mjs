export function reviewPanel(event,esc){
  if(!event)return '<p>Sincronize o calendário antes de revisar uma corrida.</p>';
  return `<section class="review-section"><h3>Conferir dados da corrida</h3><p class="muted">Confirme a lista elegível antes de abrir os palpites. Documentos oficiais exigem conferência humana.</p>
  <form id="review-form"><label>Tipo de conferência<select id="review-kind"><option value="roster">Lista de pilotos</option><option value="calendar">Data / situação da corrida</option><option value="classification">Classificação da corrida</option></select></label>
  <label>Documento ou anúncio (URL HTTPS)<input id="review-url" type="url" required placeholder="https://www.fia.com/…"></label>
  <div class="form-grid"><label>Referência do documento<input id="review-document" required placeholder="Doc. 13 — Lista de inscritos"></label><label>Publicado em<input id="review-published" type="datetime-local" required></label></div>
  <label>Motivo da revisão<input id="review-reason" required></label>
  <fieldset id="review-roster-fields"><legend>Pilotos elegíveis</legend><p class="muted">Uma linha por piloto: identificador; nome; equipe; cor opcional (#RRGGBB). Mantenha os identificadores existentes.</p><textarea id="review-drivers" rows="6" aria-label="Pilotos elegíveis">${esc(event.drivers.map(d=>[d.id,d.name,d.team,d.color??''].join(';')).join('\n'))}</textarea></fieldset>
  <div id="review-calendar-fields" class="form-grid hidden"><label>Situação<select id="review-status"><option value="scheduled">Agendada</option><option value="postponed">Adiada</option><option value="canceled">Cancelada</option></select></label><label>Nova largada (horário local)<input id="review-start" type="datetime-local"></label></div>
  <fieldset id="review-classification-fields" class="hidden"><legend>Classificação conferida</legend><label>Top 5 (identificadores separados por vírgula)<input id="review-top" placeholder="piloto_1,piloto_2,piloto_3,piloto_4,piloto_5"></label><label>Estado<select id="review-result-status"><option value="provisional">Provisório</option><option value="final">Final — documento FIA conferido</option><option value="amended">Retificado — documento FIA conferido</option></select></label></fieldset>
  <label class="check"><input id="review-confirm" type="checkbox" required> Conferi o documento, a corrida e os pilotos. A revisão ficará na auditoria.</label><button class="action">Confirmar revisão</button></form></section>`;
}
export function reviewCommand(form,event){
  const value=id=>form.querySelector('#'+id).value;
  const kind=value('review-kind');
  const command={action:'review',eventId:event.id,kind,reason:value('review-reason'),evidence:{url:value('review-url'),documentId:value('review-document'),publishedAt:new Date(value('review-published')).toISOString(),confirmed:form.querySelector('#review-confirm').checked}};
  if(kind==='roster')command.drivers=value('review-drivers').split('\n').filter(x=>x.trim()).map(line=>{const [id,name,team,color]=line.split(';').map(x=>x.trim());return {id,name,team,...(color?{color}:{})};});
  if(kind==='calendar')command.calendar={status:value('review-status'),raceStartUtc:value('review-start')?new Date(value('review-start')).toISOString():event.raceStartUtc};
  if(kind==='classification'){command.topFive=value('review-top').split(',').map(x=>x.trim());command.resultStatus=value('review-result-status');}
  return command;
}
