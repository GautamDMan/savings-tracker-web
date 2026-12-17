// Gives the UI tests a browser-like DOM (document, localStorage, <dialog>…) under Bun.
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register();
