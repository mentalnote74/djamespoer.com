import type { ReadableContent } from './engine/readable-content';

/**
 * Everything a page can hand the Speedreader facade.
 *
 * - a string of plain text;
 * - a rendered element, read in place without changes;
 * - ReadableContent, already structured;
 * - a function returning ReadableContent, called only when the reader opens,
 *   so a page pays nothing for content preparation until someone asks.
 *
 * Type-only module: importing it adds nothing to a bundle.
 */
export type SpeedReaderSource = string | Element | ReadableContent | (() => ReadableContent);

/** Analytics actions the reader reports. Never words, text or positions. */
export type SpeedReaderAction =
  'open' | 'start' | 'pause' | 'rewind' | 'speed' | 'complete' | 'exit' | 'return';
