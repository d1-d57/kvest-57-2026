(() => {
  const presentation = document.getElementById('cc');
  const picture = document.getElementById('picture');
  const fullImage = picture.querySelector('.picture-full');
  const fullControls = picture.querySelector('.scene-buttons');
  let opener = null;
  let pictures = [];
  let pictureIndex = 0;

  function galleryFrames(gallery) {
    return [...gallery.querySelectorAll(':scope > figure')];
  }

  function showFrame(gallery, frames, index) {
    frames.forEach((frame, i) => { frame.hidden = i !== index; });
    const counter = gallery.querySelector('output');
    if (counter) counter.value = (index + 1) + ' / ' + frames.length;
  }

  function showPicture(index) {
    pictureIndex = index;
    const button = pictures[index];
    const image = button.querySelector('img');
    const gallery = button.closest('.scene-gallery');
    if (gallery) {
      const frames = galleryFrames(gallery);
      showFrame(gallery, frames, frames.indexOf(button.closest('figure')));
    }
    fullImage.alt = image.alt;
    fullImage.src = image.currentSrc || image.src;
    fullControls.hidden = pictures.length < 2;
    fullControls.querySelector('output').value = (index + 1) + ' / ' + pictures.length;
  }

  function turnPicture(step) {
    if (pictures.length > 1) {
      showPicture((pictureIndex + step + pictures.length) % pictures.length);
    }
  }

  for (const button of presentation.querySelectorAll('.zoom-img')) {
    button.addEventListener('click', () => {
      opener = button;
      pictures = [...button.closest('.scene-gallery').querySelectorAll('.zoom-img')];
      showPicture(pictures.indexOf(button));
      picture.showModal();
    });
  }
  for (const gallery of presentation.querySelectorAll('.scene-gallery')) {
    for (const button of gallery.querySelectorAll('.scene-buttons button')) {
      button.addEventListener('click', () => {
        const frames = galleryFrames(gallery);
        const current = frames.findIndex(frame => !frame.hidden);
        showFrame(gallery, frames, (current + Number(button.dataset.step) + frames.length) % frames.length);
      });
    }
  }
  for (const button of fullControls.querySelectorAll('button')) {
    button.addEventListener('click', () => turnPicture(Number(button.dataset.step)));
  }
  picture.querySelector('.picture-close').addEventListener('click', () => picture.close());
  picture.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    turnPicture(event.key === 'ArrowLeft' ? -1 : 1);
  });
  let touchStart = null;
  fullImage.addEventListener('touchstart', event => {
    touchStart = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  fullImage.addEventListener('touchcancel', () => {touchStart = null;});
  fullImage.addEventListener('touchend', event => {
    if (!touchStart) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - touchStart.clientX;
    const dy = end.clientY - touchStart.clientY;
    touchStart = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) turnPicture(dx < 0 ? 1 : -1);
  }, {passive:true});
  picture.addEventListener('close', () => {
    const target = opener?.getClientRects().length ? opener : pictures[pictureIndex];
    target?.focus({preventScroll:true});
    fullImage.removeAttribute('src');
    pictures = [];
    opener = null;
    touchStart = null;
  });
})();
