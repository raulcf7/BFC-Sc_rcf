/**
 * Utility to get local asset paths for football entities.
 */

export const getLeagueLogo = (leagueId: string) => {
    return `/assets/images/leagues/${leagueId}.png`;
};

export const getRemoteLeagueLogo = (leagueId: number | string) => {
    return `https://images.fotmob.com/image_resources/logo/leaguelogo/${leagueId}.png`;
};

export const getCountryFlag = (countryCode: string) => {
    return `/assets/images/countries/${countryCode.toLowerCase()}.png`;
};

export const getTeamCrest = (leagueId: string, teamName: string, teamId: number | string) => {
    const sanitizedName = sanitizeName(teamName);
    return `/assets/images/teams/${leagueId}/${sanitizedName}_${teamId}.png`;
};

export const getRemoteTeamCrest = (teamId: number | string) => {
    return `https://images.fotmob.com/image_resources/logo/teamlogo/${teamId}.png`;
};

export const PLAYER_PLACEHOLDER = '/assets/images/players/placeholder.png';

export const getPlayerPhoto = (leagueId: string, teamName: string, teamId: number | string, playerName: string, playerId: number | string) => {
    const sanitizedTeam = sanitizeName(teamName);
    const sanitizedPlayer = sanitizeName(playerName);
    return `/assets/images/players/${leagueId}/${sanitizedTeam}_${teamId}/${sanitizedPlayer}_${playerId}.png`;
};

export const getRemotePlayerPhoto = (playerId: number | string) => {
    return `https://images.fotmob.com/image_resources/playerimages/${playerId}.png`;
};

