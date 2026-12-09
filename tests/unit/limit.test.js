import { describe, it, expect, vi } from 'vitest';
import { mergeGuestBoards, emptyBoard, BOARD_LIMIT } from '../../src/app/model.js';
import { createSync } from '../../src/app/sync.js';

const board = (name, withCard = true) => ({ ...emptyBoard(name), cards: withCard ? [{ id: 'c' + name, x: 0, y: 0, w: 100, h: 100, z: 1, c: 'k', text: name }] : [] });

describe('ліміт дощок', () => {
  it('ліміт — 5', () => expect(BOARD_LIMIT).toBe(5));
  it('перенесення гостьових дощок зупиняється на ліміті й каже, скільки не влізло', () => {
    const acc = [board('a'), board('b'), board('c')];
    const guest = [board('g1'), board('g2'), board('g3'), board('g4')];
    const r = mergeGuestBoards(acc, guest, 1, 5);
    expect(r.boards).toHaveLength(5);
    expect(r.added).toHaveLength(2);
    expect(r.skipped).toBe(2);
    expect(mergeGuestBoards(acc, guest).skipped).toBe(0); // без ліміту — як раніше
  });
  it('синхронізація: відмову сервера через ліміт не повторює й повідомляє, решту зберігає', async () => {
    const a = board('a'), extra = board('extra');
    const st = { boards: [a, extra], tomb: {}, pending: [a.id, extra.id], prefs: {}, log: {}, spending: false };
    const saved = [];
    const backend = {
      saveBoard: vi.fn(async (b) => { if (b.id === extra.id) throw new Error('board_limit: 5 boards max'); saved.push(b.id); return true; }),
      listBoards: async () => [], getSettings: async () => null, saveSettings: async () => true, getBoard: async () => null,
      subscribe: () => () => {},
    };
    const onLimit = vi.fn();
    const sync = createSync({ backend, getState: () => st, isBusy: () => false, onApplied: () => {}, onStatus: () => {}, persist: () => {}, onLimit });
    await sync.start({ id: 'u1' });
    await sync.flush?.();
    await new Promise((r) => setTimeout(r, 1200));
    expect(saved).toContain(a.id);
    expect(onLimit).toHaveBeenCalledWith(expect.objectContaining({ id: extra.id }));
    expect(st.pending).not.toContain(extra.id);
    expect(st.boards.some((b) => b.id === extra.id)).toBe(true); // дошка лишилась на пристрої
  });
});
