import { runPQC } from './lib/pqc';

self.onmessage = (event: MessageEvent) => {
  try {
    const { algorithm, message } = event.data;
    self.postMessage({ result: runPQC(algorithm, message) });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : 'Cryptographic operation failed.',
    });
  }
};
