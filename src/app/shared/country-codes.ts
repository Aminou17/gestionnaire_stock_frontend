// Indicatifs courants (Afrique francophone d'abord) : sert à reconnaître le pays d'un numéro
export const COUNTRY_NAMES: Record<string, string> = {
    "1": "États-Unis, Canada",
    "20": "Égypte",
    "27": "Afrique du Sud",
    "32": "Belgique",
    "33": "France",
    "34": "Espagne",
    "39": "Italie",
    "41": "Suisse",
    "44": "Royaume-Uni",
    "49": "Allemagne",
    "86": "Chine",
    "90": "Turquie",
    "91": "Inde",
    "212": "Maroc",
    "213": "Algérie",
    "216": "Tunisie",
    "220": "Gambie",
    "221": "Sénégal",
    "222": "Mauritanie",
    "223": "Mali",
    "224": "Guinée",
    "225": "Côte d'Ivoire",
    "226": "Burkina Faso",
    "227": "Niger",
    "228": "Togo",
    "229": "Bénin",
    "230": "Maurice",
    "231": "Liberia",
    "232": "Sierra Leone",
    "233": "Ghana",
    "234": "Nigeria",
    "235": "Tchad",
    "236": "Centrafrique",
    "237": "Cameroun",
    "238": "Cap-Vert",
    "239": "Sao Tomé-et-Principe",
    "240": "Guinée équatoriale",
    "241": "Gabon",
    "242": "Congo-Brazzaville",
    "243": "RD Congo",
    "244": "Angola",
    "245": "Guinée-Bissau",
    "250": "Rwanda",
    "251": "Éthiopie",
    "253": "Djibouti",
    "254": "Kenya",
    "255": "Tanzanie",
    "256": "Ouganda",
    "257": "Burundi",
    "261": "Madagascar",
    "351": "Portugal",
    "352": "Luxembourg",
    "971": "Émirats arabes unis",
};

// Code ISO de chaque indicatif : nom du fichier du drapeau dans public/flags
const FLAG_CODES: Record<string, string> = {
    "1": "us",
    "20": "eg",
    "27": "za",
    "32": "be",
    "33": "fr",
    "34": "es",
    "39": "it",
    "41": "ch",
    "44": "gb",
    "49": "de",
    "86": "cn",
    "90": "tr",
    "91": "in",
    "212": "ma",
    "213": "dz",
    "216": "tn",
    "220": "gm",
    "221": "sn",
    "222": "mr",
    "223": "ml",
    "224": "gn",
    "225": "ci",
    "226": "bf",
    "227": "ne",
    "228": "tg",
    "229": "bj",
    "230": "mu",
    "231": "lr",
    "232": "sl",
    "233": "gh",
    "234": "ng",
    "235": "td",
    "236": "cf",
    "237": "cm",
    "238": "cv",
    "239": "st",
    "240": "gq",
    "241": "ga",
    "242": "cg",
    "243": "cd",
    "244": "ao",
    "245": "gw",
    "250": "rw",
    "251": "et",
    "253": "dj",
    "254": "ke",
    "255": "tz",
    "256": "ug",
    "257": "bi",
    "261": "mg",
    "351": "pt",
    "352": "lu",
    "971": "ae",
};

// Drapeau d'un pays donné par son code à deux lettres ("BF"), seulement s'il est dans /flags
const FLAG_FILES = new Set(Object.values(FLAG_CODES));
export const isoFlagUrl = (iso: string | null) => {
    const code = iso?.toLowerCase();
    return code && FLAG_FILES.has(code) ? `/flags/${code}.svg` : null;
};

export const flagUrl = (code: string) =>
    FLAG_CODES[code] ? `/flags/${FLAG_CODES[code]}.svg` : null;

export const COUNTRY_LIST = Object.entries(COUNTRY_NAMES)
    .map(([code, name]) => ({ code, name, flag: `/flags/${FLAG_CODES[code]}.svg` }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

// Burkina Faso et pays proches, proposés en tête de liste
export const FREQUENT_CODES = ["226", "225", "223", "227", "228", "229", "233", "221"];

export const countryName = (code: string) => COUNTRY_NAMES[code] ?? null;

// Noms de pays proposés dans les formulaires, dans l'ordre alphabétique
export const COUNTRY_OPTIONS = [
    ...new Set(Object.values(COUNTRY_NAMES).flatMap((name) => name.split(", "))),
].sort((a, b) => a.localeCompare(b, "fr"));

// Pays suggéré par un indicatif ; pour +1 on garde le premier de la liste
export const countryForCode = (code: string) => COUNTRY_NAMES[code]?.split(", ")[0] ?? "";
