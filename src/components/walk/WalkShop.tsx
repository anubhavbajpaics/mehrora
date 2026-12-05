'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { site } from '@/config/site';
import { categoryMeta, roomThemes } from '@/data/meta';
import { describeLink, productsOnShelf } from '@/data/model';
import type { Product } from '@/data/types';
import { cn } from '@/lib/cn';
import { useBagCount, useUI } from '@/store';
import { useCatalog } from '@/store/catalog';
import { createEngine, type Engine, type HoverInfo, type Pose } from './engine';
import { ItemPanel } from './ItemPanel';
import { buildLayout } from './layout';
import { MeeraChat } from './MeeraChat';
import { PromoPanel, type PanelList } from './PromoPanel';
import type { Reply } from './shopkeeper-ai';
import { HelpCard, Hint, HoverLabel, hudBtn, MapCard, RoomBar, TopBar, TurnPad } from './WalkHud';
import { WalkSplash } from './WalkSplash';
import type { Hotspot } from './world';

function useMedia(query: string) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const f = () => setOn(mq.matches);
    f();
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, [query]);
  return on;
}

export default function WalkShop() {
  const router = useRouter();
  const sp = useSearchParams();
  const catalog = useCatalog();
  const ready = true;
  const bagCount = useBagCount();
  const setCartOpen = useUI((s) => s.setCartOpen);
  const toast = useUI((s) => s.toast);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const catalogRef = useRef(catalog);
  catalogRef.current = catalog;
  const builtWith = useRef(catalog);
  const subs = useRef(new Set<(p: Pose) => void>());
  const origin = useRef<{ x: number; z: number } | null>(null);
  const handled = useRef(false);
  const hotspotRef = useRef<(h: Hotspot) => void>(() => {});

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [room, setRoom] = useState(-1);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [item, setItem] = useState<Product | null>(null);
  const [panel, setPanel] = useState<PanelList | null>(null);
  const [intro, setIntro] = useState(true);
  const [moved, setMoved] = useState(false);
  const [chat, setChat] = useState(false);
  const [map, setMap] = useState(false);
  const [mapDesk, setMapDesk] = useState(true);
  useEffect(() => {
    if (window.innerHeight < 780) setMapDesk(false);
  }, []);
  const [help, setHelp] = useState(false);
  const compact = useMedia('(max-width: 767px)');
  const touch = useMedia('(pointer: coarse)');

  const layout = useMemo(() => buildLayout(catalog), [catalog]);
  const subscribe = useCallback((fn: (p: Pose) => void) => {
    subs.current.add(fn);
    return () => {
      subs.current.delete(fn);
    };
  }, []);

  /* the engine lives exactly as long as this page */
  useEffect(() => {
    if (!ready || !canvasRef.current) return;
    let cancelled = false;
    let made: Engine | null = null;
    builtWith.current = catalogRef.current;
    createEngine({
      canvas: canvasRef.current,
      state: catalogRef.current,
      brand: site.name,
      line: site.tagline,
      compact: window.matchMedia('(max-width: 767px)').matches,
      cancelled: () => cancelled,
      handlers: {
        pose: (p) => {
          subs.current.forEach((f) => f(p));
          setRoom((r) => (r === p.room ? r : p.room));
          const o = origin.current;
          if (o && Math.hypot(p.x - o.x, p.z - o.z) > 2.5) {
            origin.current = null;
            setMoved(true);
          }
        },
        hover: setHover,
        inspect: (p) => {
          setItem(p);
          if (p) {
            setPanel(null);
            setChat(false);
            setMap(false);
            setHelp(false);
          }
        },
        hotspot: (h) => hotspotRef.current(h),
        keeper: () => {
          setItem(null);
          setPanel(null);
          setChat(true);
        },
        intro: (on) => {
          setIntro(on);
          if (!on) origin.current = made ? { x: made.pose().x, z: made.pose().z } : { x: 0, z: -2.4 };
        },
        error: (m) => {
          setError(m);
          setStatus('error');
        },
      },
    })
      .then((e) => {
        if (cancelled) {
          e.dispose();
          return;
        }
        made = e;
        engineRef.current = e;
        e.setLabel(labelRef.current);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error(err);
        setError('This browser could not start the 3D view.');
        setStatus('error');
      });
    return () => {
      cancelled = true;
      made?.dispose();
      engineRef.current = null;
    };
  }, [ready]);

  /* stock or shelves changed (another tab, the admin): rebuild the shop around the shopper */
  useEffect(() => {
    const e = engineRef.current;
    if (status !== 'ready' || !e || builtWith.current === catalog) return;
    builtWith.current = catalog;
    e.setCatalog(catalog);
  }, [catalog, status]);

  useEffect(() => {
    engineRef.current?.setCompact(compact);
  }, [compact, status]);

  /* ?product=, ?room= and ?shelf= open the shop already walking there */
  useEffect(() => {
    if (status !== 'ready' || handled.current) return;
    handled.current = true;
    const e = engineRef.current;
    if (!e) return;
    const pid = sp.get('product');
    const rid = sp.get('room');
    const sid = sp.get('shelf');
    if (pid || rid || sid || window.matchMedia('(prefers-reduced-motion: reduce)').matches) e.skipIntro();
    const cat = catalogRef.current;
    if (pid) {
      const p = cat.products.find((x) => x.id === pid || x.slug === pid);
      if (p && !e.walkToProduct(p.id)) {
        setItem(p);
        toast(`${p.name} is kept in the stockroom. You can still add it to your bag.`);
      }
    } else if (rid) {
      if (!e.walkToRoom(rid)) toast('That room is not in the shop any more.');
    } else if (sid) {
      const s = cat.shelves.find((x) => x.id === sid);
      if (s) e.walkToRoom(s.roomId);
    }
  }, [status, sp, toast]);

  /* the page behind stays put */
  useEffect(() => {
    const el = document.documentElement;
    const prev = el.style.overflow;
    el.style.overflow = 'hidden';
    return () => {
      el.style.overflow = prev;
    };
  }, []);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (help) setHelp(false);
      else if (map) setMap(false);
      else if (chat) setChat(false);
      else if (panel && !item) setPanel(null);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [help, map, chat, panel, item]);

  /* ───────────── actions ───────────── */
  const walkRoom = useCallback(
    (id: string) => {
      engineRef.current?.walkToRoom(id);
      setPanel(null);
      setMap(false);
      if (compact) setChat(false);
    },
    [compact],
  );
  const walkProduct = useCallback(
    (id: string) => {
      if (!engineRef.current?.walkToProduct(id)) toast('That piece is not on a shelf yet.');
      else setPanel(null);
      if (compact) setChat(false);
    },
    [compact, toast],
  );
  const closeItem = useCallback(() => {
    engineRef.current?.release();
    setItem(null);
  }, []);
  const toggleChat = useCallback(() => {
    if (!chat && item) closeItem();
    setPanel(null);
    setMap(false);
    setHelp(false);
    setChat(!chat);
  }, [chat, item, closeItem]);
  const openPanel = useCallback(
    (list: PanelList) => {
      if (item) closeItem();
      setChat(false);
      setMap(false);
      setHelp(false);
      setPanel(list);
    },
    [item, closeItem],
  );
  /** "Details" from a list: show the card without walking over to the shelf */
  const openProduct = useCallback((p: Product) => {
    setChat(false);
    setItem(p);
  }, []);
  const onHotspot = useCallback(
    (h: Hotspot) => {
      const e = engineRef.current;
      if (!e) return;
      const cat = catalogRef.current;
      if (h.kind === 'counter') {
        setPanel(null);
        e.walkToKeeper();
        return;
      }
      if (h.kind === 'room' && h.roomId) {
        setPanel(null);
        e.walkToRoom(h.roomId);
        return;
      }
      if (h.kind === 'shelf' && h.shelfId) {
        const sh = cat.shelves.find((x) => x.id === h.shelfId);
        if (!sh) return;
        const rm = cat.rooms.find((r) => r.id === sh.roomId);
        const list = productsOnShelf(cat.products, sh.id);
        const one = list.length > 0 && list.every((p) => p.category === list[0].category) ? list[0].category : null;
        openPanel({
          title: sh.name,
          blurb: sh.type === 'island' ? 'On the display table' : 'On the wall shelf',
          theme: rm?.theme ?? 'night',
          products: list,
          from: rm?.name ?? 'In the shop',
          href: one ? `/shop/${one}` : undefined,
          hrefLabel: one ? `See all ${categoryMeta[one].name.toLowerCase()}` : undefined,
        });
        return;
      }
      if (h.kind === 'promo' && h.promo) {
        const pr = h.promo;
        const info = describeLink(pr.link, cat);
        if (info.kind === 'meera') {
          if (item) closeItem();
          setPanel(null);
          setMap(false);
          setHelp(false);
          setChat(true);
        } else if (info.kind === 'room') {
          setPanel(null);
          e.walkToRoom(info.roomId);
        } else if (info.kind === 'product') {
          setPanel(null);
          if (!e.walkToProduct(info.product.id)) setItem(info.product);
        } else if (info.kind === 'list') {
          openPanel({ title: pr.title || info.label, blurb: pr.sub || info.blurb, theme: pr.theme, products: info.products, href: info.href, from: 'From the wall' });
        }
      }
    },
    [item, closeItem, openPanel],
  );
  hotspotRef.current = onHotspot;
  const onAction = useCallback(
    (a: NonNullable<Reply['action']>) => {
      const e = engineRef.current;
      if (!e) return;
      if (a.kind === 'room') {
        e.walkToRoom(a.roomId);
        if (compact) setChat(false);
      } else if (a.kind === 'product') {
        e.walkToProduct(a.productId);
        if (compact) setChat(false);
      } else if (a.kind === 'bag') setCartOpen(true);
      else if (a.kind === 'checkout') router.push('/checkout');
      else if (a.kind === 'keeper') e.walkToKeeper();
    },
    [compact, router, setCartOpen],
  );
  const leave = () => {
    if (window.history.length > 1) router.back();
    else router.push('/');
  };

  const roomObj = room >= 0 ? layout.rooms[room] : null;
  const showHint = status === 'ready' && !intro && !moved && !item && !chat && !panel;

  return (
    <div className="fixed inset-0 z-[60] overflow-hidden bg-night text-pearl" role="dialog" aria-label="Walk the shop" aria-modal="true">
      <canvas ref={canvasRef} className="block h-full w-full touch-none outline-none" aria-label="3D view of the shop. Prefer not to walk? Use the room list or the Ask Meera chat." />
      {/* a soft lens vignette: darker corners pull the eye to the middle, the way a real camera does */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_46%,transparent_58%,rgba(14,9,38,0.34)_100%)]" />
      <HoverLabel info={hover} labelRef={labelRef} />

      {status === 'ready' ? (
        <>
          <div className={cn('pointer-events-none absolute inset-x-0 top-[26%] z-10 flex flex-col items-center gap-3 px-6 text-center transition-opacity duration-700', intro ? 'opacity-100' : 'opacity-0')} aria-hidden="true">
            <div className="bg-night/70 px-6 py-4 backdrop-blur-sm sm:px-10 sm:py-6">
              <p className="font-display text-4xl sm:text-6xl">Welcome in</p>
              <p className="mx-auto mt-2 max-w-sm text-base text-pearl sm:text-lg">Walk the rooms, take a piece off the shelf, pay at the counter.</p>
            </div>
          </div>

          <TopBar
            onLeave={leave}
            roomName={intro ? '' : roomObj ? roomObj.room.name : 'Main hall'}
            roomColor={roomObj ? roomThemes[roomObj.room.theme].accent : null}
            bagCount={bagCount}
            onBag={() => setCartOpen(true)}
            chatOpen={chat}
            onChat={toggleChat}
            mapOpen={map}
            onMap={() => {
              setHelp(false);
              setMap((m) => !m);
            }}
            onHelp={() => setHelp((h) => !h)}
          />

          {!compact ? (
            mapDesk ? (
              <div className="absolute left-4 top-[4.25rem] z-20">
                <MapCard layout={layout} subscribe={subscribe} onRoom={walkRoom} onClose={() => setMapDesk(false)} />
              </div>
            ) : (
              <button type="button" onClick={() => setMapDesk(true)} className={cn(hudBtn, 'absolute left-4 top-[4.25rem] z-20')}>
                Shop map
              </button>
            )
          ) : null}
          {compact && map ? (
            <div className="absolute inset-0 z-30 flex items-end bg-night/55" onClick={() => setMap(false)}>
              <div className="walk-panel w-full" onClick={(e) => e.stopPropagation()}>
                <MapCard layout={layout} subscribe={subscribe} onRoom={walkRoom} onClose={() => setMap(false)} sheet />
              </div>
            </div>
          ) : null}

          {!item && !chat && !panel && !map ? (
            <>
              <TurnPad onTurn={(r) => engineRef.current?.turnBy(r)} />
              <RoomBar layout={layout} current={roomObj ? roomObj.room.id : null} onRoom={walkRoom} onCounter={() => engineRef.current?.walkToKeeper()} />
            </>
          ) : null}
          <Hint show={showHint}>{touch ? 'Drag to look around. Tap the floor to walk. Tap a piece to see it up close.' : 'Drag to look around, click the floor to walk (or use W A S D). Click a piece to see it up close.'}</Hint>
          {help ? <HelpCard onClose={() => setHelp(false)} /> : null}

          {panel && !item ? <PromoPanel key={panel.title} list={panel} shop={catalog} onClose={() => setPanel(null)} onWalkProduct={walkProduct} onOpenProduct={openProduct} /> : null}
          {item ? <ItemPanel key={item.id} product={item} shop={catalog} onClose={closeItem} onGoto={walkProduct} /> : null}
          <MeeraChat open={chat} onClose={() => setChat(false)} shop={catalog} onWalkProduct={walkProduct} onWalkRoom={walkRoom} onAction={onAction} />
        </>
      ) : null}

      {status === 'loading' ? <WalkSplash /> : null}
      {status === 'error' ? (
        <div className="absolute inset-0 z-30 grid place-items-center bg-night p-6">
          <div className="max-w-md bg-pearl p-7 text-night">
            <h1 className="font-display text-3xl leading-tight">The 3D shop could not open</h1>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-dusk">{error || 'This device could not start the 3D view.'} Everything in the shop is still here as a normal list, and you can pay the usual way.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button href="/shop">Browse all jewellery</Button>
              <Button variant="tonal" onClick={() => window.location.reload()}>
                Try again
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
