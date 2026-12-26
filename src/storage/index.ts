import type {
  RuleSettings,
  AppSettings,
  ProgressByCharacter,
  MissHistory,
} from '../types/index.ts';
import { read, write, type StorageBackend } from './envelope.ts';
import {
  defaultRuleSettings,
  defaultAppSettings,
  defaultProgressByCharacter,
  defaultMissHistory,
} from './defaults.ts';
import {
  validateRuleSettings,
  validateAppSettings,
  validateProgressByCharacter,
  validateMissHistory,
} from './validate.ts';

/**
 * localStorage 永続化の公開口（storage.md §6）。load/save の素の関数だけを出す。
 * backend は注入可能（既定 globalThis.localStorage、テストはインメモリ）。
 *
 * キー設計（storage.md §3）：名前空間接頭辞 `mahjo:` を全キーに付ける。
 */
export const STORAGE_KEYS = {
  rules: 'mahjo:rules',
  app: 'mahjo:app',
  progress: 'mahjo:progress',
  misses: 'mahjo:misses',
} as const;

/** 何も保存しない保存先：読込はキー無し（＝既定値）、書込は何もしない（storage.md §5）。 */
const nullBackend: StorageBackend = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

/**
 * 既定の保存先（globalThis.localStorage）。保存領域へのアクセスを拒否する設定では
 * 触っただけで投げるので、例外を ui へ漏らさず nullBackend に替える（storage.md §5）。
 */
function defaultBackend(): StorageBackend {
  try {
    return globalThis.localStorage;
  } catch {
    console.warn('[storage] localStorage にアクセスできません。保存せずに続行します。');
    return nullBackend;
  }
}

export function createStorage(backendArg?: StorageBackend) {
  const backend = backendArg ?? defaultBackend();
  return {
    loadRules: (): RuleSettings =>
      read(backend, STORAGE_KEYS.rules, validateRuleSettings, defaultRuleSettings),
    saveRules: (r: RuleSettings): void => write(backend, STORAGE_KEYS.rules, r),

    loadAppSettings: (): AppSettings =>
      read(backend, STORAGE_KEYS.app, validateAppSettings, defaultAppSettings),
    saveAppSettings: (s: AppSettings): void => write(backend, STORAGE_KEYS.app, s),

    loadProgress: (): ProgressByCharacter =>
      read(backend, STORAGE_KEYS.progress, validateProgressByCharacter, defaultProgressByCharacter),
    saveProgress: (p: ProgressByCharacter): void =>
      write(backend, STORAGE_KEYS.progress, p),

    loadMisses: (): MissHistory =>
      read(backend, STORAGE_KEYS.misses, validateMissHistory, defaultMissHistory),
    saveMisses: (m: MissHistory): void => write(backend, STORAGE_KEYS.misses, m),
  };
}

/** createStorage の返り値（load/save の束）。DOM の Storage 型と区別するため別名で公開。 */
export type AppStorage = ReturnType<typeof createStorage>;

export type { StorageBackend } from './envelope.ts';
export {
  defaultRuleSettings,
  defaultAppSettings,
  defaultProgress,
  defaultProgressByCharacter,
  defaultMissHistory,
} from './defaults.ts';
