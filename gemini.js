(() => {
  const API_URL = 'https://generativelanguage.googleapis.com/v1/interactions';
  const KEY_STORAGE = 'auto-one-egypt-gemini-key-session-v1';
  const MODEL_STORAGE = 'auto-one-egypt-gemini-model-v1';
  const DEFAULT_MODEL = 'gemini-4-hydrogen';
  const SUPPORTED_MODELS = [
    { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Balanced default)' },
    { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Fast frontier)' },
    { id: 'gemini-4-argon', label: 'Gemini 4 Argon (Efficient reasoning)' },
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Low cost)' },
  ];

  function getApiKey() {
    try {
      return (sessionStorage.getItem(KEY_STORAGE) || '').trim();
    } catch {
      return '';
    }
  }

  function setApiKey(key) {
    try {
      const cleaned = (key || '').trim();
      if (cleaned) sessionStorage.setItem(KEY_STORAGE, cleaned);
      else sessionStorage.removeItem(KEY_STORAGE);
    } catch {
      // Ignore storage failures in restricted browser contexts.
    }
  }

  function getModel() {
    try {
      const saved = localStorage.getItem(MODEL_STORAGE);
      return SUPPORTED_MODELS.some((m) => m.id === saved) ? saved : DEFAULT_MODEL;
    } catch {
      return DEFAULT_MODEL;
    }
  }

  function setModel(model) {
    const valid = SUPPORTED_MODELS.some((m) => m.id === model) ? model : DEFAULT_MODEL;
    try {
      localStorage.setItem(MODEL_STORAGE, valid);
    } catch {
      // Ignore storage failures.
    }
    return valid;
  }

  function extractOutputText(interaction) {
    const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
    const trailingModelTexts = [];
    for (let i = steps.length - 1; i >= 0; i -= 1) {
      const step = steps[i];
      if (step?.type !== 'model_output') {
        if (trailingModelTexts.length > 0) break;
        continue;
      }
      const parts = Array.isArray(step.content) ? step.content : [];
      const text = parts
        .filter((part) => part?.type === 'text' && typeof part.text === 'string')
        .map((part) => part.text)
        .join('');
      if (text) trailingModelTexts.unshift(text);
    }
    return trailingModelTexts.join('\n').trim();
  }

  async function createInteraction({
    input,
    systemInstruction,
    previousInteractionId,
    responseFormat,
    model = getModel(),
    store = true,
  }) {
    const apiKey = getApiKey();
    if (!apiKey) {
      throw new Error('Add your Gemini API key in the Gemini API Settings panel first.');
    }

    const body = { model, input, store };
    if (systemInstruction) body.system_instruction = systemInstruction;
    if (previousInteractionId) body.previous_interaction_id = previousInteractionId;
    if (responseFormat) body.response_format = responseFormat;

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(body),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message =
        payload?.error?.message ||
        payload?.message ||
        `Gemini API request failed (${response.status}).`;
      throw new Error(message);
    }

    return {
      id: payload.id || '',
      status: payload.status || '',
      outputText: extractOutputText(payload),
      usage: payload.usage || null,
      raw: payload,
    };
  }

  function inferImageMimeType(url) {
    try {
      const pathname = new URL(url).pathname.toLowerCase();
      if (pathname.endsWith('.png')) return 'image/png';
      if (pathname.endsWith('.webp')) return 'image/webp';
      if (pathname.endsWith('.bmp')) return 'image/bmp';
      if (pathname.endsWith('.jpg') || pathname.endsWith('.jpeg')) return 'image/jpeg';
    } catch {
      // Ignore malformed URLs; caller validates before invoking.
    }
    return '';
  }

  async function suggestSlideCaption({ carName, imageUrl, kind }) {
    if (!getApiKey()) {
      throw new Error('Add your Gemini API key in the Gemini API Settings panel first.');
    }

    const prompt =
      kind === 'image'
        ? `Write one concise, natural showroom photo caption (max 12 words) for a "${carName}" listing based on this vehicle photo. Focus on visible angle, body style, or trim details without inventing hidden specs.`
        : `Write one concise, natural showroom video caption (max 12 words) for a "${carName}" listing at Auto One Egypt.`;

    if (kind !== 'image') {
      const result = await createInteraction({
        input: prompt,
        systemInstruction:
          'You write concise, factual car dealership slide captions for Auto One Egypt. Return plain text only without quotes.',
        store: false,
      });
      return result.outputText.replace(/^["']|["']$/g, '');
    }

    const imageBlock = { type: 'image', uri: imageUrl };
    const mimeType = inferImageMimeType(imageUrl);
    if (mimeType) imageBlock.mime_type = mimeType;

    try {
      const result = await createInteraction({
        input: [{ type: 'text', text: prompt }, imageBlock],
        systemInstruction:
          'You write concise, factual car dealership photo captions for Auto One Egypt. Return plain text only without quotes.',
        store: false,
      });
      return result.outputText.replace(/^["']|["']$/g, '');
    } catch (error) {
      if (/api key|unauthorized|permission|quota|rate limit/i.test(error.message)) {
        throw error;
      }
      // Fallback to text-only captioning if the remote image host blocks server-side retrieval.
      const fallback = await createInteraction({
        input: `The photo URL (${imageUrl}) could not be fetched directly. Suggest one short, neutral showroom photo caption (max 10 words) for "${carName}".`,
        systemInstruction:
          'You write concise car dealership slide captions for Auto One Egypt. Return plain text only without quotes.',
        store: false,
      });
      if (fallback.outputText) {
        return fallback.outputText.replace(/^["']|["']$/g, '');
      }
      throw error;
    }
  }

  async function generateShowroomCopy({
    carName,
    slides,
    visiblePlatforms,
    language = 'bilingual',
  }) {
    const languageGuide = {
      en: 'Write all copy in clear, engaging English tailored to car buyers in Egypt.',
      ar: 'Write all copy in natural Egyptian-friendly Modern Standard Arabic suitable for a car dealership.',
      bilingual:
        'Write the headline and social posts in crisp English with a short Egyptian Arabic callout line, and keep highlights clear.',
    }[language] || 'Write in English.';

    const schema = {
      type: 'object',
      properties: {
        headline: {
          type: 'string',
          description: 'Short showroom hero headline for this vehicle.',
        },
        summary: {
          type: 'string',
          description: 'Two-sentence overview suitable for the vehicle preview card.',
        },
        highlights: {
          type: 'array',
          description: 'Three to four concise key buyer highlights.',
          items: { type: 'string' },
        },
        social_posts: {
          type: 'array',
          description: 'Ready-to-publish social posts tailored per platform.',
          items: {
            type: 'object',
            properties: {
              platform: { type: 'string' },
              copy: { type: 'string' },
            },
            required: ['platform', 'copy'],
          },
        },
        slide_caption_ideas: {
          type: 'array',
          description: 'Short caption suggestions for slides.',
          items: { type: 'string' },
        },
      },
      required: ['headline', 'summary', 'highlights', 'social_posts', 'slide_caption_ideas'],
    };

    const platformsList = visiblePlatforms.length
      ? visiblePlatforms.map((p) => `${p.label} (${p.url})`).join(', ')
      : 'Facebook, Instagram, WhatsApp';
    const slidesSummary = slides.length
      ? slides.map((s, idx) => `${idx + 1}. [${s.kind}] ${s.caption || 'No caption yet'}`).join('\n')
      : 'No slides added yet.';

    const prompt = [
      `Vehicle: ${carName}`,
      `Dealership: Auto One Egypt`,
      `Active social/contact channels: ${platformsList}`,
      `Current slides:\n${slidesSummary}`,
      `Instructions: ${languageGuide}`,
      'Do not fabricate exact prices, mileage, warranty years, or dealership phone numbers; use placeholders or invite buyers to message via the active social links.',
    ].join('\n\n');

    const result = await createInteraction({
      input: prompt,
      systemInstruction:
        'You are the marketing copywriter for Auto One Egypt. Produce accurate, helpful dealership listing copy and platform-native social posts in strict JSON.',
      responseFormat: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
      store: false,
    });

    return JSON.parse(result.outputText);
  }

  async function askCarConcierge({
    car,
    visibleLinks,
    question,
    previousInteractionId,
  }) {
    const channelText = visibleLinks.length
      ? visibleLinks.map((l) => `${l.label}: ${l.url}`).join('\n')
      : 'No public social links enabled yet for this vehicle.';

    const slidesText = (car.slides || [])
      .filter((s) => s.visible !== false)
      .map((s, idx) => `${idx + 1}. ${s.caption || s.kind}`)
      .join('; ');

    const highlightsText = car.aiCopy?.highlights?.length
      ? `Showroom highlights: ${car.aiCopy.highlights.join(' | ')}`
      : '';

    const systemInstruction = [
      `You are the Auto One Egypt showroom concierge helping a buyer inspect "${car.name}".`,
      highlightsText,
      slidesText ? `Visible gallery slides: ${slidesText}.` : '',
      `Official contact/social links for this car:\n${channelText}`,
      'Answer concisely in the language of the user (English or Arabic). Do not invent specific EGP prices, financing rates, or unverified inventory availability—recommend reaching out via the listed showroom links for exact pricing and test-drive booking.',
    ]
      .filter(Boolean)
      .join('\n');

    return createInteraction({
      input: question,
      systemInstruction,
      previousInteractionId: previousInteractionId || undefined,
      store: true,
    });
  }

  window.AutoOneGemini = {
    DEFAULT_MODEL,
    SUPPORTED_MODELS,
    getApiKey,
    setApiKey,
    getModel,
    setModel,
    suggestSlideCaption,
    generateShowroomCopy,
    askCarConcierge,
  };
})();
