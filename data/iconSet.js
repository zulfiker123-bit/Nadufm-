'use strict';

// Custom Duotone Geometric SVG Icon Library for Nadufm Portal
// Each entry contains inner SVG shapes on a 24x24 viewBox using currentColor.

export const ICONS = {
  'grid-menu': `
    <rect x="3" y="3" width="7.5" height="7.5" rx="2.2" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.85"/>
    <rect x="13.5" y="3" width="7.5" height="7.5" rx="2.2" stroke="currentColor" stroke-width="1.85"/>
    <rect x="3" y="13.5" width="7.5" height="7.5" rx="2.2" stroke="currentColor" stroke-width="1.85"/>
    <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2.2" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.85"/>
  `,
  'home': `
    <path d="M4 10.5L12 3.8L20 10.5V19.2C20 19.86 19.46 20.4 18.8 20.4H5.2C4.54 20.4 4 19.86 4 19.2V10.5Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M9.5 20.4V14.2C9.5 13.54 10.04 13 10.7 13H13.3C13.96 13 14.5 13.54 14.5 14.2V20.4" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'search': `
    <circle cx="10.8" cy="10.8" r="6.8" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <path d="M16 16L20.5 20.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  `,
  'menu': `
    <path d="M4 6.5H20M4 12H16.5M4 17.5H20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  `,
  'close': `
    <path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  `,
  'chevron-right': `
    <path d="M9 5.5L15.5 12L9 18.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'refresh': `
    <path d="M20 11A8 8 0 0 0 6.3 5.7L4 8" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M4 4V8H8" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M4 13A8 8 0 0 0 17.7 18.3L20 16" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M20 20V16H16" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'external-link': `
    <path d="M14 4H20V10" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M10.5 13.5L20 4" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M18 13.5V18.2C18 19.2 17.2 20 16.2 20H5.8C4.8 20 4 19.2 4 18.2V7.8C4 6.8 4.8 6 5.8 6H10.5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'logout': `
    <path d="M10 4.5H6C4.9 4.5 4 5.4 4 6.5V17.5C4 18.6 4.9 19.5 6 19.5H10" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M15.5 8L20 12L15.5 16" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M9.5 12H19.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'mosque': `
    <path d="M12 2.8V4.6" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M7 12C7 8.4 9.6 6 12 4.6C14.4 6 17 8.4 17 12H7Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M3.5 12H20.5V20H3.5V12Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M10.2 20V16.2C10.2 15.2 11 14.4 12 14.4C13 14.4 13.8 15.2 13.8 16.2V20" stroke="currentColor" stroke-width="1.85"/>
    <path d="M4.5 9V12M19.5 9V12" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'building': `
    <path d="M4.5 20V7.5L12 3.5L19.5 7.5V20H4.5Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M9.5 20V15H14.5V20" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <circle cx="12" cy="9.5" r="1.4" fill="currentColor"/>
    <path d="M3 20H21" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'chalkboard': `
    <rect x="3" y="4.5" width="18" height="12" rx="2.2" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.85"/>
    <path d="M7 9.5H13.5M7 12.8H11" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M8.5 16.5L6.8 20.5M15.5 16.5L17.2 20.5M12 16.5V20.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'users': `
    <circle cx="9.2" cy="8.2" r="3.2" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.85"/>
    <path d="M3.5 19.2C3.5 15.9 6.1 13.8 9.2 13.8C12.3 13.8 14.9 15.9 14.9 19.2" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <circle cx="16.4" cy="9.2" r="2.4" stroke="currentColor" stroke-width="1.8"/>
    <path d="M16.4 14.2C18.6 14.4 20.5 16.1 20.5 19.2" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'mic': `
    <rect x="8.8" y="3.5" width="6.4" height="10.2" rx="3.2" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.85"/>
    <path d="M5.5 11.2C5.5 14.8 8.4 17.5 12 17.5C15.6 17.5 18.5 14.8 18.5 11.2" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M12 17.5V20.8M8.8 20.8H15.2" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'tie-user': `
    <circle cx="12" cy="7.5" r="3.5" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.85"/>
    <path d="M5 19.8C5 16.1 8.1 13.8 12 13.8C15.9 13.8 19 16.1 19 19.8" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M12 13.8L10.8 17.2L12 19.2L13.2 17.2L12 13.8Z" fill="currentColor"/>
  `,
  'landmark': `
    <path d="M3.5 9.5L12 4L20.5 9.5H3.5Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M6.5 9.5V17.5M10.2 9.5V17.5M13.8 9.5V17.5M17.5 9.5V17.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M3.5 20H20.5M4.8 17.5H19.2" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'phone': `
    <path d="M6.4 4.2H9.6L11.2 8.2L9.2 9.8C10.3 12 12 13.7 14.2 14.8L15.8 12.8L19.8 14.4V17.6C19.8 18.8 18.8 19.8 17.6 19.8C10.2 19.4 4.6 13.8 4.2 6.4C4.2 5.2 5.2 4.2 6.4 4.2Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
  `,
  'phone-wave': `
    <path d="M5.8 4.8H8.8L10.3 8.4L8.5 9.9C9.5 12 11.2 13.6 13.3 14.7L14.8 12.9L18.4 14.4V17.4C18.4 18.5 17.5 19.4 16.4 19.4C9.5 19 4.2 13.7 3.8 6.8C3.8 5.7 4.7 4.8 5.8 4.8Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M14.5 5.2C16.8 5.6 18.6 7.4 19 9.7" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M14.2 8.3C15.1 8.5 15.7 9.1 15.9 10" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'map-pin': `
    <path d="M12 21C12 21 18.5 15.1 18.5 10.2C18.5 6.6 15.6 3.8 12 3.8C8.4 3.8 5.5 6.6 5.5 10.2C5.5 15.1 12 21 12 21Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <circle cx="12" cy="10.2" r="2.4" fill="currentColor"/>
  `,
  'mail': `
    <rect x="3.5" y="5.5" width="17" height="13" rx="2.4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.85"/>
    <path d="M4.5 7L12 12.6L19.5 7" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'award': `
    <circle cx="12" cy="9.2" r="5.5" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.85"/>
    <path d="M8.5 13.8L7.2 20.6L12 18.3L16.8 20.6L15.5 13.8" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <circle cx="12" cy="9.2" r="2" fill="currentColor"/>
  `,
  'clock': `
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.85"/>
    <path d="M12 7.2V12.2L15.4 14.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'book-open': `
    <path d="M12 6.2C9.8 4.7 6.8 4.3 4 5V18.2C6.8 17.5 9.8 17.9 12 19.4C14.2 17.9 17.2 17.5 20 18.2V5C17.2 4.3 14.2 4.7 12 6.2Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M12 6.2V19.4" stroke="currentColor" stroke-width="1.85"/>
  `,
  'bell': `
    <path d="M18 15.8V10.5C18 7.2 15.3 4.5 12 4.5C8.7 4.5 6 7.2 6 10.5V15.8L4.2 17.8H19.8L18 15.8Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M9.8 18C10.1 19.3 11 20.2 12 20.2C13 20.2 13.9 19.3 14.2 18" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M12 3V4.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'calendar': `
    <rect x="3.8" y="5.5" width="16.4" height="14.5" rx="2.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <path d="M3.8 10.2H20.2" stroke="currentColor" stroke-width="1.85"/>
    <path d="M8.2 3.5V7M15.8 3.5V7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    <circle cx="8.5" cy="14.2" r="1.1" fill="currentColor"/>
    <circle cx="12" cy="14.2" r="1.1" fill="currentColor"/>
    <circle cx="15.5" cy="14.2" r="1.1" fill="currentColor"/>
  `,
  'calendar-off': `
    <rect x="3.8" y="5.5" width="16.4" height="14.5" rx="2.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <path d="M3.8 10.2H20.2" stroke="currentColor" stroke-width="1.85"/>
    <path d="M8.2 3.5V7M15.8 3.5V7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M12 13.2L12.7 14.6L14.2 14.8L13.1 15.8L13.4 17.3L12 16.6L10.6 17.3L10.9 15.8L9.8 14.8L11.3 14.6L12 13.2Z" fill="currentColor"/>
  `,
  'grad-cap': `
    <path d="M2.8 9.2L12 4.8L21.2 9.2L12 13.6L2.8 9.2Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M6.4 11.2V16.2C6.4 17.9 8.9 19.3 12 19.3C15.1 19.3 17.6 17.9 17.6 16.2V11.2" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M20.2 10V15.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'user-plus': `
    <circle cx="9.8" cy="8.2" r="3.4" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.85"/>
    <path d="M3.5 19.5C3.5 16 6.3 13.8 9.8 13.8C13.3 13.8 16.1 16 16.1 19.5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M18.2 8.5V13.5M15.7 11H20.7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  `,
  'bar-chart': `
    <rect x="4" y="13" width="3.8" height="7" rx="1.1" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.85"/>
    <rect x="10.1" y="5.5" width="3.8" height="14.5" rx="1.1" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.85"/>
    <rect x="16.2" y="9.5" width="3.8" height="10.5" rx="1.1" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.85"/>
  `,
  'id-badge': `
    <rect x="5" y="4.5" width="14" height="16" rx="2.4" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <circle cx="12" cy="10.5" r="2.2" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.75"/>
    <path d="M8.5 16.8C9 15.2 10.4 14.4 12 14.4C13.6 14.4 15 15.2 15.5 16.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M9.8 3V5.5M14.2 3V5.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'id-card': `
    <rect x="3" y="5.2" width="18" height="13.6" rx="2.4" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <circle cx="8.6" cy="10.8" r="1.9" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.7"/>
    <path d="M5.8 15.8C6.3 14.4 7.3 13.8 8.6 13.8C9.9 13.8 10.9 14.4 11.4 15.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M13.8 10H18.2M13.8 13.5H17.2" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'id-card-search': `
    <rect x="3" y="5.2" width="18" height="13.6" rx="2.4" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <circle cx="10" cy="11.2" r="2.8" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.75"/>
    <path d="M12.2 13.4L14.8 16" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M15.4 9.5H18.2M15.4 12.6H18.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  `,
  'wallet': `
    <rect x="3.2" y="6" width="17.6" height="13" rx="2.6" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <path d="M5.5 6L16.5 3.6C17.4 3.4 18.2 4.1 18.2 5V6" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <rect x="14.5" y="10.5" width="6.3" height="4.4" rx="1.4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.75"/>
    <circle cx="16.8" cy="12.7" r="0.9" fill="currentColor"/>
  `,
  'clipboard-check': `
    <rect x="5" y="4.8" width="14" height="15.7" rx="2.4" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <rect x="9" y="3" width="6" height="3.2" rx="1.2" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.75"/>
    <path d="M8.8 13.2L11 15.4L15.4 10.6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'globe': `
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <ellipse cx="12" cy="12" rx="3.8" ry="8.5" stroke="currentColor" stroke-width="1.7"/>
    <path d="M4 9.5H20M4 14.5H20" stroke="currentColor" stroke-width="1.7"/>
  `,
  'bank': `
    <path d="M3.5 9L12 4L20.5 9H3.5Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M6.2 9V17.2M10 9V17.2M14 9V17.2M17.8 9V17.2" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M3.2 20H20.8M4.5 17.2H19.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'heart-hand': `
    <path d="M12 13.2C12 13.2 7 9.9 7 6.8C7 5.2 8.2 4 9.7 4C10.7 4 11.5 4.5 12 5.3C12.5 4.5 13.3 4 14.3 4C15.8 4 17 5.2 17 6.8C17 9.9 12 13.2 12 13.2Z" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M3.5 16.5H10.5L13.5 18H19.2C19.9 18 20.4 18.6 20.2 19.3C20 19.9 19.4 20.3 18.7 20.3H10L6 19.2H3.5V16.5Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
  `,
  'file-text': `
    <path d="M6 3.8H14L18.5 8.3V19.2C18.5 19.9 17.9 20.5 17.2 20.5H6.8C6.1 20.5 5.5 19.9 5.5 19.2V4.8C5.5 4.2 5.7 3.8 6 3.8Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M13.8 3.8V8.5H18.5" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M8.8 12.2H15.2M8.8 15.6H13.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'books': `
    <rect x="4" y="4.5" width="4.4" height="15" rx="1.2" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.8"/>
    <rect x="9.6" y="4.5" width="4.4" height="15" rx="1.2" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.8"/>
    <path d="M15.4 5.2L19.6 4.4L21 18.8L16.8 19.6L15.4 5.2Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
  `,
  'server': `
    <rect x="3.8" y="4.5" width="16.4" height="6" rx="1.8" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.85"/>
    <rect x="3.8" y="13.5" width="16.4" height="6" rx="1.8" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85"/>
    <circle cx="7.4" cy="7.5" r="1" fill="currentColor"/>
    <circle cx="7.4" cy="16.5" r="1" fill="currentColor"/>
    <path d="M11.5 7.5H16.8M11.5 16.5H16.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  `,
  'calculator': `
    <rect x="5" y="3.5" width="14" height="17" rx="2.4" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <rect x="7.8" y="6.2" width="8.4" height="3.4" rx="0.9" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.6"/>
    <circle cx="8.5" cy="13" r="1" fill="currentColor"/>
    <circle cx="12" cy="13" r="1" fill="currentColor"/>
    <circle cx="15.5" cy="13" r="1" fill="currentColor"/>
    <circle cx="8.5" cy="16.5" r="1" fill="currentColor"/>
    <circle cx="12" cy="16.5" r="1" fill="currentColor"/>
    <circle cx="15.5" cy="16.5" r="1" fill="currentColor"/>
  `,
  'printer': `
    <path d="M7 8.5V4.2H17V8.5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <rect x="3.5" y="8.5" width="17" height="8" rx="2" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.85"/>
    <rect x="7" y="13.8" width="10" height="6.2" rx="1" fill="#ffffff" fill-opacity="0.88" stroke="currentColor" stroke-width="1.8"/>
    <circle cx="16.5" cy="11.2" r="0.9" fill="currentColor"/>
  `,
  'trophy': `
    <path d="M7.5 4.5H16.5V10.5C16.5 13 14.5 15 12 15C9.5 15 7.5 13 7.5 10.5V4.5Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M7.5 6H4.8C4.3 6 4 6.4 4 6.9C4 9.2 5.4 10.8 7.5 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M16.5 6H19.2C19.7 6 20 6.4 20 6.9C20 9.2 18.6 10.8 16.5 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M12 15V19.5M8.5 19.5H15.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'megaphone': `
    <path d="M18.5 5.2V17.8L9.5 14H5.2C4.3 14 3.5 13.2 3.5 12.3V10.7C3.5 9.8 4.3 9 5.2 9H9.5L18.5 5.2Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M7 14L8.6 19.2C8.8 19.8 9.4 20.1 10 20H11C11.5 19.9 11.8 19.4 11.6 18.9L10.2 14.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M20.8 9.5C21.5 10.5 21.5 12.5 20.8 13.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
  `,
  'coins': `
    <ellipse cx="9.8" cy="7.5" rx="5.5" ry="2.6" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.8"/>
    <path d="M4.3 7.5V15.5C4.3 16.9 6.8 18.1 9.8 18.1C12.8 18.1 15.3 16.9 15.3 15.5V7.5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.8"/>
    <path d="M4.3 11.5C4.3 12.9 6.8 14.1 9.8 14.1C12.8 14.1 15.3 12.9 15.3 11.5" stroke="currentColor" stroke-width="1.75"/>
    <circle cx="16.8" cy="14.8" r="3.6" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.8"/>
  `,
  'pie-chart': `
    <path d="M11.2 4.2C6.8 4.6 3.5 8.3 3.5 12.8C3.5 17.5 7.3 21 12 21C16.5 21 20.2 17.7 20.6 13.3H11.2V4.2Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M13.8 3.5C17.4 3.9 20.2 6.7 20.6 10.3H13.8V3.5Z" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
  `,
  'shield-user': `
    <path d="M12 3.5L19 6.5V11.8C19 16.2 15.9 19.6 12 20.8C8.1 19.6 5 16.2 5 11.8V6.5L12 3.5Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <circle cx="12" cy="10" r="2.2" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.6"/>
    <path d="M8.8 16C9.4 14.6 10.6 13.9 12 13.9C13.4 13.9 14.6 14.6 15.2 16" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
  `,
  'facebook': `
    <path d="M14.5 4.2H17V7.6H15C14.1 7.6 13.7 8.1 13.7 9V11H16.9L16.4 14.4H13.7V20.5H10.2V14.4H7.5V11H10.2V8.4C10.2 5.7 11.9 4.2 14.5 4.2Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  `,
  'youtube': `
    <rect x="2.8" y="5.5" width="18.4" height="13" rx="4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.85"/>
    <path d="M10.2 9.2L15.6 12L10.2 14.8V9.2Z" fill="currentColor"/>
  `,
  'info': `
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.85"/>
    <path d="M12 11.2V16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <circle cx="12" cy="8.2" r="1.1" fill="currentColor"/>
  `,
  'chevron-left': `
    <path d="M15 5.5L8.5 12L15 18.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'list-ol': `
    <path d="M10 6.5H20M10 12H20M10 17.5H20" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <circle cx="5.2" cy="6.5" r="1.4" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.4"/>
    <circle cx="5.2" cy="12" r="1.4" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.4"/>
    <circle cx="5.2" cy="17.5" r="1.4" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.4"/>
  `,
  'poll': `
    <rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85"/>
    <path d="M8 15.5V12M12 15.5V8.5M16 15.5V10.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  `,
  'certificate': `
    <rect x="3.5" y="4.5" width="17" height="13" rx="2.4" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85"/>
    <path d="M7.5 9.2H13.5M7.5 12.5H11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="16.2" cy="12.5" r="2.2" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.6"/>
    <path d="M15 14.5V19.8L16.2 18.8L17.4 19.8V14.5" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
  `,
  'file-pdf': `
    <path d="M6 3.5H14L18.5 8V19.2C18.5 19.9 17.9 20.5 17.2 20.5H6.8C6.1 20.5 5.5 19.9 5.5 19.2V4.5C5.5 3.9 5.7 3.5 6 3.5Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M13.8 3.5V8.2H18.5" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M8.4 15.2H15.6M9.5 11.8H14.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  `,
  'file-word': `
    <path d="M6 3.5H14L18.5 8V19.2C18.5 19.9 17.9 20.5 17.2 20.5H6.8C6.1 20.5 5.5 19.9 5.5 19.2V4.5C5.5 3.9 5.7 3.5 6 3.5Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M13.8 3.5V8.2H18.5" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M8.2 12L9.8 16.5L12 13L14.2 16.5L15.8 12" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'atom': `
    <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(45 12 12)" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.7"/>
    <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-45 12 12)" stroke="currentColor" stroke-width="1.7"/>
    <circle cx="12" cy="12" r="2" fill="currentColor"/>
  `,
  'lock': `
    <rect x="4.5" y="10.5" width="15" height="9.8" rx="2.6" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.85"/>
    <path d="M8 10.5V7.8C8 5.5 9.8 3.8 12 3.8C14.2 3.8 16 5.5 16 7.8V10.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <circle cx="12" cy="15.2" r="1.35" fill="currentColor"/>
  `,
  'eye': `
    <path d="M2.6 12C4.5 7.9 8 5.6 12 5.6C16 5.6 19.5 7.9 21.4 12C19.5 16.1 16 18.4 12 18.4C8 18.4 4.5 16.1 2.6 12Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <circle cx="12" cy="12" r="2.8" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.8"/>
  `,
  'eye-off': `
    <path d="M3.2 12C5 8.2 8.2 6 12 6C13.6 6 15.1 6.4 16.5 7.2M20.8 12C19 15.8 15.8 18 12 18C10.3 18 8.7 17.5 7.3 16.7" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M4 4L20 20" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
  `,
  'alert-circle': `
    <circle cx="12" cy="12" r="8.8" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <path d="M12 7.8V13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <circle cx="12" cy="16.2" r="1.1" fill="currentColor"/>
  `,
  'image': `
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <circle cx="8.8" cy="9.5" r="1.7" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="1.5"/>
    <path d="M4.8 17.2L9.8 12.6L13.5 16L16.2 13.4L19.5 16.8" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'special-care': `
    <path d="M12 3.4L19.2 6.4V11.6C19.2 16.2 16 19.8 12 21C8 19.8 4.8 16.2 4.8 11.6V6.4L12 3.4Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
    <path d="M12 15.6C12 15.6 8.2 13.1 8.2 10.5C8.2 9.2 9.2 8.2 10.4 8.2C11.1 8.2 11.7 8.6 12 9.2C12.3 8.6 12.9 8.2 13.6 8.2C14.8 8.2 15.8 9.2 15.8 10.5C15.8 13.1 12 15.6 12 15.6Z" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/>
  `,
  'clubs-hub': `
    <path d="M5 4V20.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M5 5.2H17.8L15.4 9.5L17.8 13.8H5V5.2Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
  `,
  'first-aid': `
    <rect x="3.5" y="7" width="17" height="13" rx="2.6" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>
    <path d="M9 7V5.4C9 4.5 9.7 3.8 10.6 3.8H13.4C14.3 3.8 15 4.5 15 5.4V7" stroke="currentColor" stroke-width="1.8"/>
    <path d="M12 10.4V16.6M8.9 13.5H15.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  `,
  'scout': `
    <circle cx="12" cy="12" r="8.6" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85"/>
    <path d="M15.4 8.6L13.4 13.4L8.6 15.4L10.6 10.6L15.4 8.6Z" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  `,
  'sports': `
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85"/>
    <path d="M12 8.2L15.2 10.5L14 14.3H10L8.8 10.5L12 8.2Z" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
  `,
  'swimming': `
    <path d="M3.5 15.2C5.2 13.8 6.8 13.8 8.5 15.2C10.2 16.6 11.8 16.6 13.5 15.2C15.2 13.8 16.8 13.8 18.5 15.2L20.5 16.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M3.5 18.8C5.2 17.4 6.8 17.4 8.5 18.8C10.2 20.2 11.8 20.2 13.5 18.8C15.2 17.4 16.8 17.4 18.5 18.8L20.5 20" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    <circle cx="15.5" cy="7.5" r="2.3" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.75"/>
    <path d="M6.5 12.2L11.5 9.2L15 12.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'debate': `
    <path d="M4.5 6.5H14.5C15.6 6.5 16.5 7.4 16.5 8.5V14C16.5 15.1 15.6 16 14.5 16H9.2L5.5 19V16H4.5C3.4 16 2.5 15.1 2.5 14V8.5C2.5 7.4 3.4 6.5 4.5 6.5Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M16.5 10.5H19.5C20.6 10.5 21.5 11.4 21.5 12.5V16.8C21.5 17.9 20.6 18.8 19.5 18.8H18.5V21L15.6 18.8H12.5" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
  `,
  'quran-culture': `
    <path d="M12 6.4C9.8 5 6.8 4.6 4 5.3V18.3C6.8 17.6 9.8 18 12 19.4C14.2 18 17.2 17.6 20 18.3V5.3C17.2 4.6 14.2 5 12 6.4Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M12 6.4V19.4" stroke="currentColor" stroke-width="1.8"/>
    <path d="M15.8 9.2C14.8 9.4 14.1 10.3 14.1 11.4C14.1 12.5 14.8 13.4 15.8 13.6C15.1 13.8 14.2 13.5 13.7 12.8C13.1 12 13.1 10.8 13.7 10C14.2 9.3 15.1 9 15.8 9.2Z" fill="currentColor"/>
  `
};

export function iconSvg(name, className = 'app-svg-icon', size = 22) {
  const inner = ICONS[name] || ICONS['grid-menu'];
  return `<svg class="${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${inner}</svg>`;
}