// Basic mapping from FIFA/ISO-3 code to ISO-2 code for flagcdn
const countryCodeMap: Record<string, string> = {
    'AFG': 'af', 'ALB': 'al', 'ALG': 'dz', 'AND': 'ad', 'ANG': 'ao', 'ARG': 'ar', 'ARM': 'am', 'ARU': 'aw', 'AUS': 'au', 'AUT': 'at',
    'AZE': 'az', 'BAH': 'bs', 'BAN': 'bd', 'BAR': 'bb', 'BDI': 'bi', 'BEL': 'be', 'BEN': 'bj', 'BER': 'bm', 'BHU': 'bt', 'BIH': 'ba',
    'BLR': 'by', 'BOL': 'bo', 'BOT': 'bw', 'BRA': 'br', 'BRU': 'bn', 'BUL': 'bg', 'BUR': 'bf', 'CAF': 'cf', 'CAM': 'kh', 'CAN': 'ca',
    'CAY': 'ky', 'CGO': 'cg', 'CHA': 'td', 'CHI': 'cl', 'CHN': 'cn', 'CIV': 'ci', 'CMR': 'cm', 'COD': 'cd', 'COK': 'ck', 'COL': 'co',
    'COM': 'km', 'CPV': 'cv', 'CRC': 'cr', 'CRO': 'hr', 'CUB': 'cu', 'CUR': 'cw', 'CYP': 'cy', 'CZE': 'cz', 'DEN': 'dk', 'DJI': 'dj',
    'DMA': 'dm', 'DOM': 'do', 'ECU': 'ec', 'EGY': 'eg', 'ENG': 'gb-eng', 'EQG': 'gq', 'ERI': 'er', 'ESP': 'es', 'EST': 'ee', 'ETH': 'et',
    'FIJ': 'fj', 'FIN': 'fi', 'FRA': 'fr', 'FRO': 'fo', 'GAB': 'ga', 'GAM': 'gm', 'GEO': 'ge', 'GER': 'de', 'GHA': 'gh', 'GIB': 'gi',
    'GRE': 'gr', 'GRN': 'gd', 'GUA': 'gt', 'GUI': 'gn', 'GUM': 'gu', 'GUY': 'gy', 'HAI': 'ht', 'HKG': 'hk', 'HON': 'hn', 'HUN': 'hu',
    'IDN': 'id', 'IND': 'in', 'IRL': 'ie', 'IRN': 'ir', 'IRQ': 'iq', 'ISL': 'is', 'ISR': 'il', 'ITA': 'it', 'JAM': 'jm', 'JPN': 'jp',
    'KAZ': 'kz', 'KEN': 'ke', 'KGZ': 'kg', 'KOR': 'kr', 'KSA': 'sa', 'KUW': 'kw', 'LAO': 'la', 'LAT': 'lv', 'LBA': 'ly', 'LBR': 'lr',
    'LCA': 'lc', 'LES': 'ls', 'LIB': 'lb', 'LIE': 'li', 'LTU': 'lt', 'LUX': 'lu', 'MAC': 'mo', 'MAD': 'mg', 'MAR': 'ma', 'MAS': 'my',
    'MDA': 'md', 'MDV': 'mv', 'MEX': 'mx', 'MKD': 'mk', 'MLI': 'ml', 'MLT': 'mt', 'MNE': 'me', 'MNG': 'mn', 'MOZ': 'mz', 'MRI': 'mu',
    'MSR': 'ms', 'MTN': 'mr', 'MWI': 'mw', 'MYA': 'mm', 'NAM': 'na', 'NCA': 'ni', 'NCL': 'nc', 'NED': 'nl', 'NEP': 'np', 'NGA': 'ng',
    'NIG': 'ne', 'NIR': 'gb-nir', 'NOR': 'no', 'NZL': 'nz', 'OMA': 'om', 'PAK': 'pk', 'PAN': 'pa', 'PAR': 'py', 'PER': 'pe', 'PHI': 'ph',
    'PLE': 'ps', 'PNG': 'pg', 'POL': 'pl', 'POR': 'pt', 'PRK': 'kp', 'PUR': 'pr', 'QAT': 'qa', 'ROU': 'ro', 'RSA': 'za', 'RUS': 'ru',
    'RWA': 'rw', 'SAM': 'ws', 'SCO': 'gb-sct', 'SEN': 'sn', 'SEY': 'sc', 'SIN': 'sg', 'SKN': 'kn', 'SLE': 'sl', 'SLV': 'sv', 'SMR': 'sm',
    'SOL': 'sb', 'SOM': 'so', 'SRB': 'rs', 'SRI': 'lk', 'SSD': 'ss', 'STP': 'st', 'SUI': 'ch', 'SUR': 'sr', 'SVK': 'sk', 'SVN': 'si',
    'SWE': 'se', 'SWZ': 'sz', 'SYR': 'sy', 'TAH': 'pf', 'TAN': 'tz', 'TGA': 'to', 'THA': 'th', 'TJK': 'tj', 'TKM': 'tm', 'TLS': 'tl',
    'TOG': 'tg', 'TPE': 'tw', 'TRI': 'tt', 'TUN': 'tn', 'TUR': 'tr', 'UAE': 'ae', 'UGA': 'ug', 'UKR': 'ua', 'URU': 'uy', 'USA': 'us',
    'UZB': 'uz', 'VAN': 'vu', 'VEN': 've', 'VIE': 'vn', 'VIN': 'vc', 'WAL': 'gb-wls', 'YEM': 'ye', 'ZAM': 'zm', 'ZIM': 'zw'
};

export const getRemoteCountryFlag = (countryCode: string) => {
    if (!countryCode) return '';
    const code = countryCodeMap[countryCode.toUpperCase()] || countryCode.toLowerCase().substring(0, 2);
    return `https://flagcdn.com/w40/${code}.png`;
};

const sanitizeName = (name: string) => {
    return name
        .replace(/[^\p{L}\p{N}\s_-]/gu, '') // Keep letters (including Unicode), numbers, spaces, underscores, and hyphens
        .replace(/[\s]+/g, '_')
        .replace(/^_+|_+$/g, '') // Strip leading/trailing underscores (equivalent to Python's strip('_'))
        .trim();
};
