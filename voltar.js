// Quem veio da própria página volta para onde estava (mesma aba e mesma altura), sem contar de novo.
document.querySelector('.js-voltar').addEventListener('click', (evento) => {
  let daqui = false;
  try { daqui = new URL(document.referrer).origin === location.origin; } catch (e) { /* veio de fora */ }
  if (!daqui || history.length < 2) return;
  evento.preventDefault();
  history.back();
});
