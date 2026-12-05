const form = document.querySelector('#intake');
const steps = [...form.querySelectorAll('.step')];
const progress = document.querySelector('#progress');
const back = document.querySelector('#back');
const button = document.querySelector('#submit');
const status = document.querySelector('#status');
const editHint = document.querySelector('#edit-hint');
const apiBase = form.dataset.apiBase || location.href;
const parkingDialog = document.getElementById('parking-dialog');
const parkingEdit = document.getElementById('parking-edit');
const parking = form.elements.parking;
const parkingInputs = [...parkingDialog.querySelectorAll('input')];
let parkingDraft;

const formatChoices = [...form.querySelectorAll('[name=preferences]')];
const organization = form.querySelector('[name=festival_help]');
const choices = [...formatChoices, organization];
const selectAll = document.querySelector('#select-all');
const keyName = 'festival-57-volunteer-response';
let key;
let step = 0;
let stored = {};
let ready = false;
let saving = false;

try {
  key = localStorage.getItem(keyName);
} catch {
  // The form still works if browser storage is disabled.
}

if (!/^[a-f0-9]{32,64}$/.test(key ?? '')) {
  key = Array.from(crypto.getRandomValues(new Uint8Array(24)), n => n.toString(16).padStart(2, '0')).join('');
  try { localStorage.setItem(keyName, key); } catch { /* Continue in this tab. */ }
}

function showStatus(message, failed = false) {
  editHint.hidden = true;
  status.textContent = message;
  status.classList.toggle('error', failed);
}

function lastStep() {
  const attendance = form.elements.attendance.value;
  return attendance === 'no' || attendance === 'maybe' ? 1 : 2;
}

function updateNavigation() {
  back.hidden = step === 0;
  const canSave = step === lastStep();
  progress.textContent = `Шаг ${step + 1}`;
  button.textContent = canSave ? 'Сохранить ответ' : 'Далее';
}

function showStep(index, focus = true) {
  step = index;
  for (const [position, section] of steps.entries()) section.hidden = position > index;
  updateNavigation();
  if (focus) {
    const heading = steps[index].querySelector('h2');
    heading.focus({preventScroll: true});
    heading.scrollIntoView({block: 'nearest'});
  }
}

function toggleField(id, field, visible) {
  document.getElementById(id).hidden = !visible;
  form.elements[field].disabled = !visible;
}

function updateConditionalFields() {
  const attendance = form.elements.attendance.value;
  const attends = attendance === 'yes';
  const noTelegram = form.elements.no_telegram.checked;
  toggleField('telegram-field', 'telegram', !noTelegram);
  toggleField('other-contact-field', 'contact', noTelegram);
  document.getElementById('contact-hint').hidden = !noTelegram;
  const role = form.elements.role.value;
  document.getElementById('name-hint').textContent = role === 'school'
    ? 'Для охраны.'
    : 'Как в паспорте. Для охраны.';
  toggleField('passport-choice', 'passport', (attends || attendance === 'maybe') && role !== 'school');
  toggleField('practice-choice', 'practice', role === 'student');
  toggleField('availability-field', 'availability', attends);
  document.getElementById('attendance-time').hidden = !attends;
  toggleField('station-field', 'station', form.elements.own_station.checked);
  const needsParking = parking.checked;
  const parkingFields = document.getElementById('parking-fields');
  const carFields = document.getElementById('car-fields');
  parkingFields.hidden = parkingFields.disabled = !needsParking;
  carFields.hidden = carFields.disabled = !needsParking || form.elements.parking_already_sent.checked;
  parkingEdit.hidden = !needsParking;
}

function openParking(wasChecked) {
  parkingDraft = {
    wasChecked,
    inputs: parkingInputs.map(input => [input, input.value, input.checked]),
  };
  parkingDialog.showModal();
}

function finishParking(save) {
  if (save) {
    for (const input of parkingInputs) {
      if (input.matches(':disabled')) continue;
      if (input.type === 'text') input.value = input.value.trim();
      if (!input.reportValidity()) return;
    }
  } else {
    parking.checked = parkingDraft.wasChecked;
    for (const [input, value, checked] of parkingDraft.inputs) {
      input.value = value;
      input.checked = checked;
    }
  }
  parkingDialog.close();
  parkingDraft = undefined;
  updateConditionalFields();
  (parking.checked ? parkingEdit : parking).focus();
}

parkingEdit.addEventListener('click', () => openParking(true));
document.getElementById('parking-done').addEventListener('click', () => finishParking(true));
document.getElementById('parking-cancel').addEventListener('click', () => finishParking(false));
parkingDialog.addEventListener('cancel', event => {
  event.preventDefault();
  finishParking(false);
});

function updateSelectAll() {
  const count = choices.filter(box => box.checked).length;
  selectAll.checked = count === choices.length;
  selectAll.indeterminate = count > 0 && count < choices.length;
}

async function request(path, settings = {}) {
  const headers = { 'X-Response-Key': key, ...settings.headers };
  const result = await fetch(new URL(path, apiBase), { ...settings, headers });
  const body = await result.json();
  if (!result.ok) throw new Error(body.error);
  return body;
}

