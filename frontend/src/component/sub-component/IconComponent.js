// icon shapes drawn on a 24x24 grid
const ICONS = {
    'alert': <><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></>,
    'check': <path d="M20 6L9 17l-5-5"/>,
    'check-circle': <><circle cx="12" cy="12" r="10"/><path d="M16.5 9L10.5 15l-3-3"/></>,
    'chevron-left': <path d="M15 18l-6-6 6-6"/>,
    'chevron-right': <path d="M9 18l6-6-6-6"/>,
    'close': <path d="M18 6L6 18M6 6l12 12"/>,
    'download': <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>,
    'edit': <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>,
    'folder': <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2.5 3h8A1.5 1.5 0 0 1 21 9.500v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.500z"/>,
    'grid': <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    'images': <><rect x="7" y="7" width="14" height="14" rx="2"/><path d="M3 17V5a2 2 0 0 1 2-2h12"/><circle cx="12" cy="12" r="1.5"/><path d="M21 17l-3.5-3.5L11 20"/></>,
    'list': <><path d="M9 6h12M9 12h12M9 18h12"/><rect x="3" y="4.5" width="3" height="3" rx=".5"/><rect x="3" y="10.5" width="3" height="3" rx=".5"/><rect x="3" y="16.5" width="3" height="3" rx=".5"/></>,
    'logout': <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>,
    'maximize': <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>,
    'menu': <path d="M3 6h18M3 12h18M3 18h18"/>,
    'minimize': <path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/>,
    'moon': <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>,
    'pause': <path d="M8 5v14M16 5v14"/>,
    'play': <path d="M7 4l13 8-13 8z"/>,
    'presentation': <><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4M10 7.5v5l4-2.5z"/></>,
    'search': <><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/></>,
    'sort': <path d="M3 6h13M3 12h9M3 18h5M17 10v10M14 17l3 3 3-3"/>,
    'sun': <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,
    'trash': <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6M10 11v6M14 11v6"/>,
    'upload': <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>,
    'user': <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    'volume': <path d="M11 5 6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/>,
    'volume-x': <path d="M11 5 6 9H2v6h4l5 4V5zM22 9l-6 6M16 9l6 6"/>
}

/**
 * Component line icon
 */
export default function IconComponent({ name, size = 20 }) {
    return (
        <svg
            className="icon"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {ICONS[name]}
        </svg>
    )
}
