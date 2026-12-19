import { useState } from 'react';
import { Check, Lock, RotateCcw, Shuffle, X } from 'lucide-react';
import type { AvatarConfig } from '../../shared/types.ts';
import {
  BACK_ITEMS,
  DEFAULT_AVATAR,
  FACE_ITEMS,
  HAIR_COLORS,
  HAIR_ITEMS,
  HAT_ITEMS,
  PANTS_COLORS,
  PANTS_ITEMS,
  SHIRT_COLORS,
  SHIRT_ITEMS,
  SKIN_TONES,
  type CatalogCategory,
  type CatalogItem,
} from '../../shared/catalog.ts';
import { AvatarPreview } from './AvatarPreview.tsx';

type EditorTab = 'body' | CatalogCategory;

interface AvatarEditorProps {
  name: string;
  avatar: AvatarConfig;
  ownedItems: string[];
  nbucks: number;
  onBuyItem: (item: CatalogItem) => boolean;
  onSave: (name: string, avatar: AvatarConfig) => void;
  onClose: () => void;
}

const TABS: { id: EditorTab; label: string }[] = [
  { id: 'body', label: 'Body' },
  { id: 'face', label: 'Faces' },
  { id: 'hair', label: 'Hair' },
  { id: 'shirt', label: 'Shirts' },
  { id: 'pants', label: 'Pants' },
  { id: 'hat', label: 'Hats' },
  { id: 'back', label: 'Back' },
];

