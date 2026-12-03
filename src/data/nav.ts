import { categoryMeta, categoryOrder } from './meta';

export interface NavLink {
  label: string;
  href: string;
}
export interface NavGroup {
  title: string;
  links: NavLink[];
}
export interface NavItem extends NavLink {
  /** opens the big menu */
  mega?: boolean;
}

export const shopGroups: NavGroup[] = [
  { title: 'By category', links: categoryOrder.map((c) => ({ label: categoryMeta[c].name, href: `/shop/${c}` })) },
  {
    title: 'Collections',
    links: [
      { label: 'New arrivals', href: '/shop?sort=newest' },
      { label: 'Bestsellers', href: '/shop?sort=bestselling' },
      { label: 'Exclusive', href: '/shop?tag=exclusive' },
      { label: 'Under ₹499', href: '/shop?under=499' },
      { label: 'On offer', href: '/shop?sort=discount' },
      { label: 'Gifts', href: '/shop?occasion=gifting' },
    ],
  },
  {
    title: 'Shop for',
    links: [
      { label: 'Women', href: '/shop?for=women' },
      { label: 'Men', href: '/shop?for=men' },
      { label: 'All jewellery', href: '/shop' },
    ],
  },
];

export const mainNav: NavItem[] = [
  { label: 'Shop', href: '/shop', mega: true },
  { label: 'Women', href: '/shop?for=women' },
  { label: 'Men', href: '/shop?for=men' },
  { label: 'Exclusive', href: '/shop?tag=exclusive' },
];

export const footerNav: NavGroup[] = [
  {
    title: 'Shop',
    links: [
      ...categoryOrder.slice(0, 5).map((c) => ({ label: categoryMeta[c].name, href: `/shop/${c}` })),
      { label: 'Exclusive', href: '/shop?tag=exclusive' },
    ],
  },
  {
    title: 'Help',
    links: [
      { label: 'Track your order', href: '/track' },
      { label: 'Shipping and returns', href: '/contact#shipping' },
      { label: 'Jewellery care', href: '/contact#care' },
      { label: 'Contact', href: '/contact' },
      { label: 'Wishlist', href: '/wishlist' },
    ],
  },
];
