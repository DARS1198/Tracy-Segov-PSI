// Cierra el menú del teléfono al elegir una sección.
const menu = document.querySelector('#menu');
menu.addEventListener('click', (e) => {
  if (e.target.closest('a') && menu.matches(':popover-open')) menu.hidePopover();
});
