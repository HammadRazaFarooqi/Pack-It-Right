import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import type { SoundType } from '../domain/types';

const effects = {
  pick: require('../../assets/audio/pick.wav'),
  place: require('../../assets/audio/place.wav'),
  turn: require('../../assets/audio/turn.wav'),
  reject: require('../../assets/audio/reject.wav'),
  scan: require('../../assets/audio/scan.wav'),
  clear: require('../../assets/audio/clear.wav'),
};

type Effect = keyof typeof effects;

class NativeFeedbackEngine {
  private effectsEnabled = true;
  private hapticsEnabled = true;
  private musicEnabled = false;
  private foreground = true;
  private music?: ReturnType<typeof createAudioPlayer>;
  private players = new Map<Effect, ReturnType<typeof createAudioPlayer>>();

  configure(opts: { effectsEnabled: boolean; musicEnabled: boolean; hapticsEnabled: boolean }) {
    this.effectsEnabled = opts.effectsEnabled;
    this.hapticsEnabled = opts.hapticsEnabled;
    this.musicEnabled = opts.musicEnabled;
    void setAudioModeAsync({ interruptionMode: 'mixWithOthers' }).catch(() => {});
    if (opts.effectsEnabled) {
      for (const effect of Object.keys(effects) as Effect[]) {
        if (!this.players.has(effect)) {
          this.players.set(effect, createAudioPlayer(effects[effect]));
        }
      }
    } else {
      for (const player of this.players.values()) player.pause();
    }
    this.syncMusic();
  }

  setForeground(active: boolean) {
    this.foreground = active;
    this.syncMusic();
  }

  private syncMusic() {
    if (this.musicEnabled && this.foreground) {
      if (!this.music) {
        this.music = createAudioPlayer(require('../../assets/audio/market.wav'));
        this.music.loop = true;
        this.music.volume = 0.3;
      }
      this.music.play();
    } else {
      this.music?.pause();
    }
  }

  private play(effect: Effect) {
    if (!this.effectsEnabled || !this.foreground) return;
    const player = this.players.get(effect);
    if (!player) return;
    void player.seekTo(0).then(() => {
      if (this.effectsEnabled && this.foreground) player.play();
    }).catch(() => {});
  }

  playPickup() {
    this.play('pick');
    if (this.hapticsEnabled) Haptics.selectionAsync().catch(() => {});
  }

  playPlace(soundType: SoundType) {
    this.play(soundType === 'clink' ? 'scan' : 'place');
    if (!this.hapticsEnabled) return;
    const style = soundType === 'thud' || soundType === 'clink'
      ? Haptics.ImpactFeedbackStyle.Medium
      : Haptics.ImpactFeedbackStyle.Light;
    Haptics.impactAsync(style).catch(() => {});
  }

  playRotate() {
    this.play('turn');
    if (this.hapticsEnabled) Haptics.selectionAsync().catch(() => {});
  }

  playInvalid() {
    this.play('reject');
    if (this.hapticsEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
  }

  playScannerBeep() {
    this.play('scan');
    if (this.hapticsEnabled) Haptics.selectionAsync().catch(() => {});
  }

  playBagLift(smart: boolean) {
    this.play('clear');
    if (this.hapticsEnabled) {
      Haptics.notificationAsync(
        smart ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
      ).catch(() => {});
    }
  }
}

export const soundEngine = new NativeFeedbackEngine();
