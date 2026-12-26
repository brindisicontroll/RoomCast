// Clic (o Invio) su una schermata: si apre grande. Si chiude con un clic, Esc o il pulsante.
const box = document.createElement('dialog');
box.className = 'zoom';
const big = document.createElement('img');
const close = document.createElement('button');
close.textContent = '×';
close.setAttribute('aria-label', document.documentElement.lang === 'it' ? 'Chiudi' : 'Close');
box.append(close, big);
document.body.append(box);
box.addEventListener('click', () => box.close());

for (const img of document.querySelectorAll('.shots img, .gallery img')) {
  const open = () => {
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    box.showModal();
  };
  img.tabIndex = 0;
  img.setAttribute('role', 'button');
  img.addEventListener('click', open);
  img.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
  });
}