export function AvatarEditor({
  name,
  avatar,
  ownedItems,
  nbucks,
  onBuyItem,
  onSave,
  onClose,
}: AvatarEditorProps) {
  const [tab, setTab] = useState<EditorTab>('hat');
  const [draftName, setDraftName] = useState(name);
  const [draft, setDraft] = useState<AvatarConfig>({ ...avatar });
  const [feedback, setFeedback] = useState<string | null>(null);

  const ownedSet = new Set(ownedItems);

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 2000);
  };

  const applyItem = (item: CatalogItem) => {
    const owned = item.price === 0 || ownedSet.has(item.key);
    if (!owned) {
      if (nbucks < item.price) {
        flash(`Need ${item.price - nbucks} more NBucks for ${item.label}.`);
        return;
      }
      const ok = onBuyItem(item);
      if (!ok) return;
      flash(`Unlocked ${item.label}!`);
    }

    setDraft((prev) => {
      switch (item.category) {
        case 'face':
          return { ...prev, face: item.id as AvatarConfig['face'] };
        case 'hair':
          return { ...prev, hair: item.id as AvatarConfig['hair'] };
        case 'shirt':
          return { ...prev, shirtStyle: item.id as AvatarConfig['shirtStyle'] };
        case 'pants':
          return { ...prev, pantsStyle: item.id as AvatarConfig['pantsStyle'] };
        case 'hat':
          return { ...prev, hat: item.id as AvatarConfig['hat'] };
        case 'back':
          return { ...prev, back: item.id as AvatarConfig['back'] };
      }
    });
  };

  const isEquipped = (item: CatalogItem): boolean => {
    switch (item.category) {
      case 'face':
        return draft.face === item.id;
      case 'hair':
        return draft.hair === item.id;
      case 'shirt':
        return draft.shirtStyle === item.id;
      case 'pants':
        return draft.pantsStyle === item.id;
      case 'hat':
        return draft.hat === item.id;
      case 'back':
        return draft.back === item.id;
    }
  };

  const pickRandomOwned = <T extends string>(items: CatalogItem<T>[]): T => {
    const avail = items.filter((i) => i.price === 0 || ownedSet.has(i.key));
    return (avail[Math.floor(Math.random() * avail.length)] ?? items[0]).id;
  };

  const handleRandomize = () => {
    setDraft({
      skinColor: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
      hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
      shirtColor: SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)],
      pantsColor: PANTS_COLORS[Math.floor(Math.random() * PANTS_COLORS.length)],
      face: pickRandomOwned(FACE_ITEMS),
      hair: pickRandomOwned(HAIR_ITEMS),
      shirtStyle: pickRandomOwned(SHIRT_ITEMS),
      pantsStyle: pickRandomOwned(PANTS_ITEMS),
      hat: pickRandomOwned(HAT_ITEMS),
      back: pickRandomOwned(BACK_ITEMS),
    });
  };

  const renderItemGrid = (items: CatalogItem[]) => (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map((item) => {
        const owned = item.price === 0 || ownedSet.has(item.key);
        const equipped = isEquipped(item);
        const canAfford = nbucks >= item.price;

        return (
          <button
            key={item.key}
            type="button"
            onClick={() => applyItem(item)}
            className={`flex flex-col items-start justify-between rounded-xl border p-2.5 text-left transition-colors ${
              equipped
                ? 'border-blue-600 bg-blue-50 text-blue-950'
                : owned
                  ? 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                  : canAfford
                    ? 'border-green-300 bg-green-50/40 text-slate-900 hover:bg-green-50'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
            }`}
          >
            <div className="flex w-full items-center justify-between gap-1">
              <span className="truncate text-xs font-bold">{item.label}</span>
              {equipped ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-blue-600" />
              ) : !owned ? (
                <Lock className="h-3 w-3 shrink-0 text-slate-400" />
              ) : null}
            </div>

            <div className="mt-2 flex w-full items-center justify-between text-[11px] font-semibold">
              {equipped ? (
                <span className="text-blue-700">Equipped</span>
              ) : owned ? (
                <span className="text-slate-500">{item.price === 0 ? 'Starter' : 'Owned'}</span>
              ) : (
                <span className={`font-mono tabular-nums ${canAfford ? 'text-green-700' : 'text-slate-400'}`}>
                  {item.price} NBucks
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
              Avatar Editor
            </h2>
            <p className="text-xs text-slate-500">
              Customize your look or unlock items with NBucks.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-green-50 px-3 py-1.5 text-xs font-bold text-green-800 border border-green-200">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-green-600 text-[10px] font-extrabold text-yellow-200 ring-1 ring-yellow-400">
                N
              </span>
              <span className="font-mono tabular-nums">{nbucks} NBucks</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close editor"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto sm:grid-cols-[240px_1fr]">
          {/* Left: Live Preview */}
          <div className="flex flex-col items-center justify-between border-b border-slate-200 bg-sky-50 p-4 sm:border-r sm:border-b-0">
            <div className="flex w-full flex-col items-center">
              <AvatarPreview config={draft} size={172} />
              <div className="mt-2 w-full">
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Display Name</label>
                <input
                  type="text"
                  maxLength={18}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="mt-3 flex w-full gap-2">
              <button
                type="button"
                onClick={handleRandomize}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Random
              </button>
              <button
                type="button"
                onClick={() => setDraft({ ...DEFAULT_AVATAR })}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                title="Reset to default outfit"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Right: Tabs + Swatches + Catalog */}
          <div className="flex min-h-0 flex-col">
            <div className="flex flex-wrap gap-1 border-b border-slate-200 bg-slate-50 px-4 py-2">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="soblox-scroll flex-1 overflow-y-auto p-4 space-y-4">
              {feedback && (
                <div className="rounded-lg border border-slate-200 bg-slate-900 px-3 py-2 text-xs font-semibold text-white">
                  {feedback}
                </div>
              )}

              {tab === 'body' && (
                <div className="space-y-4">
                  <div>
                    <span className="mb-2 block text-xs font-bold text-slate-700">Skin Tone</span>
                    <div className="flex flex-wrap gap-2">
                      {SKIN_TONES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, skinColor: c }))}
                          style={{ backgroundColor: c }}
                          className={`h-8 w-8 rounded-lg border-2 transition-transform ${
                            draft.skinColor === c ? 'scale-110 border-slate-900' : 'border-black/15'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="mb-2 block text-xs font-bold text-slate-700">Hair Color</span>
                    <div className="flex flex-wrap gap-2">
                      {HAIR_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, hairColor: c }))}
                          style={{ backgroundColor: c }}
                          className={`h-8 w-8 rounded-lg border-2 transition-transform ${
                            draft.hairColor === c ? 'scale-110 border-slate-900' : 'border-black/15'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="mb-2 block text-xs font-bold text-slate-700">Shirt Color</span>
                    <div className="flex flex-wrap gap-2">
                      {SHIRT_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, shirtColor: c }))}
                          style={{ backgroundColor: c }}
                          className={`h-8 w-8 rounded-lg border-2 transition-transform ${
                            draft.shirtColor === c ? 'scale-110 border-slate-900' : 'border-black/15'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="mb-2 block text-xs font-bold text-slate-700">Pants Color</span>
                    <div className="flex flex-wrap gap-2">
                      {PANTS_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, pantsColor: c }))}
                          style={{ backgroundColor: c }}
                          className={`h-8 w-8 rounded-lg border-2 transition-transform ${
                            draft.pantsColor === c ? 'scale-110 border-slate-900' : 'border-black/15'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'face' && renderItemGrid(FACE_ITEMS)}

              {tab === 'hair' && (
                <div className="space-y-4">
                  <div>
                    <span className="mb-2 block text-xs font-bold text-slate-700">Hair Color</span>
                    <div className="flex flex-wrap gap-2">
                      {HAIR_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, hairColor: c }))}
                          style={{ backgroundColor: c }}
                          className={`h-7 w-7 rounded-md border-2 ${
                            draft.hairColor === c ? 'scale-110 border-slate-900' : 'border-black/15'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {renderItemGrid(HAIR_ITEMS)}
                </div>
              )}

              {tab === 'shirt' && (
                <div className="space-y-4">
                  <div>
                    <span className="mb-2 block text-xs font-bold text-slate-700">Shirt Color</span>
                    <div className="flex flex-wrap gap-2">
                      {SHIRT_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, shirtColor: c }))}
                          style={{ backgroundColor: c }}
                          className={`h-7 w-7 rounded-md border-2 ${
                            draft.shirtColor === c ? 'scale-110 border-slate-900' : 'border-black/15'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {renderItemGrid(SHIRT_ITEMS)}
                </div>
              )}

              {tab === 'pants' && (
                <div className="space-y-4">
                  <div>
                    <span className="mb-2 block text-xs font-bold text-slate-700">Pants Color</span>
                    <div className="flex flex-wrap gap-2">
                      {PANTS_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, pantsColor: c }))}
                          style={{ backgroundColor: c }}
                          className={`h-7 w-7 rounded-md border-2 ${
                            draft.pantsColor === c ? 'scale-110 border-slate-900' : 'border-black/15'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {renderItemGrid(PANTS_ITEMS)}
                </div>
              )}

              {tab === 'hat' && renderItemGrid(HAT_ITEMS)}
              {tab === 'back' && renderItemGrid(BACK_ITEMS)}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(draftName.trim() || name || 'Player', draft)}
            className="soblox-btn-primary rounded-xl bg-green-600 px-5 py-2 text-xs font-bold text-white hover:bg-green-500"
          >
            Save Avatar
          </button>
        </div>
      </div>
    </div>
  );
}
