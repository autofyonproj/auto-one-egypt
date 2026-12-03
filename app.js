(() => {
  const STORAGE_KEY = 'auto-one-egypt-store-prototype-v1';
  const platforms = [
    { id: 'facebook', label: 'Facebook' },
    { id: 'instagram', label: 'Instagram' },
    { id: 'youtube', label: 'YouTube' },
    { id: 'tiktok', label: 'TikTok' },
    { id: 'whatsapp', label: 'WhatsApp' },
    { id: 'telegram', label: 'Telegram' },
    { id: 'linkedin', label: 'LinkedIn' },
    { id: 'x', label: 'X' },
    { id: 'snapchat', label: 'Snapchat' },
    { id: 'threads', label: 'Threads' },
    { id: 'pinterest', label: 'Pinterest' },
  ];
  const defaultCars = [
    { id: 'tucson-nx4-turbo', name: 'Hyundai Tucson NX4 Turbo' },
    { id: 'corolla-gr-sport', name: 'Toyota Corolla GR Sport' },
    { id: 'lexus-nx-350-f-sport', name: 'Lexus NX 350 F-Sport' },
  ];

  const blankLinks = () => Object.fromEntries(platforms.map(({ id }) => [id, { url: '', visible: false }]));
  const defaultHeroSlides = () => ([
    {
      url: '/slides/autonegypt-gold-reveal.html',
      caption: 'Auto One Egypt — Autonegypt.com Hero Reveal',
      kind: 'embed',
      visible: true,
    },
  ]);
  const blankCar = (car) => ({ ...car, links: blankLinks(), slides: defaultHeroSlides(), aiCopy: null });
  const defaultState = () => ({
    main: blankLinks(),
    cars: defaultCars.map(blankCar),
    customPlatforms: [],
  });

  function readState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        const oldSaved = localStorage.getItem('auto-one-egypt-social-prototype-v1');
        if (!oldSaved) return defaultState();
        return migrateState(JSON.parse(oldSaved));
      }
      const parsed = JSON.parse(saved);
      return normalizeState(parsed);
    } catch (error) {
      console.error('Unable to read saved prototype data.', error);
      return defaultState();
    }
  }

  function migrateState(parsed) {
    const state = defaultState();
    state.main = { ...state.main, ...(parsed.main || {}) };
    state.customPlatforms = Array.isArray(parsed.customPlatforms) ? parsed.customPlatforms : [];
    state.cars = state.cars.map((car) => ({
      ...car,
      links: { ...car.links, ...(parsed.cars?.[car.id] || {}) },
    }));
    return state;
  }

  function normalizeState(parsed) {
    const state = defaultState();
    state.main = { ...state.main, ...(parsed.main || {}) };
    state.customPlatforms = Array.isArray(parsed.customPlatforms) ? parsed.customPlatforms : [];
    if (Array.isArray(parsed.cars)) {
      state.cars = parsed.cars
        .filter((car) => car && typeof car.id === 'string' && typeof car.name === 'string')
        .map((car) => ({
          id: car.id,
          name: car.name,
          links: { ...blankLinks(), ...(car.links || {}) },
          slides: Array.isArray(car.slides) ? car.slides.filter((slide) => slide && typeof slide.url === 'string') : [],
          aiCopy: car.aiCopy && typeof car.aiCopy === 'object' ? car.aiCopy : null,
        }));
    } else {
      state.cars = state.cars.map((car) => ({
        ...car,
        links: { ...car.links, ...(parsed.cars?.[car.id] || {}) },
      }));
    }
    return state;
  }

  let state = readState();
  let activeScope = 'main';
  let activeCar = state.cars[0]?.id || null;
  const mainEditor = document.querySelector('#main-editor');
  const carEditor = document.querySelector('#car-editor');
  const mainPreview = document.querySelector('#main-preview');
  const carPreview = document.querySelector('#car-preview');
  const previewCarSelect = document.querySelector('#preview-car');
  const editCarSelect = document.querySelector('#edit-car');
  const manageCarSelect = document.querySelector('#manage-car');
  const aiCarSelect = document.querySelector('#ai-car');
  const saveStatus = document.querySelector('#save-status');
  const conciergeThreads = new Map();

  function geminiClient() {
    return window.AutoOneGemini || null;
  }

  function safeSlideUrl(value) {
    const trimmed = (value || '').trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
    return safeHttpUrl(trimmed);
  }

  function detectSlideKind(href) {
    if (isVideoUrl(href)) return 'video';
    if (/\.html?(?:$|[?#])/i.test(href) || href.startsWith('/slides/')) return 'embed';
    return 'image';
  }

  function isVideoUrl(href) {
    try {
      const parsed = new URL(href, window.location.origin);
      return /\.(mp4|webm|mov)(?:$|[?#])/i.test(parsed.href) || /youtube\.com|youtu\.be|vimeo\.com/i.test(parsed.hostname);
    } catch {
      return false;
    }
  }

  function visibleLinksFor(links) {
    return allPlatforms()
      .filter(({ id }) => links[id]?.visible && safeHttpUrl(links[id]?.url))
      .map(({ id, label }) => ({ id, label, url: safeHttpUrl(links[id].url) }));
  }

  function currentCar() {
    return state.cars.find((car) => car.id === activeCar) || null;
  }

  function allPlatforms() {
    return [...platforms, ...state.customPlatforms];
  }

  function safeHttpUrl(value) {
    if (!value) return '';
    try {
      const url = new URL(value);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
    } catch {
      return '';
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      saveStatus.textContent = 'Saved in this browser only. Not published to autonegypt.com.';
    } catch (error) {
      console.error('Unable to save prototype data.', error);
      saveStatus.textContent = 'Could not save in this browser. Check storage availability and try again.';
    }
    renderCarSelectors();
    renderCarManager();
    renderEditor();
    renderAiStudio();
    renderPreviews();
  }

  function scopeLinks(scope) {
    return scope === 'main' ? state.main : currentCar()?.links || {};
  }

  function makeLinkRow(platform, links) {
    const value = links[platform.id] || { url: '', visible: false };
    const row = document.createElement('div');
    row.className = 'link-row';

    const meta = document.createElement('div');
    meta.className = 'link-meta';
    const title = document.createElement('strong');
    title.textContent = platform.label;
    const hint = document.createElement('small');
    hint.textContent = 'Add a public profile or contact URL';
    meta.append(title, hint);

    const form = document.createElement('div');
    form.className = 'form-row';
    const input = document.createElement('input');
    input.type = 'url';
    input.placeholder = 'https://…';
    input.value = value.url || '';
    input.setAttribute('aria-label', `${platform.label} URL`);
    input.autocomplete = 'url';
    input.addEventListener('change', () => {
      const url = safeHttpUrl(input.value.trim());
      if (input.value.trim() && !url) {
        saveStatus.textContent = 'Social links must be absolute HTTP or HTTPS URLs.';
        input.focus();
        return;
      }
      links[platform.id] = { ...value, url };
      save();
    });

    const label = document.createElement('label');
    label.className = 'visibility';
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = Boolean(value.visible);
    toggle.addEventListener('change', () => {
      const url = safeHttpUrl(input.value.trim());
      if (toggle.checked && !url) {
        saveStatus.textContent = 'Enter a valid HTTP or HTTPS URL before showing this link.';
        toggle.checked = false;
        input.focus();
        return;
      }
      links[platform.id] = { ...value, url, visible: toggle.checked };
      save();
    });
    label.append(toggle, document.createTextNode('Show on page'));
    form.append(input, label);
    row.append(meta, form);
    return row;
  }

  function renderEditor() {
    const root = activeScope === 'main' ? mainEditor : carEditor;
    root.replaceChildren();
    const links = scopeLinks(activeScope);
    allPlatforms().forEach((platform) => root.append(makeLinkRow(platform, links)));

    const add = document.createElement('form');
    add.className = 'add-platform';
    const heading = document.createElement('strong');
    heading.textContent = 'Add another platform';
    const formRow = document.createElement('div');
    formRow.className = 'form-row';
    const name = document.createElement('input');
    name.type = 'text';
    name.placeholder = 'Platform name';
    name.maxLength = 40;
    name.required = true;
    name.setAttribute('aria-label', 'New platform name');
    const url = document.createElement('input');
    url.type = 'url';
    url.placeholder = 'https://…';
    url.setAttribute('aria-label', 'New platform URL');
    const addButton = document.createElement('button');
    addButton.type = 'submit';
    addButton.textContent = 'Add platform';
    formRow.append(name, url, addButton);
    add.append(heading, formRow);
    add.addEventListener('submit', (event) => {
      event.preventDefault();
      const label = name.value.trim();
      if (!label) return;
      const platformUrl = safeHttpUrl(url.value.trim());
      if (url.value.trim() && !platformUrl) {
        saveStatus.textContent = 'Social links must be absolute HTTP or HTTPS URLs.';
        url.focus();
        return;
      }
      const id = `custom-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;
      state.customPlatforms.push({ id, label });
      links[id] = { url: platformUrl, visible: false };
      save();
    });
    root.append(add);
  }

  function createSlidePreview(slide) {
    const card = document.createElement('article');
    card.className = slide.kind === 'embed' ? 'slide-card is-embed' : 'slide-card';
    if (slide.kind === 'embed') {
      const frameBox = document.createElement('div');
      frameBox.className = 'slide-visual';
      const iframe = document.createElement('iframe');
      iframe.src = slide.url;
      iframe.title = slide.caption || 'Interactive hero slide';
      iframe.loading = 'lazy';
      frameBox.append(iframe);
      const caption = document.createElement('p');
      caption.textContent = slide.caption || 'Interactive hero embed';
      card.append(frameBox, caption);
      return card;
    }
    const url = document.createElement('a');
    url.className = 'slide-visual';
    url.href = slide.url;
    url.target = '_blank';
    url.rel = 'noopener noreferrer';
    if (slide.kind === 'image') {
      const image = document.createElement('img');
      image.src = slide.url;
      image.alt = slide.caption || 'Car slide';
      image.loading = 'lazy';
      url.append(image);
    } else {
      url.textContent = 'Open video';
    }
    const caption = document.createElement('p');
    caption.textContent = slide.caption || (slide.kind === 'image' ? 'Vehicle photo' : 'Vehicle video');
    card.append(url, caption);
    return card;
  }

  function renderSlidePreview() {
    const target = document.querySelector('#car-slides-preview');
    const car = state.cars.find(({ id }) => id === previewCarSelect.value);
    target.replaceChildren();
    const slides = (car?.slides || []).filter((slide) => slide.visible !== false);
    if (!slides.length) {
      const message = document.createElement('p');
      message.className = 'empty';
      message.textContent = 'No visible car slides configured.';
      target.append(message);
      return;
    }
    slides.forEach((slide) => target.append(createSlidePreview(slide)));
  }

  function renderCarSelectors() {
    [previewCarSelect, editCarSelect, manageCarSelect, aiCarSelect].forEach((select) => {
      const selected = select.value || activeCar || '';
      select.replaceChildren();
      state.cars.forEach((car) => {
        const option = document.createElement('option');
        option.value = car.id;
        option.textContent = car.name;
        select.append(option);
      });
      if (state.cars.some((car) => car.id === selected)) select.value = selected;
    });
    activeCar = state.cars.some((car) => car.id === activeCar) ? activeCar : (state.cars[0]?.id || null);
    if (activeCar) {
      editCarSelect.value = activeCar;
      manageCarSelect.value = activeCar;
      aiCarSelect.value = activeCar;
    }
    const hasCars = state.cars.length > 0;
    editCarSelect.disabled = !hasCars;
    manageCarSelect.disabled = !hasCars;
    aiCarSelect.disabled = !hasCars;
    document.querySelector('#generate-ai-copy').disabled = !hasCars;
    document.querySelector('#car-form').hidden = !hasCars;
    document.querySelector('#new-slide-form').hidden = !hasCars;
  }

  function renderCarManager() {
    const car = currentCar();
    document.querySelector('#car-name').value = car?.name || '';
    document.querySelector('#delete-car').disabled = !car;
    const list = document.querySelector('#slides-list');
    list.replaceChildren();
    if (!car) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'Add a car to manage its slides.';
      list.append(empty);
      return;
    }
    if (!car.slides.length) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'This car has no slides yet. Add an image or video URL below.';
      list.append(empty);
      return;
    }
    car.slides.forEach((slide, index) => {
      const row = document.createElement('div');
      row.className = 'managed-slide';
      row.append(createSlidePreview(slide));
      const details = document.createElement('div');
      details.className = 'slide-details';
      const urlText = document.createElement('a');
      urlText.href = slide.url;
      urlText.target = '_blank';
      urlText.rel = 'noopener noreferrer';
      urlText.textContent = slide.url;
      urlText.className = 'url-overflow';
      const visibility = document.createElement('label');
      visibility.className = 'visibility';
      const toggle = document.createElement('input');
      toggle.type = 'checkbox';
      toggle.checked = slide.visible !== false;
      toggle.addEventListener('change', () => {
        slide.visible = toggle.checked;
        save();
      });
      visibility.append(toggle, document.createTextNode('Show slide'));
      details.append(urlText, visibility);
      const controls = document.createElement('div');
      controls.className = 'slide-actions';
      const up = makeActionButton('Move up', '▲', () => moveSlide(index, -1), index === 0);
      const down = makeActionButton('Move down', '▼', () => moveSlide(index, 1), index === car.slides.length - 1);
      const remove = makeActionButton('Remove slide', 'Remove', () => {
        if (!window.confirm('Remove this slide from the local prototype?')) return;
        car.slides.splice(index, 1);
        save();
      }, false, 'danger-button');
      controls.append(up, down, remove);
      row.append(details, controls);
      list.append(row);
    });
  }

  function makeActionButton(label, text, action, disabled = false, className = 'action-button') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    button.setAttribute('aria-label', label);
    button.disabled = disabled;
    button.addEventListener('click', action);
    return button;
  }

  function moveSlide(index, direction) {
    const car = currentCar();
    const target = index + direction;
    if (!car || target < 0 || target >= car.slides.length) return;
    [car.slides[index], car.slides[target]] = [car.slides[target], car.slides[index]];
    save();
  }

  function renderOnePreview(target, links) {
    target.replaceChildren();
    const visible = visibleLinksFor(links);
    if (!visible.length) {
      const message = document.createElement('span');
      message.className = 'empty';
      message.textContent = 'No visible social links configured.';
      target.append(message);
      return;
    }
    visible.forEach(({ label, url }) => {
      const anchor = document.createElement('a');
      anchor.className = 'social-link';
      anchor.href = url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.textContent = label;
      target.append(anchor);
    });
  }

  function renderCarAiSummary(car) {
    const box = document.querySelector('#car-ai-summary');
    box.replaceChildren();
    const copy = car?.aiCopy;
    if (!copy || !copy.headline) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const eyebrow = document.createElement('p');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = 'GEMINI SHOWROOM HIGHLIGHTS';
    const heading = document.createElement('h3');
    heading.textContent = copy.headline;
    const summary = document.createElement('p');
    summary.className = 'muted';
    summary.textContent = copy.summary || '';
    box.append(eyebrow, heading, summary);
    if (Array.isArray(copy.highlights) && copy.highlights.length) {
      const list = document.createElement('ul');
      copy.highlights.forEach((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        list.append(li);
      });
      box.append(list);
    }
  }

  function renderConcierge() {
    const car = state.cars.find(({ id }) => id === previewCarSelect.value);
    const messagesEl = document.querySelector('#concierge-messages');
    const sendBtn = document.querySelector('#concierge-send');
    const resetBtn = document.querySelector('#concierge-reset');
    messagesEl.replaceChildren();
    sendBtn.disabled = !car;
    resetBtn.disabled = !car;
    if (!car) return;

    const thread = conciergeThreads.get(car.id);
    if (!thread || !thread.messages.length) {
      const hint = document.createElement('p');
      hint.className = 'empty';
      hint.textContent = `Ask anything about ${car.name}, or pick a quick prompt above.`;
      messagesEl.append(hint);
      return;
    }

    thread.messages.forEach((msg) => {
      const bubble = document.createElement('div');
      bubble.className = `concierge-msg ${msg.role === 'user' ? 'user' : 'model'}`;
      bubble.textContent = msg.text;
      messagesEl.append(bubble);
    });
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function renderPreviews() {
    renderOnePreview(mainPreview, state.main);
    const car = state.cars.find(({ id }) => id === previewCarSelect.value);
    renderOnePreview(carPreview, car?.links || {});
    document.querySelector('#car-preview-title').textContent =
      car?.name || 'Car';
    renderSlidePreview();
    renderCarAiSummary(car);
    renderConcierge();
  }

  function renderGeminiSettings() {
    const gemini = geminiClient();
    const modelSelect = document.querySelector('#gemini-model');
    const keyInput = document.querySelector('#gemini-api-key');
    const badge = document.querySelector('#gemini-key-badge');
    const clearButton = document.querySelector('#gemini-clear-key');
    if (!gemini || !modelSelect || !keyInput || !badge) return;

    if (!modelSelect.options.length) {
      gemini.SUPPORTED_MODELS.forEach((item) => {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = item.label;
        modelSelect.append(option);
      });
    }
    modelSelect.value = gemini.getModel();

    const hasKey = Boolean(gemini.getApiKey());
    badge.textContent = hasKey ? 'API key active (session)' : 'No key set';
    badge.classList.toggle('is-ready', hasKey);
    keyInput.placeholder = hasKey
      ? 'Key saved for this tab (paste to replace)'
      : 'Paste Gemini API key (AIza…)';
    clearButton.disabled = !hasKey;
  }

  function renderAiStudio() {
    const output = document.querySelector('#ai-copy-output');
    const clearBtn = document.querySelector('#clear-ai-copy');
    const car = currentCar();
    output.replaceChildren();
    clearBtn.disabled = !car?.aiCopy;

    if (!car) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'Add a car first to generate showroom copy.';
      output.append(empty);
      return;
    }

    const copy = car.aiCopy;
    if (!copy) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = `No AI copy generated yet for ${car.name}. Choose a language and click Generate.`;
      output.append(empty);
      return;
    }

    const summaryCard = document.createElement('div');
    summaryCard.className = 'ai-card';
    const summaryLabel = document.createElement('p');
    summaryLabel.className = 'eyebrow';
    summaryLabel.textContent = 'SAVED SHOWROOM SUMMARY (SHOWN IN PREVIEW)';
    const headline = document.createElement('h4');
    headline.textContent = copy.headline || car.name;
    const summaryText = document.createElement('p');
    summaryText.className = 'muted';
    summaryText.textContent = copy.summary || '';
    summaryCard.append(summaryLabel, headline, summaryText);
    if (Array.isArray(copy.highlights) && copy.highlights.length) {
      const list = document.createElement('ul');
      copy.highlights.forEach((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        list.append(li);
      });
      summaryCard.append(list);
    }
    output.append(summaryCard);

    if (Array.isArray(copy.social_posts) && copy.social_posts.length) {
      const postsCard = document.createElement('div');
      postsCard.className = 'ai-card';
      const postsTitle = document.createElement('h4');
      postsTitle.textContent = 'Platform social posts';
      postsCard.append(postsTitle);
      copy.social_posts.forEach((post) => {
        const row = document.createElement('div');
        row.className = 'ai-post-row';
        const head = document.createElement('div');
        head.className = 'ai-post-head';
        const platform = document.createElement('strong');
        platform.textContent = post.platform;
        const copyBtn = makeActionButton(`Copy ${post.platform} post`, 'Copy', async () => {
          try {
            await navigator.clipboard.writeText(post.copy);
            document.querySelector('#ai-studio-status').textContent = `Copied ${post.platform} post to clipboard.`;
          } catch {
            document.querySelector('#ai-studio-status').textContent = 'Clipboard unavailable in this browser context.';
          }
        }, false, 'secondary-button');
        head.append(platform, copyBtn);
        const body = document.createElement('p');
        body.className = 'ai-post-copy';
        body.textContent = post.copy;
        row.append(head, body);
        postsCard.append(row);
      });
      output.append(postsCard);
    }

    if (Array.isArray(copy.slide_caption_ideas) && copy.slide_caption_ideas.length) {
      const captionsCard = document.createElement('div');
      captionsCard.className = 'ai-card';
      const head = document.createElement('div');
      head.className = 'ai-post-head';
      const title = document.createElement('h4');
      title.textContent = 'Slide caption ideas';
      const applyBtn = makeActionButton('Apply to slides missing captions', 'Apply to empty slides', () => {
        const emptySlides = car.slides.filter((slide) => !slide.caption?.trim());
        if (!emptySlides.length) {
          document.querySelector('#ai-studio-status').textContent = 'All slides on this car already have captions.';
          return;
        }
        emptySlides.forEach((slide, idx) => {
          slide.caption = copy.slide_caption_ideas[idx % copy.slide_caption_ideas.length];
        });
        save();
        document.querySelector('#ai-studio-status').textContent = `Applied captions to ${emptySlides.length} slide(s).`;
      }, !car.slides.length, 'secondary-button');
      head.append(title, applyBtn);
      const list = document.createElement('ul');
      copy.slide_caption_ideas.forEach((idea) => {
        const li = document.createElement('li');
        li.textContent = idea;
        list.append(li);
      });
      captionsCard.append(head, list);
      output.append(captionsCard);
    }
  }

  async function submitConciergeQuestion(questionText) {
    const gemini = geminiClient();
    const car = state.cars.find(({ id }) => id === previewCarSelect.value);
    const statusEl = document.querySelector('#concierge-status');
    const sendBtn = document.querySelector('#concierge-send');
    const inputEl = document.querySelector('#concierge-input');
    const cleaned = (questionText || '').trim();
    if (!gemini || !car || !cleaned) return;

    const thread = conciergeThreads.get(car.id) || { interactionId: '', messages: [] };
    thread.messages.push({ role: 'user', text: cleaned });
    conciergeThreads.set(car.id, thread);
    inputEl.value = '';
    sendBtn.disabled = true;
    statusEl.textContent = `Asking Gemini about ${car.name}…`;
    renderConcierge();

    try {
      const reply = await gemini.askCarConcierge({
        car,
        visibleLinks: visibleLinksFor(car.links || {}),
        question: cleaned,
        previousInteractionId: thread.interactionId,
      });
      thread.interactionId = reply.id || thread.interactionId;
      thread.messages.push({
        role: 'model',
        text: reply.outputText || 'No response text returned.',
      });
      statusEl.textContent = '';
    } catch (error) {
      thread.messages.push({
        role: 'model',
        text: `Error: ${error.message}`,
      });
      statusEl.textContent = error.message;
    } finally {
      sendBtn.disabled = false;
      renderConcierge();
    }
  }

  renderCarSelectors();
  renderGeminiSettings();
  previewCarSelect.addEventListener('change', () => {
    document.querySelector('#concierge-status').textContent = '';
    renderPreviews();
  });
  editCarSelect.addEventListener('change', () => {
    activeCar = editCarSelect.value;
    renderEditor();
  });
  manageCarSelect.addEventListener('change', () => {
    activeCar = manageCarSelect.value;
    renderCarManager();
    renderEditor();
  });
  aiCarSelect.addEventListener('change', () => {
    activeCar = aiCarSelect.value;
    renderAiStudio();
  });

  document.querySelector('#gemini-settings-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const gemini = geminiClient();
    const keyInput = document.querySelector('#gemini-api-key');
    const modelSelect = document.querySelector('#gemini-model');
    if (!gemini) return;
    if (keyInput.value.trim()) {
      gemini.setApiKey(keyInput.value.trim());
      keyInput.value = '';
    }
    gemini.setModel(modelSelect.value);
    renderGeminiSettings();
    saveStatus.textContent = gemini.getApiKey()
      ? `Gemini settings updated (${gemini.getModel()}).`
      : 'Enter a Gemini API key to enable AI features.';
  });

  document.querySelector('#gemini-model').addEventListener('change', (event) => {
    const gemini = geminiClient();
    if (!gemini) return;
    gemini.setModel(event.target.value);
    saveStatus.textContent = `Gemini model set to ${gemini.getModel()}.`;
  });

  document.querySelector('#gemini-clear-key').addEventListener('click', () => {
    const gemini = geminiClient();
    if (!gemini) return;
    gemini.setApiKey('');
    document.querySelector('#gemini-api-key').value = '';
    renderGeminiSettings();
    saveStatus.textContent = 'Gemini API key cleared from this browser session.';
  });

  document.querySelector('#car-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const car = currentCar();
    const name = document.querySelector('#car-name').value.trim();
    if (!car || !name) return;
    car.name = name;
    save();
  });

  document.querySelector('#new-car-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const nameInput = document.querySelector('#new-car-name');
    const name = nameInput.value.trim();
    if (!name) return;
    const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'car'}-${Date.now()}`;
    state.cars.push(blankCar({ id, name }));
    activeCar = id;
    nameInput.value = '';
    save();
    manageCarSelect.value = id;
    editCarSelect.value = id;
    aiCarSelect.value = id;
    previewCarSelect.value = id;
    renderPreviews();
    renderAiStudio();
  });

  document.querySelector('#delete-car').addEventListener('click', () => {
    const car = currentCar();
    if (!car || !window.confirm(`Delete ${car.name} and its local slides and social links?`)) return;
    conciergeThreads.delete(car.id);
    state.cars = state.cars.filter(({ id }) => id !== car.id);
    activeCar = state.cars[0]?.id || null;
    save();
  });

  document.querySelector('#suggest-slide-caption').addEventListener('click', async () => {
    const gemini = geminiClient();
    const car = currentCar();
    const urlInput = document.querySelector('#new-slide-url');
    const captionInput = document.querySelector('#new-slide-caption');
    const button = document.querySelector('#suggest-slide-caption');
    const rawUrl = urlInput.value.trim();
    if (!gemini || !car) return;

    const validUrl = safeHttpUrl(rawUrl);
    if (!validUrl) {
      saveStatus.textContent = 'Enter a valid HTTP or HTTPS slide URL before suggesting a caption.';
      urlInput.focus();
      return;
    }

    button.disabled = true;
    const originalLabel = button.textContent;
    button.textContent = 'Suggesting…';
    saveStatus.textContent = `Generating slide caption for ${car.name}…`;

    try {
      const caption = await gemini.suggestSlideCaption({
        carName: car.name,
        imageUrl: validUrl,
        kind: isVideoUrl(validUrl) ? 'video' : 'image',
      });
      captionInput.value = caption.slice(0, 120);
      saveStatus.textContent = 'Suggested caption ready. Review and click Add slide.';
      captionInput.focus();
    } catch (error) {
      saveStatus.textContent = `Gemini error: ${error.message}`;
    } finally {
      button.disabled = false;
      button.textContent = originalLabel;
    }
  });

  document.querySelector('#new-slide-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const car = currentCar();
    const urlInput = document.querySelector('#new-slide-url');
    const captionInput = document.querySelector('#new-slide-caption');
    const url = urlInput.value.trim();
    if (!car || !url) return;
    const validHref = safeSlideUrl(url);
    if (!validHref) {
      saveStatus.textContent = 'Enter a valid HTTP/HTTPS URL or a local /slides/... path.';
      return;
    }
    car.slides.push({
      id: `slide-${Date.now()}`,
      url: validHref,
      caption: captionInput.value.trim(),
      kind: detectSlideKind(validHref),
      visible: true,
    });
    urlInput.value = '';
    captionInput.value = '';
    save();
  });

  document.querySelector('#generate-ai-copy').addEventListener('click', async () => {
    const gemini = geminiClient();
    const car = currentCar();
    const button = document.querySelector('#generate-ai-copy');
    const statusEl = document.querySelector('#ai-studio-status');
    const language = document.querySelector('#ai-language').value;
    if (!gemini || !car) return;

    button.disabled = true;
    const originalText = button.textContent;
    button.textContent = 'Generating…';
    statusEl.textContent = `Generating showroom copy & social posts for ${car.name}…`;

    try {
      const generated = await gemini.generateShowroomCopy({
        carName: car.name,
        slides: car.slides,
        visiblePlatforms: visibleLinksFor(car.links || {}),
        language,
      });
      car.aiCopy = {
        ...generated,
        language,
        generatedAt: new Date().toISOString(),
      };
      save();
      statusEl.textContent = `Saved AI showroom highlights and social posts for ${car.name}.`;
    } catch (error) {
      statusEl.textContent = `Gemini error: ${error.message}`;
    } finally {
      button.disabled = !state.cars.length;
      button.textContent = originalText;
    }
  });

  document.querySelector('#clear-ai-copy').addEventListener('click', () => {
    const car = currentCar();
    if (!car || !car.aiCopy) return;
    car.aiCopy = null;
    save();
    document.querySelector('#ai-studio-status').textContent = `Cleared saved AI highlights for ${car.name}.`;
  });

  document.querySelector('#concierge-form').addEventListener('submit', (event) => {
    event.preventDefault();
    submitConciergeQuestion(document.querySelector('#concierge-input').value);
  });

  document.querySelectorAll('.chip-button').forEach((chip) => {
    chip.addEventListener('click', () => {
      submitConciergeQuestion(chip.dataset.prompt || chip.textContent);
    });
  });

  document.querySelector('#concierge-reset').addEventListener('click', () => {
    const car = state.cars.find(({ id }) => id === previewCarSelect.value);
    if (!car) return;
    conciergeThreads.delete(car.id);
    document.querySelector('#concierge-status').textContent = '';
    renderConcierge();
  });

  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeScope = tab.dataset.scope;
      document.querySelectorAll('.tab').forEach((item) => {
        const selected = item === tab;
        item.classList.toggle('is-active', selected);
        item.setAttribute('aria-selected', String(selected));
      });
      document.querySelector('#cars-panel').hidden = activeScope !== 'cars';
      document.querySelector('#main-panel').hidden = activeScope !== 'main';
      document.querySelector('#car-panel').hidden = activeScope !== 'car';
      document.querySelector('#ai-panel').hidden = activeScope !== 'ai';
      if (activeScope === 'cars') renderCarManager();
      else if (activeScope === 'ai') renderAiStudio();
      else renderEditor();
    });
  });

  renderEditor();
  renderCarManager();
  renderAiStudio();
  renderPreviews();
})();
