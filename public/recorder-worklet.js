// AudioWorklet that forwards raw mono PCM blocks to the main thread.
class RecorderProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (input && input[0] && input[0].length) {
      // Copy, because the engine reuses the buffer.
      this.port.postMessage(input[0].slice(0));
    }
    return true;
  }
}
registerProcessor("vitacheck-recorder", RecorderProcessor);
