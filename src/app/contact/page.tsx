import type { Metadata } from 'next';
import { ContactView } from '@/components/contact/ContactView';

export const metadata: Metadata = {
  title: 'Contact and help',
  description: 'Shipping, returns, jewellery care and how to reach Mehrora on WhatsApp, email and Instagram.',
};

export default function ContactPage() {
  return <ContactView />;
}
