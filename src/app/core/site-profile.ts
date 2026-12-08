/**
 * Public-facing BookNest contact and social details.
 * Add verified details when they are available; never place passwords or API secrets here.
 */
export const SITE_PROFILE = {
  propertyName: 'BookNest Stratford',
  area: 'Stratford, East London',
  // The map shows Stratford Station as a LOCAL AREA REFERENCE, not a hotel address.
  locationLandmark: 'Stratford Station, London E15',
  locationMap: 'https://www.google.com/maps?q=Stratford+Station+London&output=embed',
  directionsUrl: 'https://www.google.com/maps/search/?api=1&query=Stratford+Station+London',
  // Reserved example contacts for this academic demonstration, not active support channels.
  hotelAddress: '',
  contactEmail: 'hello@booknest.example',
  contactPhone: '07700 900123',
  contactIsDemo: true,
  socialLinks: [
    { label: 'Instagram', shortLabel: 'IG', url: '' },
    { label: 'Facebook', shortLabel: 'f', url: '' },
    { label: 'YouTube', shortLabel: 'YT', url: '' }
  ]
};
