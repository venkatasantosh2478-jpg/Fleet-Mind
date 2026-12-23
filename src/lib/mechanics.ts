export type Mechanic = {
  id: string;
  name: string;
  area: string;
  address: string;
  phone: string;
  whatsapp: string; // digits with country code
  specialties: string[];
  open24h: boolean;
  hours: string;
  rating: number;
  lat: number;
  lng: number;
};

/** Sample directory (not real businesses). Labelled "Sample" wherever shown. */
export const MECHANICS: Mechanic[] = [
  { id: 'm1', name: 'Sri Balaji Diesel & Tyres', area: 'Gajuwaka', address: 'NH-16 Service Lane, Gajuwaka', phone: '+91 98480 00911', whatsapp: '919848000911', specialties: ['Tyres', 'Engine', 'Towing'], open24h: true, hours: 'Open 24 hours', rating: 4.6, lat: 17.69, lng: 83.21 },
  { id: 'm2', name: 'Vizag Fleet Auto Works', area: 'Madhurawada', address: 'Madhurawada Junction', phone: '+91 98480 00842', whatsapp: '919848000842', specialties: ['Brakes', 'Electrical', 'AC'], open24h: false, hours: '07:00 – 21:00', rating: 4.4, lat: 17.8, lng: 83.37 },
  { id: 'm3', name: 'Coastal Truck Care', area: 'MVP Colony', address: 'MVP Double Road', phone: '+91 98480 00733', whatsapp: '919848000733', specialties: ['Engine', 'Electrical'], open24h: false, hours: '08:00 – 20:00', rating: 4.2, lat: 17.74, lng: 83.33 },
  { id: 'm4', name: 'NH16 Rescue & Towing', area: 'Anakapalle', address: 'Anakapalle Bypass', phone: '+91 98480 00655', whatsapp: '919848000655', specialties: ['Towing', 'Tyres'], open24h: true, hours: 'Open 24 hours', rating: 4.7, lat: 17.69, lng: 83.0 },
  { id: 'm5', name: 'Dwaraka Body & Paint', area: 'Dwaraka Nagar', address: 'Dwaraka Nagar Main Rd', phone: '+91 98480 00588', whatsapp: '919848000588', specialties: ['Body', 'AC'], open24h: false, hours: '09:00 – 19:00', rating: 4.1, lat: 17.72, lng: 83.3 },
  { id: 'm6', name: 'Pendurthi Brake & Clutch', area: 'Pendurthi', address: 'Pendurthi Junction', phone: '+91 98480 00477', whatsapp: '919848000477', specialties: ['Brakes', 'Engine'], open24h: false, hours: '07:30 – 20:30', rating: 4.3, lat: 17.78, lng: 83.2 },
  { id: 'm7', name: 'Highway Battery & Electricals', area: 'Gajuwaka', address: 'Gajuwaka Main Road', phone: '+91 98480 00366', whatsapp: '919848000366', specialties: ['Electrical'], open24h: true, hours: 'Open 24 hours', rating: 4.5, lat: 17.7, lng: 83.22 },
];

export const SPECIALTIES = ['Tyres', 'Engine', 'Brakes', 'Electrical', 'AC', 'Towing', 'Body'];
export const telHref = (p: string) => `tel:${p.replace(/\s+/g, '')}`;
export const waHref = (m: Mechanic, msg = 'Hello, I need a truck repair. Are you available now?') =>
  `https://wa.me/${m.whatsapp}?text=${encodeURIComponent(msg)}`;
export const dirHref = (m: Mechanic) => `https://www.openstreetmap.org/directions?to=${m.lat}%2C${m.lng}`;
