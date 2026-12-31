import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Minus, Plus, Sparkles } from 'lucide-react';
import {
  BOX_CAPACITY,
  formatMoney,
  formatPieceCount,
  PRODUCTS,
} from '../data/products';
import { LuqmaMark } from './Icons';

interface BoxBuilderProps {
  items: number[];
  boxIndex: number;
  gift: string;
  onChangeBoxIndex: (next: number) => void;
  onAddFlavor: (flavorIdx: number) => void;
  onDecrementFlavor: (flavorIdx: number) => void;
  onRemoveSlot: (slotIdx: number) => void;
  onSwapSlots: (a: number, b: number) => void;
  onSurpriseMix: (count: number) => void;
  onChangeGift: (text: string) => void;
  onReview: () => void;
  onNavigateFlavors: () => void;
}

const SLOT_ANGLES = [-8, 7, -4, 5, -6, 10];

export const BoxBuilder: React.FC<BoxBuilderProps> = ({
  items,
  boxIndex,
  gift,
  onChangeBoxIndex,
  onAddFlavor,
  onDecrementFlavor,
  onRemoveSlot,
  onSwapSlots,
  onSurpriseMix,
  onChangeGift,
  onReview,
  onNavigateFlavors,
}) => {
  const [dragSource, setDragSource] = useState<
    { type: 'slot'; index: number } | { type: 'flavor'; index: number } | null
  >(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);
  const touchRef = useRef<{
    slot: number;
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
    node: HTMLElement;
    overSlot: number | null;
  } | null>(null);

  const boxCount = Math.max(1, Math.ceil(items.length / BOX_CAPACITY));
  const safeBoxIndex = Math.min(Math.max(0, boxIndex), boxCount - 1);
  const room = BOX_CAPACITY - (items.length % BOX_CAPACITY);
  const total = items.reduce((sum, idx) => sum + PRODUCTS[idx].price, 0);

  const countOf = (flavorIdx: number) => items.filter((n) => n === flavorIdx).length;

  const handleTouchDown = (e: React.PointerEvent<HTMLButtonElement>, slotPos: number) => {
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    touchRef.current = {
      slot: slotPos,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      node: e.currentTarget,
      overSlot: null,
    };
  };

  const handleTouchMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const t = touchRef.current;
    if (!t || t.pointerId !== e.pointerId) return;
    const dx = e.clientX - t.startX;
    const dy = e.clientY - t.startY;
    if (!t.moved && Math.hypot(dx, dy) < 6) return;
    t.moved = true;
    t.node.classList.add('grab');
    t.node.style.transform = `translate(${dx - 0.1 * dy}px, ${dy + 0.1 * dx}px)`;
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-slot]');
    const nextOver = hit ? Number(hit.dataset.slot) : null;
    t.overSlot = nextOver;
    setHoverSlot(nextOver);
  };

  const handleTouchUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const t = touchRef.current;
    if (!t || t.pointerId !== e.pointerId) return;
    t.node.classList.remove('grab');
    t.node.style.transform = '';
    touchRef.current = null;
    setHoverSlot(null);
    if (t.moved && t.overSlot !== null && t.overSlot !== t.slot) {
      onSwapSlots(t.slot, t.overSlot);
    }
  };

  return (
    <div className="luq-spread luq-builder">
      <div className="luq-matrix">
        <div className="luq-mini-head">
          <h2>My Box</h2>
          <button
            type="button"
            className="luq-mix-btn"
            onClick={() => onSurpriseMix(room)}
          >
            <Sparkles size={14} aria-hidden="true" />
            Surprise Mix
          </button>
        </div>
        <p className="luq-lead">
          Select your pieces one by one, or let us curate{' '}
          {room === BOX_CAPACITY ? `a box of ${BOX_CAPACITY}` : `the remaining ${room}`}{' '}
          with a balanced assortment.
        </p>

        <div>
          {PRODUCTS.map((p, i) => {
            const count = countOf(i);
            return (
              <div key={p.id} className="luq-flavor-line">
                <button
                  type="button"
                  draggable
                  className="luq-taste-btn"
                  aria-label={`Add one ${p.name} piece`}
                  onClick={() => onAddFlavor(i)}
                  onDragStart={() => setDragSource({ type: 'flavor', index: i })}
                  onDragEnd={() => setDragSource(null)}
                >
                  <img src={p.thumb} alt="" draggable={false} />
                  <span>
                    <strong>{p.name}</strong>
                    <small>{formatMoney(p.price)}</small>
                  </span>
                </button>
                <div className="luq-stepper">
                  <button
                    type="button"
                    aria-label={`Decrease ${p.name}`}
                    disabled={count === 0}
                    onClick={() => onDecrementFlavor(i)}
                  >
                    <Minus size={14} />
                  </button>
                  <output aria-label={`${p.name} quantity`}>{count}</output>
                  <button
                    type="button"
                    aria-label={`Increase ${p.name}`}
                    onClick={() => onAddFlavor(i)}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <label className="luq-gift-label">
          <span>Gift Dedication (optional)</span>
          <input
            type="text"
            maxLength={72}
            value={gift}
            onChange={(e) => onChangeGift(e.target.value)}
            placeholder="Write a personal note for someone special"
          />
        </label>

        <div className="luq-checkout">
          <div aria-live="polite">
            <small>{formatPieceCount(items.length)}</small>
            <b>{formatMoney(total)}</b>
          </div>
          <button
            type="button"
            className="luq-action"
            disabled={items.length === 0}
            onClick={onReview}
          >
            Review Box
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="luq-bakery">
        <div className="luq-box-art">
          <div className="luq-cover">
            <span className="luq-box-mark">
              <LuqmaMark />
              Luqayma
            </span>
            <small>Sweetness brings us together</small>
          </div>
          <div
            className="luq-liner"
            onDragOver={(e) => {
              if (dragSource) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (!dragSource) return;
              if (dragSource.type === 'flavor') {
                onAddFlavor(dragSource.index);
              }
              setDragSource(null);
              setHoverSlot(null);
            }}
          >
            {Array.from({ length: BOX_CAPACITY }).map((_, s) => {
              const pos = safeBoxIndex * BOX_CAPACITY + s;
              const flavorIdx = items[pos];
              if (flavorIdx === undefined) {
                return (
                  <button
                    key={s}
                    type="button"
                    className="luq-space"
                    aria-label="Choose a flavor for this empty slot"
                    onClick={onNavigateFlavors}
                  >
                    <Plus size={24} />
                  </button>
                );
              }
              const prod = PRODUCTS[flavorIdx];
              return (
                <button
                  key={`${pos}-${flavorIdx}`}
                  type="button"
                  draggable
                  data-slot={pos}
                  className={`luq-piece drop${hoverSlot === pos ? ' swap' : ''}`}
                  style={
                    {
                      '--angle': `${SLOT_ANGLES[s]}deg`,
                      '--delay': `${s * 40}ms`,
                    } as React.CSSProperties
                  }
                  aria-label={`Remove ${prod.name} piece`}
                  title={`Click to remove ${prod.name}, or drag to reorder`}
                  onClick={() => onRemoveSlot(pos)}
                  onDragStart={() => setDragSource({ type: 'slot', index: pos })}
                  onDragEnd={() => {
                    setDragSource(null);
                    setHoverSlot(null);
                  }}
                  onDragOver={(e) => {
                    if (dragSource) {
                      e.preventDefault();
                      setHoverSlot(pos);
                    }
                  }}
                  onDragLeave={() => {
                    if (hoverSlot === pos) setHoverSlot(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (dragSource?.type === 'slot' && dragSource.index !== pos) {
                      onSwapSlots(dragSource.index, pos);
                    } else if (dragSource?.type === 'flavor') {
                      onAddFlavor(dragSource.index);
                    }
                    setDragSource(null);
                    setHoverSlot(null);
                  }}
                  onPointerDown={(e) => handleTouchDown(e, pos)}
                  onPointerMove={handleTouchMove}
                  onPointerUp={handleTouchUp}
                  onPointerCancel={handleTouchUp}
                >
                  <img src={prod.boxThumb} alt={prod.name} draggable={false} />
                  <span className="luq-piece-remove" aria-hidden="true">
                    <Minus size={14} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {boxCount > 1 && (
          <div className="luq-box-nav">
            <button
              type="button"
              aria-label="Previous box"
              disabled={safeBoxIndex === 0}
              onClick={() => onChangeBoxIndex(safeBoxIndex - 1)}
            >
              <ArrowLeft size={15} />
            </button>
            <span>
              Box {safeBoxIndex + 1} of {boxCount}
            </span>
            <button
              type="button"
              aria-label="Next box"
              disabled={safeBoxIndex === boxCount - 1}
              onClick={() => onChangeBoxIndex(safeBoxIndex + 1)}
            >
              <ArrowRight size={15} />
            </button>
          </div>
        )}

        <p className="luq-packhint">
          {items.length > 0
            ? 'Click a piece to remove it, or drag to swap positions.'
            : 'Choose a flavor or try the Surprise Mix.'}
        </p>
      </div>
    </div>
  );
};
