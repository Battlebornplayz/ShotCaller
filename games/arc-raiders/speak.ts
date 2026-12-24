/** Says a line with the PC's own voice, cutting off whatever it was saying. */
export function speak(text: string): void {
  window.speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(text.replaceAll('’', "'"));
  line.lang = 'en-US';
  line.rate = 1.1;
  window.speechSynthesis.speak(line);
}