let _3dIconSeq = 0;

function common3dDefs(p) {
  return `
    <defs>
      <linearGradient id="${p}_ivory" x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="58%" stop-color="#eef4f1"/>
        <stop offset="100%" stop-color="#cbd5e1"/>
      </linearGradient>
      <linearGradient id="${p}_silver" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#f8fafc"/>
        <stop offset="55%" stop-color="#cbd5e1"/>
        <stop offset="100%" stop-color="#94a3b8"/>
      </linearGradient>
      <linearGradient id="${p}_gold" x1="10" y1="6" x2="38" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef08a"/>
        <stop offset="48%" stop-color="#f59e0b"/>
        <stop offset="100%" stop-color="#b45309"/>
      </linearGradient>
      <linearGradient id="${p}_mint" x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#86efac"/>
        <stop offset="55%" stop-color="#22c55e"/>
        <stop offset="100%" stop-color="#15803d"/>
      </linearGradient>
      <linearGradient id="${p}_sky" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#bae6fd"/>
        <stop offset="52%" stop-color="#38bdf8"/>
        <stop offset="100%" stop-color="#0284c7"/>
      </linearGradient>
      <linearGradient id="${p}_coral" x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fda4af"/>
        <stop offset="50%" stop-color="#f43f5e"/>
        <stop offset="100%" stop-color="#be123c"/>
      </linearGradient>
      <linearGradient id="${p}_dark" x1="10" y1="8" x2="38" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#475569"/>
        <stop offset="100%" stop-color="#0f172a"/>
      </linearGradient>
      <filter id="${p}_sh" x="-15%" y="-15%" width="135%" height="140%">
        <feDropShadow dx="0" dy="2.2" stdDeviation="1.6" flood-color="#0f172a" flood-opacity="0.28"/>
      </filter>
    </defs>
  `;
}

