# Auto One Egypt

This is a fresh, standalone prototype for managing a sample vehicle store, vehicle slides, and social links on the main page and per-car pages. It is not the source code for the currently deployed autonegypt.com website.

## Prototype behavior

- The dashboard can add, rename, and delete cars in the local prototype.
- Each car has its own slide list: add image/video URLs, toggle visibility, reorder, and remove slides.
- Homepage and per-car previews show only enabled social links with a non-empty URL; links can be configured independently.
- Common social platforms are provided and an editor can add other platform names.
- **Gemini AI Showroom Studio & Concierge** (via the Gemini Interactions API in `gemini.js`, defaulting to `gemini-4-hydrogen`):
  - **AI Slide Captioning**: Suggests concise showroom captions for image/video slide URLs using multimodal `image` + `text` input.
  - **AI Showroom Copy & Social Post Generator**: Uses structured JSON output (`response_format`) to generate English, Arabic, or bilingual headlines, highlights, slide caption ideas, and copy-ready social posts per vehicle.
  - **Stateful Showroom Concierge**: Multi-turn buyer Q&A on the Vehicle Page Preview using `previous_interaction_id` and each car's visible slides, highlights, and social channels.
- State is stored in this browser's `localStorage` only. It is not shared with other users or devices and is not connected to autonegypt.com.
- This prototype has no authentication, server, database, cloud persistence, or file/image upload. Images and videos must be reachable by public URLs.
- For prototype testing, your Gemini API key is kept only in the current browser tab's `sessionStorage`. Before production use, move Gemini API calls behind a backend proxy (for example using `@google/genai` on a server) so API keys are never exposed in client-side code.

Do not use it to manage real production content or enter confidential data. Connect it to the real website's authenticated backend before production use.

## Run locally

Open `index.html` in a modern browser. No packages or build step are needed. To reset this prototype's sample data, clear this site's local storage in browser developer tools.
