import Link from 'next/link';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'solid' | 'gold' | 'light' | 'tonal' | 'tonal-dark';
type Size = 'sm' | 'md' | 'lg';

interface Common {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  className?: string;
  children: ReactNode;
}
type AsLink = Common & { href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'className' | 'children'>;
type AsButton = Common & { href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'>;

const variantClass: Record<Variant, string> = {
  solid: '',
  gold: 'btn-gold',
  light: 'btn-light',
  tonal: 'btn-tonal',
  'tonal-dark': 'btn-tonal-dark',
};
const sizeClass: Record<Size, string> = { sm: 'btn-sm', md: '', lg: 'btn-lg' };

/**
 * Primary action: a pill that turns gold on hover. `gold` is for the one "Go to shop" style call per screen.
 * Pass `href` for a link (Next <Link> for internal, <a> for external/mailto/tel).
 *
 *   <Button href="/shop" size="lg">Shop the collection</Button>
 *   <Button variant="tonal" onClick={...}>Add to wishlist</Button>
 */
export function Button(props: AsLink | AsButton) {
  const { variant = 'solid', size = 'md', block, className, children, ...rest } = props;
  const cls = cn('btn', variantClass[variant], sizeClass[size], block && 'btn-block', className);

  if ('href' in rest && rest.href !== undefined) {
    const { href, ...anchor } = rest as AsLink;
    const external = /^(https?:|mailto:|tel:|#)/.test(href);
    if (external) {
      return (
        <a href={href} className={cls} {...anchor}>
          {children}
        </a>
      );
    }
    return (
      <Link href={href} className={cls} {...anchor}>
        {children}
      </Link>
    );
  }
  const { type = 'button', ...btn } = rest as AsButton;
  return (
    <button type={type} className={cls} {...btn}>
      {children}
    </button>
  );
}

/** Quiet inline link with a drawn underline. */
export function TextLink({ href, children, className, ...rest }: { href: string; children: ReactNode; className?: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const external = /^(https?:|mailto:|tel:)/.test(href);
  const cls = cn('link-u inline-block font-medium', className);
  return external ? (
    <a href={href} className={cls} {...rest}>
      {children}
    </a>
  ) : (
    <Link href={href} className={cls} {...rest}>
      {children}
    </Link>
  );
}
