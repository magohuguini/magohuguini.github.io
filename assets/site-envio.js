'use strict';
const english = document.documentElement.lang === 'en';
const ui = (es, en) => english ? en : es;

// El contenido funciona sin JavaScript. Se activa solo la mejora interactiva.
document.documentElement.classList.add('has-js');

const menuButton = document.querySelector('[data-menu-button]');
const navigation = document.querySelector('#site-navigation');
if (menuButton && navigation) {
  const closeMenu = () => {
    navigation.classList.remove('is-open');
    menuButton.setAttribute('aria-expanded', 'false');
  };
  menuButton.addEventListener('click', () => {
    const isOpen = navigation.classList.toggle('is-open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
  });
  navigation.addEventListener('click', event => {
    if (event.target.closest('a')) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && navigation.classList.contains('is-open')) {
      closeMenu();
      menuButton.focus();
    }
  });
}

// YouTube solo recibe una petición después de que el visitante pulse reproducir.
// No se conserva el consentimiento en cookies ni en localStorage.
document.querySelectorAll('[data-video-id]').forEach(shell => {
  const frame = shell.querySelector('.video-frame');
  const cover = shell.querySelector('.video-cover');
  const playButton = shell.querySelector('[data-play-video]');
  const stopButton = shell.querySelector('[data-stop-video]');
  const videoId = shell.dataset.videoId;
  if (!frame || !cover || !playButton || !/^[\w-]{11}$/.test(videoId)) return;
  playButton.hidden = false;
  playButton.addEventListener('click', () => {
    if (frame.querySelector('iframe')) return;
    const player = document.createElement('iframe');
    player.title = shell.dataset.videoTitle;
    player.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
    player.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share';
    player.allowFullscreen = true;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    cover.hidden = true;
    frame.classList.add('is-playing');
    frame.append(player);
    stopButton.hidden = false;
    player.focus();
  });
  stopButton.addEventListener('click', () => {
    frame.querySelector('iframe')?.remove();
    frame.classList.remove('is-playing');
    cover.hidden = false;
    stopButton.hidden = true;
    playButton.focus();
  });
});

// Keep visitors on the page and show a result after the server responds.
document.querySelectorAll('[data-direct-contact]').forEach(form => {
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('[data-send-status]');
  const fields = form.elements;
  function show(message) {
    status.hidden = false;
    status.textContent = message;
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled || !form.reportValidity()) return;
    if (form.hasAttribute('data-test-form')) {
      show(ui('Modo de prueba: no se ha enviado ningún mensaje.', 'Test mode: no message was sent.'));
      return;
    }
    const name = fields.namedItem('name').value.trim();
    const message = fields.namedItem('message').value.trim();
    if (!name || !message) {
      show(ui('Escribe tu nombre y el mensaje.', 'Please enter your name and message.'));
      return;
    }
    const data = new FormData(form);
    data.set('name', name);
    data.set('email', fields.namedItem('email').value.trim());
    data.set('message', message);
    button.disabled = true;
    form.setAttribute('aria-busy', 'true');
    show(ui('Enviando…', 'Sending…'));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const url = new URL(form.action);
      if (url.origin !== 'https://formsubmit.co') throw new Error('Invalid submission endpoint');
      url.pathname = '/ajax' + url.pathname;
      const response = await fetch(url, {method: 'POST', headers: {Accept: 'application/json'}, body: new URLSearchParams(data), signal: controller.signal});
      if (!response.ok) throw new Error('Submission not accepted');
      const result = await response.json();
      if ((result.success !== true && result.success !== 'true') || /activat|confirm your|not active/i.test(String(result.message ?? ''))) throw new Error('Submission not confirmed');
      form.reset();
      show(ui('Mensaje enviado. ¡Gracias! Te responderemos por correo.', 'Message sent. Thank you! We’ll reply by email.'));
    } catch {
      show(ui('No hemos podido confirmar el envío. Puedes intentarlo de nuevo o escribir directamente a contacto@magohuguini.com.', 'We couldn’t confirm delivery. Try again or email contacto@magohuguini.com directly.'));
    } finally {
      clearTimeout(timeout);
      form.removeAttribute('aria-busy');
      button.disabled = false;
    }
  });
});

// Galerías: enlaces a las fotos originales con ampliación accesible opcional.
const galleryLinks = [...document.querySelectorAll('[data-gallery]')];
if (galleryLinks.length && typeof HTMLDialogElement !== 'undefined') {
  const dialog = document.createElement('dialog');
  dialog.className = 'lightbox';
  dialog.setAttribute('aria-label', ui("Galería de fotografías","Photo gallery"));
  const inner = document.createElement('div');
  inner.className = 'lightbox-inner';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'lightbox-close';
  closeButton.textContent = ui("Cerrar ×","Close ×");
  const photo = document.createElement('img');
  const bar = document.createElement('div');
  bar.className = 'lightbox-bar';
  const previous = document.createElement('button');
  previous.type = 'button';
  previous.textContent = '←';
  previous.setAttribute('aria-label', ui("Foto anterior","Previous photo"));
  const next = document.createElement('button');
  next.type = 'button';
  next.textContent = '→';
  next.setAttribute('aria-label', ui("Foto siguiente","Next photo"));
  const caption = document.createElement('p');
  caption.className = 'lightbox-caption';
  caption.setAttribute('aria-live', 'polite');
  bar.append(previous, caption, next);
  inner.append(closeButton, photo, bar);
  dialog.append(inner);
  document.body.append(dialog);
  let group = [];
  let selected = 0;
  let trigger;
  const show = index => {
    selected = (index + group.length) % group.length;
    const link = group[selected];
    photo.src = link.href;
    photo.alt = link.querySelector('img').alt;
    caption.textContent = photo.alt;
  };
  galleryLinks.forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    trigger = link;
    group = galleryLinks.filter(item => item.dataset.gallery === link.dataset.gallery);
    show(group.indexOf(link));
    document.body.classList.add('dialog-open');
    dialog.showModal();
    closeButton.focus();
  }));
  previous.addEventListener('click', () => show(selected - 1));
  next.addEventListener('click', () => show(selected + 1));
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); show(selected - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); show(selected + 1); }
  });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('dialog-open');
    photo.removeAttribute('src');
    trigger?.focus();
  });
}

const choice = document.querySelector('.language-choice');
if (choice) {
  choice.selectedIndex = english ? 1 : 0;
  choice.hidden = false;
  document.querySelector('.language-switch').hidden = true;
  choice.addEventListener('change', () => location.assign(choice.value));
  window.addEventListener('pageshow', () => { choice.selectedIndex = english ? 1 : 0; });
}
