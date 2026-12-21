const form = document.querySelector("form");
const button = form.querySelector('button');
const status = document.querySelector("#feedback-status");
const saved = document.querySelector("#feedback-saved");

form.elements.key.value = crypto.randomUUID().replaceAll("-", "");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  button.disabled = true;
  status.textContent = "";
  try {
    const response = await fetch(form.action, {
      method: "POST",
      body: new URLSearchParams(new FormData(form)),
      credentials: "omit",
    });
    const data = await response.json();
    if (response.ok && data.saved) {
      form.hidden = true;
      saved.hidden = false;
      saved.focus();
      return;
    }
    status.textContent = data.error || "Ответ пока не удалось сохранить. Попробуйте ещё раз.";
  } catch {
    status.textContent = "Не удалось отправить ответ. Проверьте соединение и попробуйте ещё раз.";
  }
  button.disabled = false;
});
button.disabled = false;