export const ICONS_3D = {
  'grid-menu': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="8" y="9" width="13" height="13" rx="3.5" fill="url(#${p}_ivory)"/>
      <rect x="27" y="9" width="13" height="13" rx="3.5" fill="url(#${p}_gold)"/>
      <rect x="8" y="28" width="13" height="13" rx="3.5" fill="url(#${p}_sky)"/>
      <rect x="27" y="28" width="13" height="13" rx="3.5" fill="url(#${p}_ivory)"/>
      <path d="M10 11.5H19" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>
      <path d="M29 11.5H38" stroke="#fef9c3" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>
    </g>
  `,
  'grad-cap': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M12 22V32C12 35.8 17.4 38.5 24 38.5C30.6 38.5 36 35.8 36 32V22H12Z" fill="url(#${p}_dark)"/>
      <path d="M12 31C12 34.4 17.4 36.8 24 36.8C30.6 36.8 36 34.4 36 31V28.5C36 31.8 30.6 34.2 24 34.2C17.4 34.2 12 31.8 12 28.5V31Z" fill="url(#${p}_gold)" opacity="0.9"/>
      <path d="M5 19.5L24 10.5L43 19.5L24 28.5L5 19.5Z" fill="url(#${p}_ivory)"/>
      <path d="M5 19.5L24 28.5V30.6L5 21.4V19.5Z" fill="url(#${p}_silver)"/>
      <path d="M43 19.5L24 28.5V30.6L43 21.4V19.5Z" fill="#94a3b8"/>
      <circle cx="24" cy="19.2" r="2.2" fill="url(#${p}_gold)"/>
      <path d="M24 19.2L37.5 22.8V32.5" stroke="url(#${p}_gold)" stroke-width="2.1" stroke-linecap="round"/>
      <circle cx="37.5" cy="34" r="2.5" fill="url(#${p}_gold)"/>
    </g>
  `,
  'user-plus': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M7.5 38.5C7.5 31.8 12.8 27.5 19.5 27.5C26.2 27.5 31.5 31.8 31.5 38.5C31.5 39.6 30.6 40.5 29.5 40.5H9.5C8.4 40.5 7.5 39.6 7.5 38.5Z" fill="url(#${p}_ivory)"/>
      <circle cx="19.5" cy="17.5" r="7" fill="url(#${p}_ivory)"/>
      <ellipse cx="17.2" cy="14.5" rx="2.2" ry="1.2" fill="#ffffff" opacity="0.8"/>
      <circle cx="34.5" cy="24.5" r="8" fill="url(#${p}_mint)"/>
      <path d="M34.5 20.5V28.5M30.5 24.5H38.5" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
    </g>
  `,
  'id-card-search': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="6.5" y="10.5" width="29" height="23" rx="4.5" fill="url(#${p}_ivory)"/>
      <rect x="6.5" y="10.5" width="29" height="6" rx="3" fill="url(#${p}_sky)" opacity="0.85"/>
      <circle cx="14.5" cy="23.5" r="3.4" fill="url(#${p}_silver)"/>
      <path d="M10.2 30.2C11 27.9 12.6 27 14.5 27C16.4 27 18 27.9 18.8 30.2" stroke="#64748b" stroke-width="2" stroke-linecap="round"/>
      <circle cx="31.5" cy="27.5" r="7.5" fill="url(#${p}_gold)"/>
      <circle cx="31.5" cy="27.5" r="4.6" fill="url(#${p}_sky)" opacity="0.88"/>
      <path d="M29.4 25.4L31.4 24.4" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M36.8 32.8L41.5 37.5" stroke="url(#${p}_gold)" stroke-width="3.6" stroke-linecap="round"/>
    </g>
  `,
  'id-badge': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="19" y="5" width="10" height="7" rx="2.5" fill="url(#${p}_gold)"/>
      <rect x="11" y="10" width="26" height="32" rx="5" fill="url(#${p}_ivory)"/>
      <rect x="19.5" y="12.5" width="9" height="2.4" rx="1.2" fill="#94a3b8"/>
      <rect x="15" y="17.5" width="18" height="12.5" rx="3" fill="url(#${p}_sky)" opacity="0.28"/>
      <circle cx="24" cy="22.4" r="3.4" fill="url(#${p}_mint)"/>
      <path d="M18.2 29.4C19.2 26.8 21.4 25.8 24 25.8C26.6 25.8 28.8 26.8 29.8 29.4" fill="url(#${p}_mint)"/>
      <path d="M16 34.2H32M18 37.6H30" stroke="#64748b" stroke-width="2.1" stroke-linecap="round"/>
    </g>
  `,
  'special-care': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M24 6.5L39.5 12.2V23.2C39.5 32.8 32.8 39.8 24 42.6C15.2 39.8 8.5 32.8 8.5 23.2V12.2L24 6.5Z" fill="url(#${p}_ivory)"/>
      <path d="M24 9.5L36.5 14.2V23C36.5 30.8 31 36.8 24 39.4V9.5Z" fill="url(#${p}_silver)" opacity="0.45"/>
      <path d="M24 33.4C24 33.4 14.8 27.6 14.8 21.2C14.8 18 17.3 15.6 20.3 15.6C22 15.6 23.3 16.5 24 17.8C24.7 16.5 26 15.6 27.7 15.6C30.7 15.6 33.2 18 33.2 21.2C33.2 27.6 24 33.4 24 33.4Z" fill="url(#${p}_coral)"/>
      <path d="M18.2 19.5C18.6 18.2 19.8 17.6 21 17.9" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>
      <circle cx="34.5" cy="13.5" r="4.2" fill="url(#${p}_gold)"/>
      <path d="M34.5 11.4V15.6M32.4 13.5H36.6" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round"/>
    </g>
  `,
  'heart-hand': (p) => ICONS_3D['special-care'](p),
  'bar-chart': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="8.5" y="25" width="7.5" height="15" rx="2.5" fill="url(#${p}_sky)"/>
      <rect x="20.2" y="10" width="7.5" height="30" rx="2.5" fill="url(#${p}_gold)"/>
      <rect x="32" y="17.5" width="7.5" height="22.5" rx="2.5" fill="url(#${p}_ivory)"/>
      <rect x="6.5" y="38.5" width="35" height="3.2" rx="1.6" fill="url(#${p}_silver)"/>
      <path d="M10.5 27.2H14M22.2 12.4H25.7M34 19.8H37.5" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.8"/>
    </g>
  `,
  'calculator': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="10" y="6.5" width="28" height="35" rx="5.5" fill="url(#${p}_ivory)"/>
      <rect x="10" y="36" width="28" height="5.5" rx="3" fill="#94a3b8" opacity="0.35"/>
      <rect x="14" y="11" width="20" height="8" rx="2.5" fill="url(#${p}_dark)"/>
      <path d="M26 15H31.5" stroke="#4ade80" stroke-width="2" stroke-linecap="round"/>
      <rect x="14" y="22.5" width="5.2" height="4.8" rx="1.4" fill="url(#${p}_silver)"/>
      <rect x="21.4" y="22.5" width="5.2" height="4.8" rx="1.4" fill="url(#${p}_silver)"/>
      <rect x="28.8" y="22.5" width="5.2" height="4.8" rx="1.4" fill="url(#${p}_gold)"/>
      <rect x="14" y="29.5" width="5.2" height="4.8" rx="1.4" fill="url(#${p}_silver)"/>
      <rect x="21.4" y="29.5" width="5.2" height="4.8" rx="1.4" fill="url(#${p}_silver)"/>
      <rect x="28.8" y="29.5" width="5.2" height="7.8" rx="1.5" fill="url(#${p}_mint)"/>
    </g>
  `,
  'award': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M17.5 25L13.5 41.5L21 37.5L24 41.5V25H17.5Z" fill="url(#${p}_coral)"/>
      <path d="M30.5 25L34.5 41.5L27 37.5L24 41.5V25H30.5Z" fill="url(#${p}_sky)"/>
      <circle cx="24" cy="18.5" r="11.5" fill="url(#${p}_gold)"/>
      <circle cx="24" cy="18.5" r="8.2" fill="url(#${p}_ivory)"/>
      <path d="M24 13L25.7 16.5L29.5 17L26.7 19.7L27.4 23.5L24 21.7L20.6 23.5L21.3 19.7L18.5 17L22.3 16.5L24 13Z" fill="url(#${p}_gold)"/>
    </g>
  `,
  'trophy': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M14.5 12H9.5C8 12 7 13.1 7 14.5C7 19.5 10.2 22.8 14.8 23.2" stroke="url(#${p}_ivory)" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M33.5 12H38.5C40 12 41 13.1 41 14.5C41 19.5 37.8 22.8 33.2 23.2" stroke="url(#${p}_ivory)" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M13.5 9H34.5V20.5C34.5 26.5 29.8 30.8 24 30.8C18.2 30.8 13.5 26.5 13.5 20.5V9Z" fill="url(#${p}_gold)"/>
      <path d="M16.8 12.2V19.8C16.8 22.8 18.2 25 20.2 26.5" stroke="#fef9c3" stroke-width="2" stroke-linecap="round" opacity="0.85"/>
      <rect x="21.5" y="30" width="5" height="7" fill="url(#${p}_ivory)"/>
      <rect x="15" y="36.5" width="18" height="4.8" rx="2" fill="url(#${p}_ivory)"/>
    </g>
  `,
  'id-card': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="6.5" y="10.5" width="35" height="27" rx="4.5" fill="url(#${p}_ivory)"/>
      <rect x="6.5" y="10.5" width="35" height="6.8" rx="3.2" fill="url(#${p}_gold)"/>
      <rect x="10.5" y="20.5" width="10.5" height="12.5" rx="2.5" fill="url(#${p}_sky)" opacity="0.35"/>
      <circle cx="15.8" cy="24.5" r="2.6" fill="url(#${p}_dark)"/>
      <path d="M11.8 31.2C12.5 28.9 14 28 15.8 28C17.6 28 19.1 28.9 19.8 31.2" fill="url(#${p}_dark)"/>
      <path d="M24.5 22.5H37M24.5 26.8H35M24.5 31.2H32.5" stroke="#475569" stroke-width="2.2" stroke-linecap="round"/>
    </g>
  `,
  'printer': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="14" y="7" width="20" height="12" rx="2.5" fill="url(#${p}_ivory)"/>
      <rect x="7" y="16" width="34" height="17" rx="4.5" fill="url(#${p}_silver)"/>
      <rect x="7" y="16" width="34" height="6" rx="3.5" fill="url(#${p}_ivory)"/>
      <circle cx="34.5" cy="21" r="1.8" fill="url(#${p}_mint)"/>
      <rect x="13" y="27" width="22" height="14" rx="2.2" fill="url(#${p}_ivory)"/>
      <path d="M17 31.5H31M17 35.5H27" stroke="#64748b" stroke-width="2" stroke-linecap="round"/>
    </g>
  `,
  'book-open': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M6 12.5C12 10.5 19.5 11.2 24 14.5C28.5 11.2 36 10.5 42 12.5V36.5C36 34.5 28.5 35.2 24 38.5C19.5 35.2 12 34.5 6 36.5V12.5Z" fill="url(#${p}_gold)"/>
      <path d="M8.5 11.5C14 9.8 20 10.6 24 14V35.2C20 32.4 14 31.8 8.5 33.4V11.5Z" fill="url(#${p}_ivory)"/>
      <path d="M39.5 11.5C34 9.8 28 10.6 24 14V35.2C28 32.4 34 31.8 39.5 33.4V11.5Z" fill="url(#${p}_silver)"/>
      <path d="M12.5 17.5H20M12.5 22H19.5M28 17.5H35.5M28 22H35" stroke="#64748b" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M29.5 12V24.5L32 22.6L34.5 24.5V11.5" fill="url(#${p}_coral)"/>
    </g>
  `,
  'clock': (p) => `
    <g filter="url(#${p}_sh)">
      <circle cx="24" cy="24" r="16.5" fill="url(#${p}_silver)"/>
      <circle cx="24" cy="24" r="13.2" fill="url(#${p}_ivory)"/>
      <path d="M24 15V24L30.5 28" stroke="url(#${p}_dark)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="24" cy="24" r="2.3" fill="url(#${p}_coral)"/>
      <path d="M15.5 14.5C18 12.5 21 11.8 24 11.8" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>
    </g>
  `,
  'clipboard-check': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="10" y="9" width="28" height="33" rx="4.5" fill="url(#${p}_ivory)"/>
      <rect x="17" y="5.5" width="14" height="6.5" rx="2.8" fill="url(#${p}_gold)"/>
      <rect x="14" y="15" width="20" height="23" rx="2.5" fill="#f8fafc"/>
      <circle cx="24" cy="26" r="7.2" fill="url(#${p}_mint)"/>
      <path d="M20.4 26L22.9 28.6L28 23.2" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  `,
  'wallet': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M11 13L31 7.5C32.8 7 34.5 8.2 34.5 10V13.5H11V13Z" fill="url(#${p}_mint)"/>
      <rect x="7" y="13" width="33" height="25" rx="5" fill="url(#${p}_ivory)"/>
      <rect x="27" y="21" width="14.5" height="9.5" rx="3" fill="url(#${p}_gold)"/>
      <circle cx="32.2" cy="25.8" r="2" fill="#ffffff"/>
    </g>
  `,
  'megaphone': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M14.5 28L17.8 38.2C18.2 39.4 19.4 40 20.6 39.7H22.2C23.2 39.4 23.7 38.4 23.4 37.5L20.5 28.2" fill="url(#${p}_silver)"/>
      <path d="M35.5 9.5V34.5L18.5 27.5H10.5C8.5 27.5 7 26 7 24V20C7 18 8.5 16.5 10.5 16.5H18.5L35.5 9.5Z" fill="url(#${p}_ivory)"/>
      <path d="M35.5 9.5V34.5L29 31.8V12.2L35.5 9.5Z" fill="url(#${p}_gold)"/>
      <path d="M39.5 17.5C41.2 19.8 41.2 24.2 39.5 26.5" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
    </g>
  `,
  'chalkboard': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M16 33L12.5 41.5M32 33L35.5 41.5M24 33V41.5" stroke="url(#${p}_gold)" stroke-width="3" stroke-linecap="round"/>
      <rect x="6.5" y="8.5" width="35" height="25" rx="4" fill="url(#${p}_ivory)"/>
      <rect x="9.5" y="11.5" width="29" height="19" rx="2.2" fill="url(#${p}_dark)"/>
      <path d="M13.5 17.5H27.5M13.5 22.8H22.5" stroke="#86efac" stroke-width="2.3" stroke-linecap="round"/>
      <rect x="27.5" y="27.5" width="7" height="2.4" rx="1" fill="url(#${p}_gold)"/>
    </g>
  `,
  'users': (p) => `
    <g filter="url(#${p}_sh)">
      <circle cx="31.5" cy="17" r="5" fill="url(#${p}_silver)"/>
      <path d="M24 35.5C24.5 29.8 27.8 27 32 27C36.8 27 40 30.2 40.5 35.5C40.6 36.4 39.9 37.2 39 37.2H24.5" fill="url(#${p}_silver)"/>
      <circle cx="18.5" cy="16" r="6.5" fill="url(#${p}_ivory)"/>
      <path d="M7.5 37.5C7.5 30.8 12.2 26.8 18.5 26.8C24.8 26.8 29.5 30.8 29.5 37.5C29.5 38.6 28.6 39.5 27.5 39.5H9.5C8.4 39.5 7.5 38.6 7.5 37.5Z" fill="url(#${p}_ivory)"/>
      <ellipse cx="16.5" cy="13.2" rx="2" ry="1.1" fill="#ffffff" opacity="0.8"/>
    </g>
  `,
  'image': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="7" y="9" width="34" height="30" rx="5" fill="url(#${p}_ivory)"/>
      <rect x="10.5" y="12.5" width="27" height="23" rx="2.8" fill="url(#${p}_sky)"/>
      <circle cx="17.5" cy="19" r="3.4" fill="url(#${p}_gold)"/>
      <path d="M10.5 33.5L19.5 24.5L26 30.5L31.5 25L37.5 31.8V35.5H10.5V33.5Z" fill="url(#${p}_mint)"/>
    </g>
  `,
  'coins': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M9 21V34.5C9 37.5 14 39.8 20.5 39.8C27 39.8 32 37.5 32 34.5V21H9Z" fill="url(#${p}_gold)"/>
      <ellipse cx="20.5" cy="21" rx="11.5" ry="5" fill="#fef08a"/>
      <path d="M9 27.5C9 30.5 14 32.8 20.5 32.8C27 32.8 32 30.5 32 27.5" stroke="#b45309" stroke-width="1.8" opacity="0.6"/>
      <circle cx="32.5" cy="31.5" r="8.5" fill="url(#${p}_ivory)"/>
      <circle cx="32.5" cy="31.5" r="6" fill="url(#${p}_gold)"/>
    </g>
  `,
  'pie-chart': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M22.5 10.5C13.6 11.3 7 18.8 7 27.8C7 37.2 14.6 41.5 23.8 41.5C32.4 41.5 39.6 35.2 40.4 26.8H22.5V10.5Z" fill="url(#${p}_ivory)"/>
      <path d="M26.5 7.5C34.2 8.2 40.2 14.2 41 21.8H26.5V7.5Z" fill="url(#${p}_gold)"/>
    </g>
  `,
  'tie-user': (p) => `
    <g filter="url(#${p}_sh)">
      <circle cx="24" cy="15.5" r="7.2" fill="url(#${p}_ivory)"/>
      <path d="M10 38.5C10 31.2 16 26.8 24 26.8C32 26.8 38 31.2 38 38.5C38 39.6 37.1 40.5 36 40.5H12C10.9 40.5 10 39.6 10 38.5Z" fill="url(#${p}_ivory)"/>
      <path d="M24 26.8L21.2 34L24 38.5L26.8 34L24 26.8Z" fill="url(#${p}_coral)"/>
      <ellipse cx="21.5" cy="12.5" rx="2.2" ry="1.1" fill="#ffffff" opacity="0.8"/>
    </g>
  `,
  'calendar': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="8" y="10" width="32" height="30" rx="5" fill="url(#${p}_ivory)"/>
      <rect x="8" y="10" width="32" height="9.5" rx="4.5" fill="url(#${p}_coral)"/>
      <rect x="15" y="6.5" width="3.5" height="6.5" rx="1.7" fill="url(#${p}_silver)"/>
      <rect x="29.5" y="6.5" width="3.5" height="6.5" rx="1.7" fill="url(#${p}_silver)"/>
      <rect x="14" y="24" width="5" height="4.5" rx="1.2" fill="url(#${p}_sky)"/>
      <rect x="21.5" y="24" width="5" height="4.5" rx="1.2" fill="url(#${p}_mint)"/>
      <rect x="29" y="24" width="5" height="4.5" rx="1.2" fill="url(#${p}_gold)"/>
      <rect x="14" y="31" width="5" height="4.5" rx="1.2" fill="#cbd5e1"/>
      <rect x="21.5" y="31" width="5" height="4.5" rx="1.2" fill="#cbd5e1"/>
    </g>
  `,
  'file-text': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M12 7.5H28.5L36.5 15.5V38C36.5 39.7 35.1 41 33.5 41H14.5C12.9 41 11.5 39.7 11.5 38V10.5C11.5 8.8 11.8 7.5 12 7.5Z" fill="url(#${p}_ivory)"/>
      <path d="M28.5 7.5V15.5H36.5L28.5 7.5Z" fill="url(#${p}_silver)"/>
      <path d="M17 22H31M17 27.5H31M17 33H25.5" stroke="url(#${p}_sky)" stroke-width="2.5" stroke-linecap="round"/>
    </g>
  `,
  'calendar-off': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="8" y="10" width="32" height="30" rx="5" fill="url(#${p}_ivory)"/>
      <rect x="8" y="10" width="32" height="9.5" rx="4.5" fill="url(#${p}_gold)"/>
      <rect x="15" y="6.5" width="3.5" height="6.5" rx="1.7" fill="url(#${p}_silver)"/>
      <rect x="29.5" y="6.5" width="3.5" height="6.5" rx="1.7" fill="url(#${p}_silver)"/>
      <path d="M24 23.2L25.6 26.5L29.2 27L26.6 29.5L27.2 33.1L24 31.4L20.8 33.1L21.4 29.5L18.8 27L22.4 26.5L24 23.2Z" fill="url(#${p}_coral)"/>
    </g>
  `,
  'bell': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M24 6.5V9.5" stroke="url(#${p}_ivory)" stroke-width="3" stroke-linecap="round"/>
      <path d="M35.5 30.5V21C35.5 14.6 30.4 9.5 24 9.5C17.6 9.5 12.5 14.6 12.5 21V30.5L9 34.5H39L35.5 30.5Z" fill="url(#${p}_gold)"/>
      <path d="M16 19.5C16.8 15.6 19.6 13.2 22.8 12.6" stroke="#fef9c3" stroke-width="2" stroke-linecap="round" opacity="0.85"/>
      <path d="M19.5 34.5C20.1 37.3 21.9 39.2 24 39.2C26.1 39.2 27.9 37.3 28.5 34.5" fill="url(#${p}_ivory)"/>
    </g>
  `,
  'books': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="8.5" y="9" width="8.5" height="30" rx="2.4" fill="url(#${p}_mint)"/>
      <rect x="18.5" y="9" width="8.5" height="30" rx="2.4" fill="url(#${p}_ivory)"/>
      <path d="M28.5 10.5L36.8 8.8L40 37.5L31.7 39.2L28.5 10.5Z" fill="url(#${p}_gold)"/>
      <path d="M10.5 15H15M20.5 15H25" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.7"/>
    </g>
  `,
  'clubs-hub': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="9.5" y="8" width="3.8" height="32.5" rx="1.9" fill="url(#${p}_ivory)"/>
      <circle cx="11.4" cy="8" r="3" fill="url(#${p}_gold)"/>
      <path d="M13.3 10.5H38.5L33.2 18.2L38.5 26H13.3V10.5Z" fill="url(#${p}_mint)"/>
      <path d="M13.3 10.5H38.5L35.2 15.2H13.3V10.5Z" fill="#ffffff" opacity="0.22"/>
      <path d="M24 14.3L25 16.5L27.4 16.8L25.6 18.5L26.1 20.8L24 19.6L21.9 20.8L22.4 18.5L20.6 16.8L23 16.5L24 14.3Z" fill="url(#${p}_gold)"/>
      <circle cx="34.5" cy="34.5" r="7.5" fill="url(#${p}_ivory)"/>
      <path d="M31.4 34.5L33.6 36.8L38 32" stroke="url(#${p}_mint)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  `,
  'first-aid': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M17.5 13V10.5C17.5 8.8 18.8 7.5 20.5 7.5H27.5C29.2 7.5 30.5 8.8 30.5 10.5V13" stroke="url(#${p}_silver)" stroke-width="3.2" stroke-linecap="round"/>
      <rect x="7" y="13" width="34" height="26.5" rx="6" fill="url(#${p}_ivory)"/>
      <rect x="7" y="13" width="34" height="7" rx="4" fill="url(#${p}_silver)" opacity="0.45"/>
      <circle cx="24" cy="27.2" r="9.2" fill="url(#${p}_coral)"/>
      <path d="M24 22.2V32.2M19 27.2H29" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>
    </g>
  `,
  'scout': (p) => `
    <g filter="url(#${p}_sh)">
      <circle cx="24" cy="24" r="16.5" fill="url(#${p}_ivory)"/>
      <circle cx="24" cy="24" r="12.8" fill="url(#${p}_dark)"/>
      <path d="M31.5 16.5L26.8 26.8L16.5 31.5L21.2 21.2L31.5 16.5Z" fill="url(#${p}_gold)"/>
      <path d="M31.5 16.5L26.8 26.8L21.2 21.2L31.5 16.5Z" fill="url(#${p}_coral)"/>
      <circle cx="24" cy="24" r="2.4" fill="url(#${p}_ivory)"/>
    </g>
  `,
  'sports': (p) => `
    <g filter="url(#${p}_sh)">
      <circle cx="22" cy="23.5" r="14.5" fill="url(#${p}_ivory)"/>
      <path d="M22 15.5L28 19.8L25.8 27H18.2L16 19.8L22 15.5Z" fill="url(#${p}_dark)"/>
      <path d="M22 9V15.5M28 19.8L35.5 17.5M25.8 27L30.5 34.5M18.2 27L13.5 34.5M16 19.8L8.5 17.5" stroke="#64748b" stroke-width="2" stroke-linecap="round"/>
      <circle cx="35.5" cy="33.5" r="7.5" fill="url(#${p}_gold)"/>
      <path d="M35.5 28.8L36.8 31.5L39.8 31.9L37.6 34L38.1 37L35.5 35.6L32.9 37L33.4 34L31.2 31.9L34.2 31.5L35.5 28.8Z" fill="#ffffff"/>
    </g>
  `,
  'swimming': (p) => `
    <g filter="url(#${p}_sh)">
      <circle cx="31" cy="14.5" r="4.5" fill="url(#${p}_gold)"/>
      <path d="M12.5 24.5L22 18.5L29 24.5" stroke="url(#${p}_ivory)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M6.5 30.2C10.2 27.2 13.8 27.2 17.5 30.2C21.2 33.2 24.8 33.2 28.5 30.2C32.2 27.2 35.8 27.2 39.5 30.2L42 31.8" stroke="url(#${p}_sky)" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M6.5 37C10.2 34 13.8 34 17.5 37C21.2 40 24.8 40 28.5 37C32.2 34 35.8 34 39.5 37L42 38.5" stroke="url(#${p}_ivory)" stroke-width="3.2" stroke-linecap="round"/>
    </g>
  `,
  'debate': (p) => `
    <g filter="url(#${p}_sh)">
      <rect x="17" y="8" width="14" height="20" rx="7" fill="url(#${p}_ivory)"/>
      <path d="M19.5 14H28.5M19.5 18.5H28.5" stroke="url(#${p}_silver)" stroke-width="2" stroke-linecap="round"/>
      <path d="M12 22.5C12 29.1 17.4 34.2 24 34.2C30.6 34.2 36 29.1 36 22.5" stroke="url(#${p}_gold)" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M24 34.2V40.5M17.5 40.5H30.5" stroke="url(#${p}_ivory)" stroke-width="3.2" stroke-linecap="round"/>
    </g>
  `,
  'quran-culture': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M6.5 14.5C12.5 12.2 19.5 13 24 16.2C28.5 13 35.5 12.2 41.5 14.5V37.5C35.5 35.2 28.5 36 24 39.2C19.5 36 12.5 35.2 6.5 37.5V14.5Z" fill="url(#${p}_gold)"/>
      <path d="M9 13.5C14.2 11.8 20 12.6 24 15.8V36C20 33.2 14.2 32.6 9 34.2V13.5Z" fill="url(#${p}_ivory)"/>
      <path d="M39 13.5C33.8 11.8 28 12.6 24 15.8V36C28 33.2 33.8 32.6 39 34.2V13.5Z" fill="url(#${p}_silver)"/>
      <path d="M26 7.8C23.8 8.2 22.2 10.1 22.2 12.3C22.2 14.5 23.8 16.4 26 16.8C24.4 17.2 22.5 16.6 21.3 15.2C19.9 13.5 19.9 11.1 21.3 9.4C22.5 8 24.4 7.4 26 7.8Z" fill="url(#${p}_mint)"/>
    </g>
  `,
  'atom': (p) => `
    <g filter="url(#${p}_sh)">
      <ellipse cx="24" cy="24" rx="16" ry="6.8" transform="rotate(42 24 24)" stroke="url(#${p}_ivory)" stroke-width="2.6"/>
      <ellipse cx="24" cy="24" rx="16" ry="6.8" transform="rotate(-42 24 24)" stroke="url(#${p}_sky)" stroke-width="2.6"/>
      <circle cx="24" cy="24" r="5" fill="url(#${p}_gold)"/>
      <circle cx="35.5" cy="14" r="2.6" fill="url(#${p}_mint)"/>
    </g>
  `,
  'mosque': (p) => `
    <g filter="url(#${p}_sh)">
      <path d="M24 6.5V10.5" stroke="url(#${p}_gold)" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M13.5 23C13.5 16.2 18.8 12 24 9.5C29.2 12 34.5 16.2 34.5 23H13.5Z" fill="url(#${p}_gold)"/>
      <rect x="8.5" y="23" width="31" height="16.5" rx="3.2" fill="url(#${p}_ivory)"/>
      <path d="M20 39.5V31.5C20 29.3 21.8 27.5 24 27.5C26.2 27.5 28 29.3 28 31.5V39.5" fill="url(#${p}_mint)"/>
      <rect x="10.5" y="17.5" width="3.2" height="7" rx="1.5" fill="url(#${p}_ivory)"/>
      <rect x="34.3" y="17.5" width="3.2" height="7" rx="1.5" fill="url(#${p}_ivory)"/>
    </g>
  `,
  'mic': (p) => ICONS_3D['debate'](p),
  'heart-pulse': (p) => ICONS_3D['first-aid'](p),
  'grad-cap-alt': (p) => ICONS_3D['grad-cap'](p),
};

export function icon3dSvg(name, className = 'app-3d-icon', size = 28) {
  const seq = ++_3dIconSeq;
  const p = `i3d_${seq}`;
  const builder = ICONS_3D[name] || ICONS_3D['grid-menu'];
  return `<svg class="${className}" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true">${common3dDefs(p)}${builder(p)}</svg>`;
}
