import { WebWorkerMLCEngineHandler } from "@mlc-ai/web-llm";

// Le modèle tourne ici, hors du fil principal : l'interface reste fluide pendant l'inférence.
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (message: MessageEvent) => handler.onmessage(message);
