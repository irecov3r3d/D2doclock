class StyleSynthesizer {
  private ctx: AudioContext | null = null;
  private oscillators: OscillatorNode[] = [];
  private gainNode: GainNode | null = null;
  private isPlaying: boolean = false;
  private timeoutIds: any[] = [];

  constructor() {}

  public play(style: 'pop' | 'rock' | 'classical' | 'electronic' | 'jazz', onBeep?: () => void) {
    if (this.isPlaying) this.stop();

    // Create AudioContext
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    this.ctx = ctx;
    this.isPlaying = true;

    const mainGain = ctx.createGain();
    mainGain.gain.setValueAtTime(0.15, ctx.currentTime);
    mainGain.connect(ctx.destination);
    this.gainNode = mainGain;

    // Define different notes / patterns based on the style
    let notes: number[] = [];
    let waveType: OscillatorType = 'sine';
    let tempo = 150; // ms per note

    switch (style) {
      case 'pop':
        notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
        waveType = 'triangle';
        tempo = 200;
        break;
      case 'rock':
        notes = [196.00, 196.00, 293.66, 220.00]; // G3, G3, D4, A3
        waveType = 'sawtooth';
        tempo = 150;
        break;
      case 'classical':
        notes = [329.63, 440.00, 523.25, 659.25]; // E4, A4, C5, E5
        waveType = 'sine';
        tempo = 400;
        break;
      case 'electronic':
        notes = [440.00, 587.33, 659.25, 880.00]; // A4, D5, E5, A5
        waveType = 'square';
        tempo = 120;
        break;
      case 'jazz':
        notes = [261.63, 311.13, 392.00, 466.16]; // C4, Eb4, G4, Bb4
        waveType = 'triangle';
        tempo = 300;
        break;
    }

    let noteIdx = 0;
    const playNext = () => {
      if (!this.isPlaying || ctx.state === 'closed') return;

      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = waveType;
        osc.frequency.value = notes[noteIdx % notes.length];

        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        // Exponential decay for plucky sounds
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (tempo * 0.9) / 1000);

        osc.connect(gain);
        gain.connect(mainGain);

        osc.start();
        osc.stop(ctx.currentTime + (tempo * 0.9) / 1000);

        this.oscillators.push(osc);

        // Clean up oscillator array
        setTimeout(() => {
          this.oscillators = this.oscillators.filter(o => o !== osc);
        }, tempo + 100);

        if (onBeep) {
          onBeep();
        }

        noteIdx++;
        const tid = setTimeout(playNext, tempo);
        this.timeoutIds.push(tid);
      } catch (e) {
        console.error("Synthesizer audio block failed:", e);
      }
    };

    playNext();
  }

  public stop() {
    this.isPlaying = false;
    this.timeoutIds.forEach(id => clearTimeout(id));
    this.timeoutIds = [];

    this.oscillators.forEach(osc => {
      try {
        osc.stop();
        osc.disconnect();
      } catch (e) {}
    });
    this.oscillators = [];

    if (this.gainNode) {
      try {
        this.gainNode.disconnect();
      } catch (e) {}
      this.gainNode = null;
    }

    if (this.ctx) {
      try {
        if (this.ctx.state !== 'closed') {
          this.ctx.close();
        }
      } catch (e) {}
      this.ctx = null;
    }
  }
}

export const synth = new StyleSynthesizer();
