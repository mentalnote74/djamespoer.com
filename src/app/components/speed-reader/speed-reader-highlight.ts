import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';

let nextId = 0;

const HIGHLIGHT_KEY = 'speedReader.highlight.v1';
const DEFAULT_STRENGTH = 50;

/**
 * Experimental: how strongly the focal letter stands out from the rest of the
 * word, from the text color itself (0) to the theme's strongest focal color
 * (100). The panel applies it as --focal-strength; the label reports the
 * resulting contrast between the letter and the text.
 */
@Component({
  selector: 'app-speed-reader-highlight',
  templateUrl: './speed-reader-highlight.html',
  styleUrl: './speed-reader-highlight.scss',
})
export class SpeedReaderHighlight {
  private readonly document = inject(DOCUMENT);

  protected readonly sliderId = `speed-reader-highlight-${++nextId}`;
  readonly strength = signal(this.storedStrength());

  protected readonly ratio = computed(() => focalContrast(this.document, this.strength() / 100));
  protected readonly ratioText = computed(() => `${this.ratio().toFixed(1)} to 1`);

  protected change(event: Event): void {
    const strength = Number((event.target as HTMLInputElement).value);
    this.strength.set(strength);
    try {
      this.document.defaultView?.localStorage.setItem(HIGHLIGHT_KEY, String(strength));
    } catch {
      /* The choice still applies for this visit. */
    }
  }

  private storedStrength(): number {
    try {
      const stored = Number(this.document.defaultView?.localStorage.getItem(HIGHLIGHT_KEY));
      return Number.isFinite(stored) && stored >= 0 && stored <= 100 ? stored : DEFAULT_STRENGTH;
    } catch {
      return DEFAULT_STRENGTH;
    }
  }
}

/**
 * Contrast between the text color and the focal letter at a strength, mixed
 * the way CSS `color-mix(in srgb, ...)` mixes them. Read from the live theme
 * when the strength changes.
 */
function focalContrast(document: Document, strength: number): number {
  const styles = document.defaultView?.getComputedStyle(document.documentElement);
  const text = parseColor(styles?.getPropertyValue('--page-foreground') ?? '');
  const focal = parseColor(styles?.getPropertyValue('--reading-focal') ?? '');
  if (!text || !focal) return 1;
  const mixed = text.map((channel, index) => channel + (focal[index] - channel) * strength);
  const lighter = Math.max(luminance(text), luminance(mixed));
  const darker = Math.min(luminance(text), luminance(mixed));
  return (lighter + 0.05) / (darker + 0.05);
}

/** "#873323" or "rgb(246.8, 92.1, 105.2)" as 0-255 channels. */
function parseColor(value: string): number[] | null {
  const hex = value.trim().match(/^#([\da-f]{6})$/i)?.[1];
  if (hex) return [0, 2, 4].map((start) => parseInt(hex.slice(start, start + 2), 16));
  const rgb = value.match(/rgb\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
  return rgb ? rgb.slice(1, 4).map(Number) : null;
}

/** WCAG relative luminance. */
function luminance(channels: number[]): number {
  const [red, green, blue] = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
