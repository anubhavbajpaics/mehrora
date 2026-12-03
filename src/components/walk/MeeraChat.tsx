'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ProductArtFor } from '@/components/art/ProductArt';
import { Button } from '@/components/ui/Button';
import { IconArrowRight, IconClose } from '@/components/ui/Icon';
import { roomThemes } from '@/data/meta';
import type { Product, Room } from '@/data/types';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { cartCount, cartSubtotal, useCart } from '@/store';
import { answer, newMemory, starters, type Memory, type Reply, type Shop } from './shopkeeper-ai';
import { panelShell } from './WalkHud';

interface Msg {
  id: number;
  from: 'me' | 'meera';
  text: string;
  picks?: Product[];
  rooms?: Room[];
  chips?: string[];
}

const HELLO: Msg = { id: 0, from: 'meera', text: 'Namaste, I am Meera. Tell me a budget, an occasion or what you would like to wear, and I will find it and walk you there.', chips: starters };

export function MeeraChat({ open, onClose, shop, onWalkProduct, onWalkRoom, onAction }: { open: boolean; onClose: () => void; shop: Shop; onWalkProduct: (id: string) => void; onWalkRoom: (id: string) => void; onAction: (a: NonNullable<Reply['action']>) => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const mem = useRef<Memory>(newMemory());
  const idRef = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number>(0);
  const lines = useCart((s) => s.lines);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [msgs, typing, open]);
  useEffect(() => {
    if (open && typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches) inputRef.current?.focus();
  }, [open]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function send(raw: string) {
    const q = raw.trim();
    if (!q || typing) return;
    setMsgs((m) => [...m, { id: idRef.current++, from: 'me', text: q }]);
    setText('');
    setTyping(true);
    timer.current = window.setTimeout(() => {
      const r = answer(q, shop, mem.current, { count: cartCount(lines), subtotal: cartSubtotal(lines) });
      mem.current = r.memory;
      setMsgs((m) => [...m, { id: idRef.current++, from: 'meera', text: r.reply.text, picks: r.reply.picks, rooms: r.reply.rooms, chips: r.reply.chips }]);
      setTyping(false);
      if (r.reply.action) onAction(r.reply.action);
    }, 420);
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send(text);
  };
  const roomName = (p: Product) => shop.rooms.find((r) => r.id === p.roomId)?.name ?? 'Stockroom';

  return (
    <aside className={cn(panelShell, !open && 'hidden')} aria-label="Ask Meera" aria-hidden={!open}>
      <div className="flex items-center justify-between gap-3 border-b border-mist px-5 py-4">
        <div>
          <h2 className="font-display text-xl leading-none">Ask Meera</h2>
          <p className="mt-1.5 text-sm text-dusk">Answers from what is on the shelves right now</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close chat" className="-mr-2 p-2 text-dusk hover:text-night">
          <IconClose size={20} />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4" role="log" aria-live="polite">
        {msgs.map((m) => (
          <div key={m.id} className={cn('flex flex-col gap-2', m.from === 'me' ? 'items-end' : 'items-start')}>
            <p className={cn('max-w-[88%] px-3.5 py-2.5 text-[0.9375rem] leading-snug', m.from === 'me' ? 'bg-night text-pearl' : 'bg-veil')}>{m.text}</p>
            {m.picks?.length ? (
              <ul className="grid w-full gap-2">
                {m.picks.map((p) => (
                  <li key={p.id} className="flex gap-3 border border-mist bg-white p-2.5">
                    <div className="relative h-[4.5rem] w-14 shrink-0 overflow-hidden bg-veil">
                      {p.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.image} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <ProductArtFor product={p} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display truncate text-base leading-tight">{p.name}</p>
                      <p className="tnum mt-0.5 truncate text-sm text-dusk">
                        {p.stock <= 0 ? 'Sold out' : formatPrice(p.price)} <span aria-hidden="true">·</span> {roomName(p)}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
                        {p.shelfId ? (
                          <button type="button" onClick={() => onWalkProduct(p.id)} className="link-u text-ruby">
                            Take me there
                          </button>
                        ) : null}
                        <Link href={`/product/${p.slug}`} className="link-u">
                          Full page
                        </Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            {m.rooms?.length ? (
              <ul className="flex flex-wrap gap-2">
                {m.rooms.map((r) => (
                  <li key={r.id}>
                    <button type="button" className="chip" onClick={() => onWalkRoom(r.id)}>
                      <span className="h-2.5 w-2.5 rotate-45" style={{ background: roomThemes[r.theme].accent }} aria-hidden="true" />
                      {r.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {m.chips?.length && m.id === msgs[msgs.length - 1]?.id ? (
              <ul className="flex flex-wrap gap-2">
                {m.chips.map((c) => (
                  <li key={c}>
                    <button type="button" className="chip" onClick={() => send(c)}>
                      {c}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
        {typing ? (
          <p className="inline-flex gap-1 bg-veil px-3.5 py-3" aria-label="Meera is typing">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-dusk" style={{ animationDelay: `${i * 160}ms` }} />
            ))}
          </p>
        ) : null}
        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="flex gap-2 border-t border-mist bg-pearl p-3">
        <label className="sr-only" htmlFor="meera-input">
          Ask Meera
        </label>
        <input
          id="meera-input"
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Jhumkas under 800, gift for my sister…"
          autoComplete="off"
          enterKeyHint="send"
          className="h-12 min-w-0 flex-1 border border-mist bg-white px-4 text-base text-night outline-none placeholder:text-dusk/70 focus:border-night"
        />
        <Button type="submit" aria-label="Send" disabled={!text.trim() || typing} className="w-12 !px-0">
          <IconArrowRight size={20} />
        </Button>
      </form>
    </aside>
  );
}
