// Everything the shop owner may want to change lives here.

export const API = 'https://backend.a7fashion.in/api/v1';

// The live store that handles login, payment and order tracking.
export const STORE = 'https://www.a7fashion.in';

// Optional: digits only, with country code (example: 919876543210).
// When it is filled in, an "Order on WhatsApp" button appears in the bag.
export const WHATSAPP = '';

// Put a photo in public/img and write its name here, for example photo: 'img/saif.webp'.
export const OWNERS = [
  { name: 'Saif Abdullah', initials: 'SA', role: 'Owner', photo: '' },
  { name: 'Mohd Faizan', initials: 'MF', role: 'Owner', photo: '' },
];

// Body measurement in inches → size on the label.
export const SIZE_GUIDE = {
  tops: { label: 'Chest', min: 34, max: 50, start: 40, sizes: [['XS', 36], ['S', 38], ['M', 40], ['L', 42], ['XL', 44], ['XXL', 46], ['XXXL', 50]] },
  lowers: { label: 'Waist', min: 26, max: 38, start: 30, sizes: [['28', 28], ['30', 30], ['32', 32], ['34', 34], ['36', 36], ['38', 38]] },
};
