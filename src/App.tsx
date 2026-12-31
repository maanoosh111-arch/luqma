/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Menu,
  Minus,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  BOX_CAPACITY,
  DOUGH_INGREDIENTS,
  formatMoney,
  formatPieceCount,
  PRODUCTS,
  ROUTE_PALETTES,
} from './data/products';
import { HeroStage } from './components/HeroStage';
import { BoxBuilder } from './components/BoxBuilder';
import { WrappedBox } from './components/WrappedBox';
import { LuqmaMark } from './components/Icons';

type PageRoute = 'flavors' | 'story' | 'delivery' | 'box' | 'review' | 'done';

const VALID_ROUTES: PageRoute[] = ['flavors', 'story', 'delivery', 'box', 'review', 'done'];
const STORAGE_KEY = 'luqayma.pieces';

function readStoredBox(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(raw) && raw.every((i) => Number.isInteger(i) && i >= 0 && i < PRODUCTS.length)) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function getHashRoute(): PageRoute {
  const hash = window.location.hash.slice(1) as PageRoute;
  return VALID_ROUTES.includes(hash) ? hash : 'flavors';
}

export default function App() {
  const [page, setPage] = useState<PageRoute>(() => getHashRoute());
  const [flavorIndex, setFlavorIndex] = useState(0);
  const [qty, setQty] = useState(1);
  const [items, setItems] = useState<number[]>(() => readStoredBox());
  const [boxIndex, setBoxIndex] = useState(() =>
    Math.max(0, Math.ceil(readStoredBox().length / BOX_CAPACITY) - 1)
  );
  const [gift, setGift] = useState('');
  const [completedOrder, setCompletedOrder] = useState<{ items: number[]; gift: string } | null>(
    null
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [addedNotice, setAddedNotice] = useState<number | null>(null);
  const [ingredientsOpen, setIngredientsOpen] = useState(false);
  const [bgTransition, setBgTransition] = useState<{
    prev: { paper: string; bgCenter: string; bgEdge: string };
    curr: { paper: string; bgCenter: string; bgEdge: string };
    key: number;
  }>(() => ({
    prev: { paper: PRODUCTS[0].paper, bgCenter: PRODUCTS[0].bgCenter, bgEdge: PRODUCTS[0].bgEdge },
    curr: { paper: PRODUCTS[0].paper, bgCenter: PRODUCTS[0].bgCenter, bgEdge: PRODUCTS[0].bgEdge },
    key: 0,
  }));

  const cartRef = useRef<HTMLAnchorElement>(null);
  const addBtnRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const descRef = useRef<HTMLParagraphElement>(null);

  const product = PRODUCTS[flavorIndex];
  const activePalette = page === 'flavors' ? product : ROUTE_PALETTES[page];

  // Persist box contents to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items]);

  // Apply dynamic theme palette & trigger expanding center-out radial gradient wave
  useEffect(() => {
    const palette = activePalette;
    const root = document.documentElement;
    root.style.setProperty('--paper', palette.paper);
    root.style.setProperty('--ink', palette.ink);
    root.style.setProperty('--glow', palette.glow);
    root.style.setProperty('--bg-center', palette.bgCenter);
    root.style.setProperty('--bg-edge', palette.bgEdge);

    setBgTransition((state) => {
      if (
        state.curr.paper === palette.paper &&
        state.curr.bgCenter === palette.bgCenter &&
        state.curr.bgEdge === palette.bgEdge
      ) {
        return state;
      }
      return {
        prev: state.curr,
        curr: palette,
        key: state.key + 1,
      };
    });

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', palette.paper);

    const titles: Record<PageRoute, string> = {
      flavors: `Luqayma | ${product.name}`,
      story: 'Luqayma | Our Story',
      delivery: 'Luqayma | Delivery',
      box: 'Luqayma | My Box',
      review: 'Luqayma | Review Order',
      done: 'Luqayma | Bon Appétit',
    };
    document.title = titles[page];
  }, [page, product, activePalette]);

  // Sync hash changes with route state
  useEffect(() => {
    const onHashChange = () => {
      const next = getHashRoute();
      if (next === 'review' && items.length === 0) {
        window.location.replace('#box');
        return;
      }
      if (next === 'done' && !completedOrder) {
        window.location.replace('#box');
        return;
      }
      setPage(next);
      setMenuOpen(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [items.length, completedOrder]);

  const navigateTo = useCallback((next: PageRoute) => {
    setMenuOpen(false);
    if (window.location.hash === `#${next}`) {
      setPage(next);
      window.scrollTo(0, 0);
    } else {
      window.location.hash = next;
    }
  }, []);

  const selectFlavor = useCallback((idx: number) => {
    const wrapped = ((idx % PRODUCTS.length) + PRODUCTS.length) % PRODUCTS.length;
    setFlavorIndex(wrapped);
    setAddedNotice(null);
    setIngredientsOpen(false);
  }, []);

  // Keyboard arrow switching on flavors page
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (page !== 'flavors' || e.altKey || e.metaKey || e.ctrlKey) return;
      if ((e.target as HTMLElement)?.closest('.luq-scene')) return;
      if (e.key === 'ArrowRight') {
        selectFlavor(flavorIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        selectFlavor(flavorIndex - 1);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [page, flavorIndex, selectFlavor]);

  const launchFlyingThumb = (idx: number) => {
    const fromEl = addBtnRef.current;
    const toEl = cartRef.current;
    if (!fromEl || !toEl) return;

    const a = fromEl.getBoundingClientRect();
    const b = toEl.getBoundingClientRect();
    const img = new Image();
    img.src = PRODUCTS[idx].thumb;
    img.className = 'luq-flying';
    img.style.left = `${a.left + a.width / 2 - 40}px`;
    img.style.top = `${a.top + a.height / 2 - 40}px`;
    document.body.appendChild(img);

    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);

    img.animate(
      [
        { transform: 'scale(0.5)' },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.48 - 64}px) scale(1.22) rotate(22deg)`, offset: 0.46 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.22) rotate(-18deg)` },
      ],
      { duration: 600, easing: 'ease-in-out' }
    ).onfinish = () => {
      img.remove();
      toEl.animate([{ scale: '1' }, { scale: '1.1' }, { scale: '1' }], { duration: 260 });
    };
  };

  const addPieces = (idx: number, count = 1) => {
    setItems((prev) => {
      const next = [...prev, ...Array(count).fill(idx)];
      setBoxIndex(Math.max(0, Math.ceil(next.length / BOX_CAPACITY) - 1));
      return next;
    });
  };

  const handleAddToBox = () => {
    const nextCount = items.length + qty;
    addPieces(flavorIndex, qty);
    launchFlyingThumb(flavorIndex);
    setQty(1);
    setAddedNotice(nextCount);
  };

  const handleDecrementFlavor = (idx: number) => {
    setItems((prev) => {
      const pos = prev.lastIndexOf(idx);
      if (pos === -1) return prev;
      const next = prev.slice();
      next.splice(pos, 1);
      setBoxIndex(Math.min(Math.floor(pos / BOX_CAPACITY), Math.max(0, Math.ceil(next.length / BOX_CAPACITY) - 1)));
      return next;
    });
  };

  const handleRemoveSlot = (pos: number) => {
    setItems((prev) => {
      const next = prev.slice();
      next.splice(pos, 1);
      setBoxIndex(Math.min(Math.floor(pos / BOX_CAPACITY), Math.max(0, Math.ceil(next.length / BOX_CAPACITY) - 1)));
      return next;
    });
  };

  const handleSwapSlots = (a: number, b: number) => {
    setItems((prev) => {
      const next = prev.slice();
      [next[a], next[b]] = [next[b], next[a]];
      return next;
    });
  };

  const handleSurpriseMix = (count: number) => {
    const pool = [0, 1, 2, 3, Math.floor(Math.random() * 4), Math.floor(Math.random() * 4)];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const additions = pool.slice(0, count);
    setItems((prev) => {
      const next = [...prev, ...additions];
      setBoxIndex(Math.max(0, Math.ceil(next.length / BOX_CAPACITY) - 1));
      return next;
    });
  };

  const handleConfirmDemoOrder = () => {
    setCompletedOrder({ items: items.slice(), gift });
    setItems([]);
    setBoxIndex(0);
    setGift('');
    navigateTo('done');
  };

  const orderItems = page === 'done' && completedOrder ? completedOrder.items : items;
  const orderGift = page === 'done' && completedOrder ? completedOrder.gift : gift;
  const orderTotal = orderItems.reduce((s, idx) => s + PRODUCTS[idx].price, 0);

  return (
    <div className="luq-page">
      {/* Full-screen center-out radial gradient transition stage */}
      <div className="luq-bg-stage" aria-hidden="true">
        <div
          className="luq-bg-layer"
          style={{
            backgroundImage: `radial-gradient(circle at 50% 48%, ${bgTransition.prev.bgCenter} 0%, ${bgTransition.prev.paper} 48%, ${bgTransition.prev.bgEdge} 100%)`,
          }}
        />
        <div
          key={bgTransition.key}
          className={`luq-bg-layer${bgTransition.key > 0 ? ' luq-bg-wave' : ''}`}
          style={{
            backgroundImage: `radial-gradient(circle at 50% 48%, ${bgTransition.curr.bgCenter} 0%, ${bgTransition.curr.paper} 48%, ${bgTransition.curr.bgEdge} 100%)`,
          }}
        />
      </div>
      {/* Three-zone header */}
      <header className={`luq-header${menuOpen ? ' expanded' : ''}`}>
        <a
          href="#flavors"
          className="luq-brand"
          aria-label="Luqayma Home"
          onClick={(e) => {
            e.preventDefault();
            navigateTo('flavors');
          }}
        >
          <LuqmaMark />
          <span>Luqayma</span>
        </a>

        <nav className="luq-nav" aria-label="Primary navigation">
          {(['flavors', 'story', 'delivery'] as const).map((route) => {
            const label =
              route === 'flavors' ? 'Flavors' : route === 'story' ? 'Our Story' : 'Delivery';
            const isCurrent = page === route;
            return (
              <a
                key={route}
                href={`#${route}`}
                className={isCurrent ? 'current' : undefined}
                aria-current={isCurrent ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo(route);
                }}
              >
                {label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <a
            ref={cartRef}
            href="#box"
            className="luq-cart"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('box');
            }}
          >
            <ShoppingBag size={17} aria-hidden="true" />
            <span>My Box</span>
            <span className="luq-cart-count">{items.length}</span>
          </a>
          <button
            type="button"
            className="luq-mobile-btn"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {/* Main 3D Product Showcase */}
      {page === 'flavors' && (
        <>
          <main className="luq-main">
            <div className="luq-copy">
              <div className="luq-eyebrow">
                <span>Stuffed Luqaimat</span>
                <i className="luq-eyebrow-rule" aria-hidden="true" />
                <span className="luq-eyebrow-num">
                  0{flavorIndex + 1} / 0{PRODUCTS.length}
                </span>
              </div>

              <div className="luq-title-mask">
                <h1 key={product.id} ref={titleRef} className="luq-title" aria-live="polite">
                  {product.name}
                </h1>
              </div>

              <p key={`${product.id}-desc`} ref={descRef} className="luq-desc luq-desc-anim">
                {product.desc}
              </p>

              <details
                className="luq-ingredients"
                open={ingredientsOpen}
                onToggle={(e) => setIngredientsOpen(e.currentTarget.open)}
              >
                <summary>
                  Ingredients &amp; Allergens
                  <Plus aria-hidden="true" />
                </summary>
                <div className="luq-ingredients-panel">
                  <p>
                    <b>Pastry Dough</b> · {DOUGH_INGREDIENTS}
                  </p>
                  <p>
                    <b>Filling &amp; Glaze</b> · {product.fillingNotes}
                  </p>
                  <p>
                    <b>Allergens</b> · {product.allergens}
                  </p>
                  <small>Illustrative artisanal recipe for this showcase storefront.</small>
                </div>
              </details>
            </div>

            <HeroStage product={product} flavorIndex={flavorIndex} />

            <div className="luq-config">
              <div className="luq-order">
                <div className="luq-counter">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={qty <= 1}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                  >
                    <Minus size={17} />
                  </button>
                  <output aria-label="Selected quantity">{qty}</output>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={qty >= 10}
                    onClick={() => setQty((q) => Math.min(10, q + 1))}
                  >
                    <Plus size={17} />
                  </button>
                </div>

                <button
                  ref={addBtnRef}
                  type="button"
                  className="luq-buy"
                  onClick={handleAddToBox}
                >
                  <ShoppingBag size={18} aria-hidden="true" />
                  <span>Add to Box</span>
                  <span className="luq-buy-price">{formatMoney(qty * product.price)}</span>
                </button>
              </div>

              {addedNotice !== null && (
                <div className="luq-added" role="status">
                  <span className="luq-added-badge">
                    <Check size={16} aria-hidden="true" />
                    In your box: {formatPieceCount(addedNotice)}
                  </span>
                  <a
                    href="#box"
                    className="luq-textlink"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTo('box');
                    }}
                  >
                    View Box
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>
          </main>

          <footer className="luq-footer" aria-label="Select a flavor">
            <button
              type="button"
              className="luq-arrow-btn"
              aria-label="Previous flavor"
              onClick={() => selectFlavor(flavorIndex - 1)}
            >
              <ArrowLeft size={18} />
            </button>

            <div className="luq-flavors" role="group" aria-label="Flavors">
              {PRODUCTS.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  className="luq-flavor-btn"
                  aria-label={p.name}
                  aria-pressed={flavorIndex === i}
                  onClick={() => selectFlavor(i)}
                >
                  <img src={p.thumb} alt="" draggable={false} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              className="luq-arrow-btn"
              aria-label="Next flavor"
              onClick={() => selectFlavor(flavorIndex + 1)}
            >
              <ArrowRight size={18} />
            </button>
          </footer>
        </>
      )}

      {/* Sub-page Routes */}
      {page !== 'flavors' && (
        <section className="luq-route" tabIndex={-1}>
          {page === 'story' && (
            <div className="luq-spread">
              <div className="luq-intro">
                <div className="luq-eyebrow">
                  <span>Our Story</span>
                  <i className="luq-eyebrow-rule" aria-hidden="true" />
                </div>
                <h2>
                  Who Took the
                  <br />
                  Last Bite?
                </h2>
                <p>
                  It began in a warm little kitchen late one evening. One of us reached for
                  strawberry every time; the other refused to part with pistachio. Yet whenever
                  the box was finally opened, we always found the last piece gently halved.
                </p>
                <p>
                  And so we named it <em>Luqayma</em>. We fry each sphere to a crisp amber shell,
                  brush it with cardamom syrup and toasted sesame, and pipe in one of four signature
                  fillings. As for the last piece? We still split it down the middle.
                </p>
                <a
                  href="#box"
                  className="luq-action"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('box');
                  }}
                >
                  Build a Sharing Box
                  <ArrowRight size={17} aria-hidden="true" />
                </a>
              </div>

              <div className="luq-stack" aria-label="The four signature flavors">
                {[2, 1, 3, 0].map((idx, n) => (
                  <a
                    key={PRODUCTS[idx].id}
                    href="#flavors"
                    style={{ '--k': n } as React.CSSProperties}
                    onClick={(e) => {
                      e.preventDefault();
                      setFlavorIndex(idx);
                      navigateTo('flavors');
                    }}
                  >
                    <img src={PRODUCTS[idx].thumb} alt={PRODUCTS[idx].name} draggable={false} />
                  </a>
                ))}
                <i className="luq-sparkle luq-s1" aria-hidden="true" />
                <i className="luq-sparkle luq-s3" aria-hidden="true" />
                <em className="luq-seal">
                  Better
                  <br />
                  Halved!
                </em>
              </div>
            </div>
          )}

          {page === 'delivery' && (
            <div className="luq-spread">
              <div className="luq-intro">
                <div className="luq-eyebrow">
                  <span>Delivery</span>
                  <i className="luq-eyebrow-rule" aria-hidden="true" />
                </div>
                <h2>
                  From Our Box
                  <br />
                  to Your Door
                </h2>
                <ol className="luq-steps">
                  <li>
                    <span className="luq-step-num">01</span>
                    <div>
                      <b>Choose Your Assortment</b>
                      <p>
                        Each signature gift box holds six pieces. Mix freely, and on your seventh
                        selection a second box opens automatically.
                      </p>
                    </div>
                  </li>
                  <li>
                    <span className="luq-step-num">02</span>
                    <div>
                      <b>Add a Dedication</b>
                      <p>
                        Compose a personal message inside My Box to see it inscribed directly onto
                        the ribboned gift card.
                      </p>
                    </div>
                  </li>
                  <li>
                    <span className="luq-step-num">03</span>
                    <div>
                      <b>Review Your Order</b>
                      <p>
                        This is an interactive showcase storefront. You can arrange, gift-wrap, and
                        review your box without real payment or shipping.
                      </p>
                    </div>
                  </li>
                </ol>
                <a
                  href="#box"
                  className="luq-action"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('box');
                  }}
                >
                  Open My Box
                  <ArrowRight size={17} aria-hidden="true" />
                </a>
              </div>
              <WrappedBox dedication={gift} />
            </div>
          )}

          {page === 'box' && (
            <BoxBuilder
              items={items}
              boxIndex={boxIndex}
              gift={gift}
              onChangeBoxIndex={setBoxIndex}
              onAddFlavor={(idx) => addPieces(idx, 1)}
              onDecrementFlavor={handleDecrementFlavor}
              onRemoveSlot={handleRemoveSlot}
              onSwapSlots={handleSwapSlots}
              onSurpriseMix={handleSurpriseMix}
              onChangeGift={setGift}
              onReview={() => navigateTo('review')}
              onNavigateFlavors={() => navigateTo('flavors')}
            />
          )}

          {(page === 'review' || page === 'done') && (
            <div className="luq-spread">
              <div className="luq-intro">
                <div className="luq-eyebrow">
                  <span>{page === 'done' ? 'Order Confirmed' : 'Order Review'}</span>
                  <i className="luq-eyebrow-rule" aria-hidden="true" />
                </div>
                <h2>{page === 'done' ? 'Bon Appétit!' : 'Your Box Is Ready'}</h2>

                <div>
                  {PRODUCTS.map((p, idx) => {
                    const count = orderItems.filter((n) => n === idx).length;
                    if (!count) return null;
                    return (
                      <div key={p.id} className="luq-sum-line">
                        <img src={p.thumb} alt="" draggable={false} />
                        <span>
                          {p.name} &times; {count}
                        </span>
                        <b>{formatMoney(p.price * count)}</b>
                      </div>
                    );
                  })}
                  <div className="luq-sum-line total">
                    <span>Total</span>
                    <b>{formatMoney(orderTotal)}</b>
                  </div>
                </div>

                <p className="luq-notice">
                  {page === 'done'
                    ? 'This demo order is complete. No payment was charged and nothing was shipped.'
                    : 'Showcase demo order — no real payment or shipping takes place.'}
                </p>

                {page === 'done' ? (
                  <a
                    href="#flavors"
                    className="luq-action"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTo('flavors');
                    }}
                  >
                    Back to Flavors
                    <ArrowRight size={17} aria-hidden="true" />
                  </a>
                ) : (
                  <div className="luq-review-actions">
                    <button
                      type="button"
                      className="luq-action"
                      onClick={handleConfirmDemoOrder}
                    >
                      Confirm Demo Order
                    </button>
                    <a
                      href="#box"
                      className="luq-textlink"
                      onClick={(e) => {
                        e.preventDefault();
                        navigateTo('box');
                      }}
                    >
                      Edit Box
                    </a>
                  </div>
                )}
              </div>

              <WrappedBox dedication={orderGift} />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
