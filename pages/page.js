// Each data-live list is brought up to date from a fresh copy of the page. An item that stays keeps what is typed into it; only its header is renewed.
// The server says on /events when something changed. A page out of view skips that and catches up as it comes back.
async function refresh() {
  if (document.hidden || !document.querySelector('[data-live]')) return;
  const response = await fetch(location.pathname).catch(() => null);
  if (!response || !response.ok) return;
  const fresh = new DOMParser().parseFromString(await response.text(), 'text/html');
  for (const live of document.querySelectorAll('[data-live]')) {
    const next = fresh.getElementById(live.id);
    if (!next) continue;
    let at = live.firstElementChild;
    for (const item of [...next.children]) {
      const have = item.id && [...live.children].find(child => child.id === item.id);
      if (have) {
        const header = have.querySelector('header');
        if (header.outerHTML !== item.querySelector('header').outerHTML) header.replaceWith(item.querySelector('header'));
        if (have === at) at = at.nextElementSibling; else live.insertBefore(have, at);
      } else if (at && !at.id && at.outerHTML === item.outerHTML) {
        at = at.nextElementSibling;
      } else {
        live.insertBefore(item, at);
      }
    }
    while (at) {
      const gone = at;
      at = at.nextElementSibling;
      gone.remove();
    }
  }
}
document.onvisibilitychange = refresh;
// A form is sent from here, so an error the server returns shows as a toast over the page instead of replacing it.
function showError(text) {
  document.querySelector('.toast')?.remove();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'alert');
  toast.textContent = text;
  toast.onclick = () => toast.remove();
  document.body.append(toast);
  setTimeout(() => toast.remove(), 8000);
}
async function send(url, options) {
  const response = await fetch(url, options).catch(() => null);
  if (!response) showError('hq could not be reached. Check the connection and try again.');
  else if (!response.ok) showError((await response.text()).trim() || response.statusText);
  return response && response.ok ? response : null;
}
// Handlers are assigned, not added, so a page written over this one replaces them instead of doubling them.
document.onsubmit = async event => {
  const form = event.target;
  event.preventDefault();
  const fields = new URLSearchParams(new FormData(form, event.submitter));
  const get = form.getAttribute('method') !== 'post';
  const action = form.getAttribute('action');
  const url = get ? action + '?' + fields : action;
  const response = await send(url, get ? {} : {method: 'POST', body: fields});
  if (!response) return;
  // The reply is the page the server sent the form on to, so it is shown as it is rather than loaded again.
  const page = await response.text();
  history[response.url === location.href ? 'replaceState' : 'pushState'](null, '', response.url);
  window.events?.close();
  document.open();
  document.write(page);
  document.close();
};
// A page put in place by a form has no copy of its own in history, so going back or forward loads it.
onpopstate = () => location.reload();
// This script runs before the page's lists are parsed, so the stream opens once they are.
document.addEventListener('DOMContentLoaded', () => {
  window.events?.close();
  if (!document.querySelector('[data-live]')) return;
  window.events = new EventSource('/events');
  window.events.onmessage = refresh;
});
