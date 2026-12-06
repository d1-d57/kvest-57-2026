(() => {
  const trigger = document.querySelector(".station-menu-toggle");
  const dialog = document.querySelector("#station-menu");
  if (!trigger || !dialog || typeof dialog.showModal !== "function") return;

  const close = dialog.querySelector(".station-menu-close");
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", dialog.id);
  trigger.setAttribute("aria-expanded", "false");
  trigger.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || dialog.open) return;
    event.preventDefault();
    dialog.showModal();
    trigger.setAttribute("aria-expanded", "true");
    close.focus();
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    trigger.setAttribute("aria-expanded", "false");
    trigger.focus({ preventScroll: true });
  });
})();
