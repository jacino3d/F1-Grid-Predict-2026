if(new URLSearchParams(location.search).get('demo')==='1') {
  document.querySelector('.test-banner').textContent='DEMONSTRAÇÃO SINTÉTICA · SEM PERSISTÊNCIA';
  await import('./app.mjs');
} else await import('./connected.mjs');