async function restore() {
  try {
    const data = await request('./api/response');
    if (data) {
      stored = data;
      for (const name of ['name', 'telegram', 'attendance', 'role', 'note', 'station', 'car_make', 'car_plate', 'driver_name', 'phone', 'email']) {
        form.elements[name].value = data[name] ?? '';
      }
      form.elements.availability.value = data.availability ?? (data.start && data.end ? `${data.start}–${data.end}` : '');
      const selectedFormats = data.preferences ?? (data.preference === 'Могу помочь где нужно'
        ? formatChoices.map(box => box.value)
        : [data.preference]);
      for (const box of formatChoices) box.checked = selectedFormats.includes(box.value);
      organization.checked = Boolean(data.festival_help?.length) || data.preference === 'Регистрация или помощь с организацией';
      for (const box of form.querySelectorAll('[name=preparation]')) {
        box.checked = (data.preparation ?? []).includes(box.value);
      }
      form.elements.own_station.checked = Boolean(data.station);
      form.elements.no_telegram.checked = !data.telegram;
      const previousContact = data.contact ?? '';
      if (!data.email && /^[^@\s]+@[^@\s]+$/.test(previousContact)) form.elements.email.value = previousContact;
      else if (!data.phone && validPhone(previousContact)) form.elements.phone.value = previousContact;
      if (previousContact !== form.elements.phone.value && previousContact !== form.elements.email.value) {
        form.elements.contact.value = previousContact;
      }
      for (const name of ['passport', 'volunteer_hours', 'practice', 'parking', 'parking_already_sent']) {
        form.elements[name].checked = data[name] === true;
      }
      showStatus('Ваш предыдущий ответ загружен.');
    }
    updateConditionalFields();
    updateSelectAll();
    updateNavigation();
    ready = true;
    button.disabled = false;
  } catch {
    showStatus('Не удалось загрузить анкету. Обновите страницу и попробуйте ещё раз.', true);
  }
}

function validPhone(value) {
  const digits = value.replace(/[^0-9]/g, '');
  return /^\+?[0-9 ()\u00a0.\-]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
}

function validateStep(index) {
  if (index === 0) {
    const phone = form.elements.phone;
    phone.value = phone.value.trim();
    const needsContact = form.elements.no_telegram.checked
      && ![phone.value, form.elements.email.value, form.elements.contact.value].some(value => value.trim());
    const message = needsContact ? 'Укажите телефон, почту или другой контакт.'
      : phone.value && !validPhone(phone.value) ? 'Проверьте номер телефона.' : '';
    phone.setCustomValidity(message);
  }
  for (const input of steps[index].querySelectorAll('input, select, textarea')) {
    if (input.matches(':disabled')) continue;
    if (input.name === 'passport') {
      input.setCustomValidity(input.checked ? '' : 'Подтвердите, что возьмёте паспорт.');
    }
    if (input.type === 'text' && input.required) input.value = input.value.trim();
    if (parkingDialog.contains(input) && !input.checkValidity() && !parkingDialog.open) {
      openParking(true);
    }
    if (!input.reportValidity()) return false;
  }
  return true;
}

for (const row of form.querySelectorAll('.format-row')) {
  row.addEventListener('mouseleave', () => row.removeAttribute('data-preview-dismissed'));
  row.addEventListener('focusout', event => {
    if (!row.contains(event.relatedTarget)) row.removeAttribute('data-preview-dismissed');
  });
}
form.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  for (const row of form.querySelectorAll('.format-row:hover, .format-row:focus-within, .format-row[data-preview-touch]')) {
    row.setAttribute('data-preview-dismissed', '');
    row.removeAttribute('data-preview-touch');
  }
});

const touchPreview = window.matchMedia('(hover: none)');
form.addEventListener('click', event => {
  if (!touchPreview.matches || event.target.matches('input[type=checkbox]')) return;
  if (!event.target.closest('.format-row')) {
    form.querySelector('[data-preview-touch]')?.removeAttribute('data-preview-touch');
  }
});
form.addEventListener('change', event => {
  if (event.target === selectAll) for (const box of choices) box.checked = selectAll.checked;
  const row = event.target.closest('.format-row');
  if (row && touchPreview.matches) {
    const wasOpen = row.hasAttribute('data-preview-touch');
    form.querySelector('[data-preview-touch]')?.removeAttribute('data-preview-touch');
    row.toggleAttribute('data-preview-touch', !wasOpen);
  }
  updateConditionalFields();
  if (event.target === parking && parking.checked) openParking(false);
  updateSelectAll();
  showStep(Math.min(step, lastStep()), false);
  showStatus('');
});

back.addEventListener('click', () => {
  if (saving) return;
  showStatus('');
  showStep(step - 1);
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (parkingDialog.open) {
    finishParking(true);
    return;
  }
  if (!ready || saving) return;
  for (let index = 0; index <= step; index++) {
    if (!validateStep(index)) return;
  }
  if (step < lastStep()) {
    showStatus('');
    showStep(step + 1);
    return;
  }

  const values = new FormData(form);
  const data = Object.fromEntries(values);
  const attends = data.attendance === 'yes';
  data.preparation = values.getAll('preparation');
  data.preferences = attends ? values.getAll('preferences') : [];
  data.festival_help = attends ? values.getAll('festival_help') : [];
  if (!attends) {
    delete data.station;
    data.note = stored.note ?? '';
  }
  for (const name of ['passport', 'volunteer_hours', 'practice', 'parking', 'parking_already_sent']) {
    data[name] = values.has(name);
  }
  data.early_help = attends ? stored.early_help ?? '' : '';
  // Keep the original sortable times only while their displayed interval is unchanged.
  if (stored.start && stored.end && data.availability === `${stored.start}–${stored.end}`) {
    data.start = stored.start;
    data.end = stored.end;
  }
  saving = true;
  back.disabled = button.disabled = true;
  showStatus('Сохраняем ответ…');
  try {
    await request('./api/response', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    stored = data;
    showStatus('Ответ сохранён.');
    editHint.hidden = false;
  } catch (error) {
    showStatus(error.message || 'Не удалось сохранить ответ. Попробуйте ещё раз.', true);
  } finally {
    saving = false;
    back.disabled = button.disabled = false;
  }
});

restore();
