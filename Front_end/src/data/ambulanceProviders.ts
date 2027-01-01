export interface AmbulanceProvider {
  id: string;
  name: string;
  location: string;
  phone: string;
  alternatePhone?: string;
}

export const AMBULANCE_PROVIDERS: AmbulanceProvider[] = [
  {
    id: 'national-102',
    name: 'National Ambulance',
    location: 'Nationwide',
    phone: '102',
  },
  {
    id: 'red-cross-1130',
    name: 'Nepal Red Cross Ambulance',
    location: 'Major cities',
    phone: '1130',
  },
  {
    id: 'life-guard-biratnagar',
    name: 'Life Guard Hospital Ambulance',
    location: 'Bargachhi, Biratnagar',
    phone: '021-463177',
    alternatePhone: '9819088987',
  },
  {
    id: 'morang-hospital',
    name: 'Morang Hospital Ambulance',
    location: 'Pathari-Sanischare, Morang',
    phone: '021-555343',
    alternatePhone: '9805306779',
  },
  {
    id: 'red-cross-surunga',
    name: 'Red Cross Ambulance Surunga',
    location: 'Surunga, Jhapa',
    phone: '023-550100',
  },
  {
    id: 'laxmi-run-data',
    name: 'Laxmi Run Data Smriti Sewa',
    location: 'Birtamod, Jhapa',
    phone: '9804910985',
  },
  {
    id: 'dharan-ambulance-stand',
    name: 'Dharan Ambulance Parking Stand',
    location: 'Dharan, Sunsari',
    phone: '9827383283',
  },
  {
    id: 'dhankuta-district-hospital',
    name: 'Dhankuta District Hospital Ambulance',
    location: 'Dhankuta Bazaar',
    phone: '9842060752',
    alternatePhone: '9852050678',
  },
];
